import AxeBuilder from "@axe-core/playwright"
import { expect, type Page, test } from "@playwright/test"

import { ROUTES } from "./fixtures/routes"
import { expectKnown, open, sidewaysOverflow, smallTargets, type Theme } from "./fixtures/shell"

/**
 * Accessibility on every page (ADR 0017): axe in both themes, 44 px targets, 320 px at 200% text,
 * reduced motion. Replaces accessibility.spec.ts, a11y-closeout.spec.ts,
 * control-accessibility.spec.ts and motion-accessibility.spec.ts; their checks of a single old
 * screen moved to e2e/legacy/ until that screen's PR.
 */

/** The 2026-08-24 pass's tag set, kept so this gate is no weaker than the one it replaces. */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  return results.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, first: v.nodes[0]?.target?.join(" ") }))
}

const VIEWPORTS = [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
]

for (const theme of ["light", "dark"] as Theme[]) {
  for (const viewport of VIEWPORTS) {
    test.describe(`axe finds nothing, ${viewport.name}, ${theme}`, () => {
      test.use({ viewport: { width: viewport.width, height: viewport.height } })
      for (const route of ROUTES) {
        test(route.path, async ({ page }) => {
          expectKnown(route, theme === "light" ? "axe-light" : "axe-dark")
          await open(page, route.path, theme)
          await expect(page.locator("h1").first()).toBeVisible()
          const found = await axe(page)
          expect(found, JSON.stringify(found, null, 2)).toEqual([])
        })
      }
    })
  }
}

test.describe("the shell's own surfaces pass axe in both themes", () => {
  for (const theme of ["light", "dark"] as Theme[]) {
    test(`Find, open, ${theme}`, async ({ page }) => {
      await open(page, "/does-not-exist", theme)
      await page.getByRole("button", { name: "Find a team, player or page" }).click()
      await page.keyboard.type("bos")
      await expect(page.getByRole("dialog").getByRole("option").first()).toBeVisible()
      const found = await axe(page)
      expect(found, JSON.stringify(found, null, 2)).toEqual([])
    })

    test(`the menu, open at 320 px, ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 })
      await open(page, "/does-not-exist", theme)
      await page.getByText("Menu", { exact: true }).click()
      await expect(page.getByRole("navigation", { name: "Main menu" })).toBeVisible()
      const found = await axe(page)
      expect(found, JSON.stringify(found, null, 2)).toEqual([])
    })
  }
})

test.describe("every control is at least 44×44 CSS px on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } })
  for (const route of ROUTES) {
    test(route.path, async ({ page }) => {
      expectKnown(route, "targets")
      await open(page, route.path)
      const small = await smallTargets(page)
      expect(small, small.join("\n")).toEqual([])
    })
  }

  test("the shell, with Find open", async ({ page }) => {
    await open(page, "/does-not-exist")
    await page.getByRole("button", { name: "Find a team, player or page" }).click()
    await page.keyboard.type("bos")
    const small = await smallTargets(page)
    expect(small, small.join("\n")).toEqual([])
  })
})

test.describe("320 px at 200% text: nothing scrolls sideways", () => {
  test.use({ viewport: { width: 320, height: 700 } })
  for (const route of ROUTES) {
    test(route.path, async ({ page }) => {
      expectKnown(route, "reflow-200")
      await open(page, route.path)
      await page.addStyleTag({ content: "html{font-size:200% !important}" })
      await expect.poll(() => sidewaysOverflow(page)).toBeLessThanOrEqual(1)
    })
  }

  test("the shell's header and menu", async ({ page }) => {
    await open(page, "/does-not-exist")
    await page.addStyleTag({ content: "html{font-size:200% !important}" })
    await page.getByText("Menu", { exact: true }).click()
    await expect.poll(() => sidewaysOverflow(page)).toBeLessThanOrEqual(1)
  })
})

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } })

  for (const route of ROUTES) {
    test(`${route.path} runs no long animation`, async ({ page }) => {
      await open(page, route.path)
      const long = await page.evaluate(() =>
        document.getAnimations().filter((a) => {
          const t = a.effect?.getComputedTiming()
          return a.playState === "running" && t && (t.duration === Infinity || Number(t.duration) > 200 || t.iterations === Infinity)
        }).length,
      )
      expect(long).toBe(0)
    })
  }

  test("Find opens without animating", async ({ page }) => {
    await open(page, "/does-not-exist")
    await page.getByRole("button", { name: "Find a team, player or page" }).click()
    const duration = await page.getByRole("dialog").evaluate((d) => parseFloat(getComputedStyle(d).animationDuration))
    expect(duration).toBeLessThanOrEqual(0.001)
  })
})
