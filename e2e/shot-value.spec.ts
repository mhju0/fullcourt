/**
 * Shot value (/shot-value, D-174). Ports the intent of shot-quality.spec.ts and
 * shot-quality-early-season.spec.ts: the current season shows raw locations while models wait,
 * the Studies tile opens it, the model choice and seasons live in the URL and browser history,
 * and old /shot-quality links still land on the same view. Data is stubbed so every state is
 * reachable whatever the live database holds.
 */
import { expect, test, type Page } from "@playwright/test"

import type { ShotQualityCell, ShotQualityResponse } from "../src/types"
import { open, sidewaysOverflow } from "./fixtures/shell"

const m = (e: number) => ({ pMake: e, expectedEfg: e, xpps: e * 2 })
const cell = (cellX: number, cellY: number, fga: number, zoneBasic: string | null, base: number | null, gbm: number | null): ShotQualityCell => ({
  cellX, cellY, zoneBasic, zoneRange: null, zoneArea: null, fga, fgm: 0, fg3a: 0, fg3m: 0, baseline: base === null ? null : m(base), gbm: gbm === null ? null : m(gbm),
})
const full = [
  cell(0, 0, 400, "Restricted Area", 0.62, 0.66), cell(1, 1, 120, "Restricted Area", 0.62, 0.6),
  cell(4, 8, 90, "In The Paint (Non-RA)", 0.41, 0.42), cell(12, 8, 80, "Mid-Range", 0.38, 0.36),
  cell(-23, 2, 60, "Left Corner 3", 0.58, 0.58), cell(22, 2, 55, "Right Corner 3", 0.58, 0.59), cell(0, 25, 300, "Above the Break 3", 0.53, 0.52),
]
const raw = full.map((c) => ({ ...c, zoneBasic: null, baseline: null, gbm: null }))
function response(season: string, cells: ShotQualityCell[], latest = "2026-27"): ShotQualityResponse {
  return { season, latestPublishedSeason: latest, previousPublishedSeason: "2025-26", activeModel: "gbm-v1", cells,
    meta: { cellCount: cells.length, totalFga: cells.reduce((a, c) => a + c.fga, 0) } } as ShotQualityResponse
}
/** Serves `bySeason[season]`, or the default season when the request names none. */
async function stub(page: Page, bySeason: Record<string, ShotQualityResponse>, fallback = "2026-27") {
  const requests: string[] = []
  await page.route("**/api/shot-quality*", (route) => {
    const url = new URL(route.request().url())
    requests.push(url.pathname + url.search)
    const data = bySeason[url.searchParams.get("season") ?? fallback] ?? response(url.searchParams.get("season") ?? fallback, [])
    return route.fulfill({ json: { data, error: null } })
  })
  return requests
}
const history = { "2026-27": response("2026-27", raw), "2025-26": response("2025-26", full), "2014-15": response("2014-15", full.map((c, i) => (i === 3 ? { ...c, gbm: null } : c))), "2005-06": response("2005-06", full.map((c) => ({ ...c, fga: c.fga * 2 }))) }

test("the Studies tile opens the current season: raw locations, values not measured yet", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const requests = await stub(page, history)
  await open(page, "/studies", "light")
  await page.getByRole("link", { name: /Where are shots worth the most/ }).click()
  await expect(page).toHaveURL(/\/shot-value$/)
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Shot locations for 2026-27 are in, but what each spot is worth is not ready yet.")
  await expect(page.getByLabel("Season")).toHaveValue("2026-27")
  await expect(page.getByText("No model has been published for 2026-27 yet.", { exact: false })).toBeVisible()
  await expect(page.locator(".ct-cell.sv-g")).toHaveCount(raw.length)
  await expect(page.locator("[data-fc-rate]")).toHaveCount(0)
  expect(await page.locator("[data-fc-missing]").count()).toBeGreaterThan(0)
  expect(requests).toEqual(["/api/shot-quality"])
  expect(await sidewaysOverflow(page)).toBe(0)
})

