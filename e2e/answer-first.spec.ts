import { expect, test } from "@playwright/test"

import { ROUTES } from "./fixtures/routes"
import { expectKnown, open } from "./fixtures/shell"

/**
 * The answer-first rule (ADR 0017): every screen opens with its answer, visible at 390×844
 * without scrolling. The h1 is that answer's heading, so it has to be the first heading on the
 * page and sit whole on the first screen, under the shell, in either theme.
 * Replaces mobile-first-screen.spec.ts. The screens' own specs (PRs 5 to 13) add the answer
 * sentence each one leads with.
 */

test.use({ viewport: { width: 390, height: 844 } })

for (const theme of ["light", "dark"] as const) {
  test.describe(`the answer comes first at 390×844, ${theme}`, () => {
    for (const route of ROUTES) {
      test(route.path, async ({ page }) => {
        expectKnown(route, "answer-first")
        await open(page, route.path, theme)
        const h1 = page.locator("h1")
        await expect(h1).toHaveCount(1)
        await expect(h1).toBeVisible()
        const first = await page.evaluate(() => {
          const heading = document.querySelector("main h1, main h2, main h3, main h4")
          const box = document.querySelector("h1")!.getBoundingClientRect()
          return { firstIsH1: heading?.tagName === "H1", top: box.top, bottom: box.bottom, height: innerHeight }
        })
        expect(first.firstIsH1, "the h1 is the first heading in main").toBe(true)
        expect(first.top, "the h1 starts on screen").toBeGreaterThanOrEqual(0)
        expect(first.bottom, "the h1 ends on the first screen").toBeLessThanOrEqual(first.height)
      })
    }
  })
}

test("a missing page puts its answer and the way back on the first screen", async ({ page }) => {
  await open(page, "/does-not-exist")
  await expect(page.locator("h1")).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole("link", { name: "Tonight's games" })).toBeInViewport({ ratio: 1 })
})
