import { expect, test } from "@playwright/test"

import { ROUTES } from "./fixtures/routes"
import { brokenFigures, clippedText, expectKnown, open, sidewaysOverflow } from "./fixtures/shell"

/**
 * Layout on every page (ADR 0017): no sideways scroll, no clipped text, figures kept whole.
 * Replaces layout-integrity.spec.ts, alignment-audit.spec.ts, alignment-law.spec.ts,
 * line-breaks.spec.ts and control-consistency.spec.ts. The old rail and inset measurements
 * described the old layout; checks of a single old screen moved to e2e/legacy/.
 */

const WIDTHS = [
  { width: 320, height: 800 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]

for (const size of WIDTHS) {
  test.describe(`nothing scrolls sideways at ${size.width} px`, () => {
    test.use({ viewport: size })
    for (const route of ROUTES) {
      test(route.path, async ({ page }) => {
        await open(page, route.path)
        expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(1)
      })
    }
  })
}

for (const size of WIDTHS.slice(0, 2)) {
  test.describe(`no text is clipped at ${size.width} px`, () => {
    test.use({ viewport: size })
    for (const route of ROUTES) {
      test(route.path, async ({ page }) => {
        expectKnown(route, "no-clipped-text")
        await open(page, route.path)
        const clipped = await clippedText(page)
        expect(clipped, clipped.join("\n")).toEqual([])
      })
    }
  })

  test.describe(`figures stay whole at ${size.width} px`, () => {
    test.use({ viewport: size })
    for (const route of ROUTES) {
      test(route.path, async ({ page }) => {
        if (size.width === 320) expectKnown(route, "figures-whole", "figures-whole-320")
        else expectKnown(route, "figures-whole")
        await open(page, route.path)
        const broken = await brokenFigures(page)
        expect(broken, broken.join("\n")).toEqual([])
      })
    }
  })
}

test("figures line up: the page sets numerals at one width", async ({ page }) => {
  await open(page, "/does-not-exist")
  const numeric = await page.evaluate(() => getComputedStyle(document.body).fontVariantNumeric)
  expect(numeric).toContain("tabular-nums")
})

test("the header and the page share one left edge", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page, "/does-not-exist")
    const [brand, title] = await Promise.all([
      page.getByRole("link", { name: "FullCourt home" }).boundingBox(),
      page.locator("h1").boundingBox(),
    ])
    expect(Math.abs(brand!.x - title!.x), `${width} px`).toBeLessThanOrEqual(1)
  }
})

test("methods tables use the same inset at the edges and between columns", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, "/behind-the-data/rest-advantage")
  const insets = await page.locator("table.fc-table").evaluateAll((tables) =>
    tables.flatMap((table) => {
      const header = [...table.querySelectorAll("thead tr")]
        .sort((a, b) => b.children.length - a.children.length)[0]
      const cells = [...(header?.children ?? [])]
      if (cells.length < 3) return []
      return [{
        first: getComputedStyle(cells[0]).paddingInlineStart,
        inner: getComputedStyle(cells[1]).paddingInlineStart,
        last: getComputedStyle(cells[cells.length - 1]).paddingInlineEnd,
      }]
    }),
  )
  expect(insets.length).toBeGreaterThan(0)
  for (const { first, inner, last } of insets) {
    expect(first).toBe(inner)
    expect(last).toBe(inner)
    expect(parseFloat(inner)).toBeGreaterThan(0)
  }
})

/**
 * Every screen reads the same way (D-182): each top-level section sits in one bordered panel,
 * with no panel inside another, so the eye can step from one block to the next.
 */
test.describe("every section sits in one panel", () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  for (const route of ROUTES) {
    test(route.path, async ({ page }) => {
      await open(page, route.path)
      const problems = await page.evaluate(() => {
        const out: string[] = []
        const name = (el: Element) => el.querySelector("h2, h3, summary")?.textContent?.trim().slice(0, 50) ?? el.className
        for (const s of document.querySelectorAll(".fc-night section")) {
          const outer = s.parentElement?.closest(".fc-panel")
          if (!outer && !s.classList.contains("fc-panel")) out.push(`no panel: ${name(s)}`)
          if (outer && s.classList.contains("fc-panel")) out.push(`panel inside a panel: ${name(s)}`)
        }
        for (const p of document.querySelectorAll(".fc-night .fc-panel")) {
          const cs = getComputedStyle(p)
          if (parseFloat(cs.borderTopWidth) < 1 || cs.borderTopStyle !== "solid") out.push(`no border: ${name(p)}`)
        }
        return out
      })
      expect(problems, problems.join("\n")).toEqual([])
    })
  }
})