test("both models and their difference, in the URL and browser history", async ({ page }) => {
  await stub(page, history)
  await open(page, "/shot-value?a=2025-26", "light")
  const h1 = page.getByRole("heading", { level: 1 })
  await expect(h1).toHaveText("Shots at the rim are worth the most: about 1.2 points a shot.")
  const models = page.getByRole("group", { name: "Model" })
  await models.getByRole("button", { name: "Location model" }).click()
  await expect(page).toHaveURL(/a=2025-26.*model=location|model=location.*a=2025-26/)
  await expect(h1).toContainText("The location model rates squares at the rim from")
  await models.getByRole("button", { name: "Difference" }).click()
  await expect(page).toHaveURL(/model=diff/)
  await expect(h1).toHaveText("The two models differ most at the rim, by 2.6 percentage points on average.")
  await expect(page.locator(".ct-cell.sv-t").first()).toBeVisible()
  await page.goBack()
  await expect(models.getByRole("button", { name: "Location model" })).toHaveAttribute("aria-pressed", "true")
  await page.goBack()
  await expect(models.getByRole("button", { name: "Zone average" })).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByLabel("Season")).toHaveValue("2025-26")
})

test("every zone rate carries its count, and a zone chip reads both models", async ({ page }) => {
  await stub(page, history)
  await open(page, "/shot-value?a=2025-26", "light")
  const table = page.getByRole("region", { name: "2025-26 zone table" })
  await expect(table.getByRole("row")).toHaveCount(7)
  for (const rate of await table.locator("[data-fc-rate]").all()) expect(Number(await rate.getAttribute("data-fc-n"))).toBeGreaterThan(0)
  await expect(table.getByRole("row", { name: /All mapped attempts/ })).toContainText("1,105")
  await page.getByRole("button", { name: "Mid-range" }).click()
  await expect(page.locator(".fc-court")).toHaveAttribute("data-zone", "mid")
  await expect(page.getByRole("status").filter({ hasText: "Mid-range (" })).toContainText("2025-26: 80 attempts. Zone average 38.0%. Location model 36.0%, a difference of −2.0 pp.")
})

test("two seasons side by side, one at a time on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const requests = await stub(page, history)
  await open(page, "/shot-value?a=2025-26", "light")
  await page.getByLabel("Compare with").selectOption("2005-06")
  await expect(page).toHaveURL(/b=2005-06/)
  await expect(page.locator(".fc-sv-fig")).toHaveCount(2)
  await expect(page.locator(".fc-sv-fig").nth(1)).toBeVisible()
  await expect(page.getByText(/were threes, against .* in 2005-06/)).toBeVisible()
  await expect(page.getByRole("region", { name: "2005-06 zone table" })).toBeVisible()
  expect(requests).toContain("/api/shot-quality?season=2005-06")
  await page.setViewportSize({ width: 390, height: 844 })
  const toggle = page.getByRole("group", { name: "Which season to show" })
  await expect(page.locator('.fc-sv-fig[data-side="b"]')).toBeHidden()
  await toggle.getByRole("button", { name: "B · 2005-06" }).click()
  await expect(page.locator('.fc-sv-fig[data-side="b"]')).toBeVisible()
  await expect(page.locator('.fc-sv-fig[data-side="a"]')).toBeHidden()
  expect(await sidewaysOverflow(page)).toBe(0)
})

test("a partial season says the comparison is incomplete; outlined squares have no estimate", async ({ page }) => {
  await stub(page, history)
  await open(page, "/shot-value?a=2014-15&model=diff", "light")
  await expect(page.getByRole("group", { name: "Model comparison incomplete" })).toBeVisible()
  await page.getByRole("group", { name: "Model" }).getByRole("button", { name: "Location model" }).click()
  await expect(page.locator(".ct-cell.sv-m")).toHaveCount(1)
  await expect(page.getByText("Outlined squares have no location-model estimate in 2014-15.")).toBeVisible()
})

