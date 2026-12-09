/**
 * Playoffs (/playoffs, D-175). Ports the intent of the old playoffs.spec.ts and
 * playoff-labels.spec.ts: the finding leads, every rate reads against the all-series baseline with
 * its count, and nothing on the page picks a series. The bracket's picks, chances, right-or-wrong
 * marks and season control are gone (ADR 0017, change 2), and old `?season=` links still land.
 */
import { expect, test } from "@playwright/test"

import { open, sidewaysOverflow } from "./fixtures/shell"
import { PLAYOFF_GRIND_MATRIX } from "../src/lib/playoff-rest-facts"

const m = PLAYOFF_GRIND_MATRIX
const base = (() => {
  const cells = Object.values(m)
  const n = cells.reduce((a, c) => a + c.n, 0)
  return { n, pct: Math.round(cells.reduce((a, c) => a + c.winPct * c.n, 0) / n) }
})()

test("the Studies tile opens the finding, read against every series in those rounds", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, "/studies", "light")
  await page.getByRole("link", { name: /opponent's long series/ }).click()
  await expect(page).toHaveURL(/\/playoffs$/)
  await expect(page).toHaveTitle("Playoffs · FullCourt")
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rested home-court teams won more often against an opponent off a long series.")
  await expect(page.locator(".fc-hero .fc-big")).toContainText(`${Math.round(m.ownLowOppHigh.winPct)} of 100 vs ${Math.round(m.ownLowOppLow.winPct)}`)
  await expect(page.getByText(`Tick = ${base.pct}, all ${base.n} series.`)).toBeVisible()
  expect(await sidewaysOverflow(page)).toBe(0)
})

test("all four combinations carry their series counts", async ({ page }) => {
  await open(page, "/playoffs", "light")
  const grid = page.getByRole("group", { name: /Home-court series wins by how long/ })
  const cells = grid.locator(".fc-mc")
  await expect(cells).toHaveCount(4)
  for (const [i, c] of [m.ownLowOppLow, m.ownLowOppHigh, m.ownHighOppLow, m.ownHighOppHigh].entries()) {
    await expect(cells.nth(i).locator("b")).toHaveText(`${Math.round(c.winPct)} of 100`)
    await expect(cells.nth(i).locator("b")).toHaveAttribute("data-fc-n", String(c.n))
    await expect(cells.nth(i)).toContainText(`${c.n} series`)
  }
  const disclosure = page.locator("details").filter({ hasText: "What “early” and “long” mean" })
  await expect(disclosure.getByText(/A sweep is the fewest games/)).toBeHidden()
  await disclosure.locator("summary").focus()
  await page.keyboard.press("Enter")
  await expect(disclosure.getByText(/A sweep is the fewest games/)).toBeVisible()
})

test("the days-off bars count series, against the same baseline", async ({ page }) => {
  await open(page, "/playoffs", "light")
  const bars = page.locator(".fc-bars")
  await expect(bars.locator(".fc-bar-row")).toHaveCount(3)
  await expect(bars).toContainText("2 or more days rested")
  await expect(bars.locator(".fc-n").first()).toHaveText(/^\d+ series$/)
  await expect(page.locator(".fc-reflegend")).toContainText(`all home-court teams in these rounds, ${base.pct} of 100 (${base.n} series)`)
})

test("no picks, chances, right-or-wrong marks or season control; old links still land", async ({ page }) => {
  for (const path of ["/playoffs", "/playoffs?season=2023-24"]) {
    await open(page, path, "light")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/opponent off a long series/)
    const text = await page.locator("main").innerText()
    expect(text).not.toMatch(/Model pick|Estimated chance|chance .* wins the series|✓ CORRECT|✗ MISSED|\d+\.\d%|accuracy/i)
    await expect(page.getByRole("combobox")).toHaveCount(0)
    await expect(page.getByRole("button", { name: /series details/ })).toHaveCount(0)
  }
})

test("320 px at 200% text keeps the page on screen in both themes", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  for (const theme of ["light", "dark"] as const) {
    await open(page, "/playoffs", theme)
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" })
    expect(await sidewaysOverflow(page)).toBe(0)
  }
})
