import { expect, type Page, test } from "@playwright/test"

import { type Check, knownFailure, type Route } from "./routes"

export type Theme = "light" | "dark"

/** Open a route in a theme. The theme follows the device, so emulating the device sets it. */
export async function open(page: Page, path: string, theme: Theme = "light") {
  await page.emulateMedia({ colorScheme: theme })
  // Wait for the network to settle so data-driven screens have drawn, but not forever: a page that
  // keeps polling still gets checked once it has loaded.
  const response = await page.goto(path, { waitUntil: "load" })
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined)
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme)
  return response
}

/**
 * Marks a test as an expected failure when the route lists `check` as known. Playwright then fails
 * the test if the route starts passing, so the entry in routes.ts has to be removed with the fix.
 */
export function expectKnown(route: Route, ...checks: Check[]) {
  const reason = checks.map((check) => knownFailure(route, check)).find(Boolean)
  test.fail(!!reason, reason)
}

/** How far the document scrolls sideways. */
export function sidewaysOverflow(page: Page) {
  return page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth)
}

/**
 * Controls smaller than 44×44 CSS px. Inline links inside running text are exempt (WCAG 2.5.8),
 * and a small visible box passes when its real hit area, probed 21.5 px out, reaches 44.
 * Ported from the prototype's checker (docs/redesign/prototype/qa/run.mjs).
 */
export function smallTargets(page: Page) {
  return page.evaluate(() => {
    const small: string[] = []
    const sel =
      "a[href], button, select, summary, input:not([type=hidden]), [role=button], [role=tab], [role=link], [tabindex]:not([tabindex='-1'])"
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const cs = getComputedStyle(el)
      if (cs.visibility === "hidden" || cs.display === "none" || el.closest("[hidden],[inert],[aria-hidden=true],dialog:not([open])")) continue
      let r = el.getBoundingClientRect()
      if (el.matches("input[type=radio], input[type=checkbox]") && (cs.opacity === "0" || r.width < 4)) {
        const label = el.closest("label")
        if (!label) continue
        r = label.getBoundingClientRect()
      }
      if (r.width === 0 && r.height === 0) continue
      if (el.matches("a") && cs.display === "inline") {
        const parent = el.parentElement
        const own = parent ? parent.innerText.replace(el.innerText, "").trim() : ""
        if (own.length > 0) continue
      }
      if (el.matches(".fc-skip")) continue
      el.scrollIntoView({ block: "center", inline: "nearest" })
      r = el.getBoundingClientRect()
      if (r.width < 43.5 || r.height < 43.5) {
        const cx = r.left + r.width / 2
        const cy = r.top + r.height / 2
        const reaches = [[-21.5, 0], [21.5, 0], [0, -21.5], [0, 21.5]].every(([dx, dy]) => {
          const x = cx + dx
          const y = cy + dy
          if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true
          const hit = document.elementFromPoint(x, y)
          return !!hit && (hit === el || el.contains(hit))
        })
        if (reaches) continue
        const name = (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30)
        small.push(`${el.tagName.toLowerCase()} "${name}" ${Math.round(r.width)}×${Math.round(r.height)}`)
      }
    }
    scrollTo(0, 0)
    return small
  })
}

/** Elements that cut off their own text: overflow hidden or clipped, with text past the box. */
export function clippedText(page: Page) {
  return page.evaluate(() => {
    const out: string[] = []
    for (const el of document.querySelectorAll<HTMLElement>("body *")) {
      if (el.closest("script, style, svg, [aria-hidden=true], dialog:not([open]), .sr-only, .fc-vh")) continue
      const hasText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())
      if (!hasText) continue
      const cs = getComputedStyle(el)
      if (cs.display === "none" || cs.visibility === "hidden") continue
      const clipsX = /hidden|clip/.test(cs.overflowX)
      const clipsY = /hidden|clip/.test(cs.overflowY)
      if (!clipsX && !clipsY) continue
      if (el.clientWidth <= 1 || el.clientHeight <= 1) continue
      const over = (clipsX && el.scrollWidth > el.clientWidth + 1) || (clipsY && el.scrollHeight > el.clientHeight + 1)
      if (over) out.push(`${el.tagName.toLowerCase()}${el.className ? "." + String(el.className).split(" ")[0] : ""} "${el.innerText.trim().slice(0, 40)}"`)
    }
    return out
  })
}

/**
 * Figures split across lines: a season or date cut at its hyphen, a number cut from its unit, an
 * operator left at a line end. Ported from line-breaks.spec.ts (the 2026-10-16 audit).
 */
export function brokenFigures(page: Page) {
  return page.evaluate(() => {
    const bad: string[] = []
    const lines = new Map<Element, { top: number; bottom: number; words: string[] }[]>()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node as Text
      const parent = text.parentElement
      if (!parent || parent.closest("script, style, svg, .sr-only, .fc-vh, [aria-hidden=true], option, dialog:not([open])")) continue
      let block: Element | null = parent
      while (block && getComputedStyle(block).display.startsWith("inline")) block = block.parentElement
      if (!block) continue
      for (const m of text.data.matchAll(/\S+/g)) {
        const range = document.createRange()
        range.setStart(text, m.index!)
        range.setEnd(text, m.index! + m[0].length)
        const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
        if (!rects.length) continue
        const split = rects.at(-1)!.top - rects[0].top > rects[0].height / 2
        if (split && /\d{4}-\d{2}|\d-in-\d/.test(m[0])) bad.push(`split token "${m[0]}"`)
        const list = lines.get(block) ?? []
        list.push({ top: rects[0].top, bottom: rects.at(-1)!.bottom, words: [m[0]] })
        lines.set(block, list)
      }
    }
    for (const tokens of lines.values()) {
      tokens.sort((a, b) => a.top - b.top)
      const rows: { bottom: number; words: string[] }[] = []
      for (const t of tokens) {
        const last = rows.at(-1)
        if (last && t.top < last.bottom - 2) {
          last.words.push(...t.words)
          last.bottom = Math.max(last.bottom, t.bottom)
        } else rows.push({ bottom: t.bottom, words: [...t.words] })
      }
      for (let i = 1; i < rows.length; i++) {
        const end = rows[i - 1].words.at(-1)!
        const start = rows[i].words[0]
        const at = `"${end} ⏎ ${start}"`
        if (/^[−+-]?[$(]?\d[\d,.]*[,;:]?$/.test(end) && /^(%|pp|pts?|mi|km|ft)[.,;:)]?$/i.test(start)) bad.push(`unit cut ${at}`)
        else if (/^(−|\+|±|≥|≤|<|>|=|@|\/|vs\.?)$/.test(end)) bad.push(`operator stranded ${at}`)
        else if (end === "RA" && /^[≥≤\d]/.test(start)) bad.push(`operator stranded ${at}`)
      }
    }
    return [...new Set(bad)]
  })
}