test("an unpublished season offers the latest; an unknown one says so", async ({ page }) => {
  await stub(page, { ...history, "2026-27": response("2026-27", [], "2025-26") })
  await open(page, "/shot-value?a=2026-27", "light")
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The 2026-27 shot map has not been published yet.")
  await page.getByRole("button", { name: "View the latest season, 2025-26" }).click()
  await expect(page).toHaveURL(/a=2025-26/)
  await expect(page.getByRole("heading", { level: 1 })).toContainText("worth the most")
  await open(page, "/shot-value?season=1899-00&mode=heat", "light")
  await expect(page.getByRole("status").filter({ hasText: "1899-00 is not on this map" })).toBeVisible()
})

test("old /shot-quality links keep their view", async ({ page }) => {
  await stub(page, history)
  await page.goto("/shot-quality?season=2025-26&mode=diff")
  await expect(page).toHaveURL(/\/shot-value\?season=2025-26&mode=diff$/)
  await expect(page.getByRole("group", { name: "Model" }).getByRole("button", { name: "Difference" })).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByLabel("Season")).toHaveValue("2025-26")
  await page.goto("/shot-quality?season=2025-26&model=gbm-v1")
  await expect(page.getByRole("group", { name: "Model" }).getByRole("button", { name: "Location model" })).toHaveAttribute("aria-pressed", "true")
})

test("a failed load says so and can try again", async ({ page }) => {
  let fail = true
  await page.route("**/api/shot-quality*", (route) => fail
    ? route.fulfill({ status: 500, json: { data: null, error: "Shot data is unavailable" } })
    : route.fulfill({ json: { data: history["2025-26"], error: null } }))
  await open(page, "/shot-value?a=2025-26", "light")
  await expect(page.getByRole("alert").filter({ hasText: "The shot map did not load" })).toBeVisible()
  fail = false
  await page.getByRole("button", { name: "Try again" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toContainText("worth the most")
})

test("replacing a comparison keeps the labelled courts in place during loading", async ({ page }) => {
  await stub(page, history)
  const pending = Promise.withResolvers<void>()
  await page.route("**/api/shot-quality?season=2014-15", async (route) => {
    await pending.promise
    await route.fulfill({ json: { data: history["2014-15"], error: null } })
  })
  await open(page, "/shot-value?a=2025-26&b=2005-06", "light")
  const courts = page.locator(".fc-sv-fig svg")
  const boxes = () => courts.evaluateAll((items) => items.map((item) => {
    const r = item.getBoundingClientRect()
    return [r.x, r.y + scrollY, r.width, r.height]
  }))
  await expect(courts).toHaveCount(2)
  await page.evaluate(() => document.fonts.ready)
  const before = await boxes()
  try {
    await page.getByLabel("Compare with").selectOption("2014-15")
    await expect(page.locator(".fc-sv-cmp")).toContainText("Loading 2014-15")
    await expect(page.locator(".fc-sv-fig").last()).toContainText("2005-06")
    expect(await boxes()).toEqual(before)
  } finally {
    pending.resolve()
  }
  await expect(page.locator(".fc-sv-fig").last()).toContainText("2014-15")
  expect(await boxes()).toEqual(before)
})

test("a failed replacement drops the old comparison and can recover in place", async ({ page }) => {
  await stub(page, history)
  let unavailable = true
  await page.route("**/api/shot-quality?season=2014-15", (route) => unavailable
    ? route.fulfill({ status: 500, json: { data: null, error: "Season unavailable" } })
    : route.fulfill({ json: { data: history["2014-15"], error: null } }))
  await open(page, "/shot-value?a=2025-26&b=2005-06", "light")
  const maps = page.locator(".fc-sv-fig")
  await expect(maps.last()).toContainText("2005-06")
  await page.getByLabel("Compare with").selectOption("2014-15")
  await expect(page.locator(".fc-sv-cmp")).toContainText("2014-15 map did not load")
  await expect(maps).toHaveCount(1)
  await expect(maps.first()).toContainText("2025-26")
  unavailable = false
  await page.getByRole("button", { name: "Retry comparison" }).click()
  await expect(maps).toHaveCount(2)
  await expect(maps.last()).toContainText("2014-15")
  await expect(page.locator(".fc-sv-cmp")).not.toContainText("2005-06")
})
