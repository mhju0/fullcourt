import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

import type { AnalysisResponse } from "../src/types"
import { open, sidewaysOverflow, smallTargets, type Theme } from "./fixtures/shell"

/**
 * Does rest matter? (ADR 0017, PR 8): the rested team at home gap by gap against any home team,
 * rested visitors as their own quieter group and by era, home court season by season, and the
 * ranges behind opt-in details. Replaces analysis, analysis-gap-ranges, home-court and
 * home-win-refinements (and the Analysis checks in e2e/legacy).
 */

const h1 = (page: Page) => page.getByRole("heading", { level: 1 })
const homeLadder = (page: Page) => page.locator(".fc-evpair .fc-ladder > .fc-lrows").first()
const roadLadder = (page: Page) => page.locator(".fc-evpair .fc-quiet-group .fc-lrows")
const homeCourt = (page: Page) => page.locator("section#home-court")
const ANSWER = "Rest has shown up most reliably at home, when the gap is big."

const season = (s: string, homeBaselinePct: number, isComplete = true, games = 400): AnalysisResponse["seasonWinRates"][number] => ({
  season: s, homeGames: 1000, homeWins: Math.round(homeBaselinePct * 10), homeBaselinePct, latestEvidenceDate: "2025-04-13",
  games, restedTeamWins: Math.round(games * 0.62), winPct: games ? 62 : 0, isComplete,
})

const mocked: AnalysisResponse = {
  latestEvidenceDate: "2025-11-01", totalGames: 9000, overallWins: 5580, overallWinRate: 62,
  thresholds: [], eras: [],
  gapRanges: [
    { key: "small", min: 0.5, max: 3, games: 6000, restedTeamWins: 3600, winPct: 60 },
    { key: "medium", min: 3, max: 5, games: 2000, restedTeamWins: 1280, winPct: 64 },
    { key: "large", min: 5, max: null, games: 1000, restedTeamWins: 700, winPct: 70 },
  ],
  homeAwayBreakdown: { homeTeamMoreRested: { games: 9000, restedTeamWins: 5580, winPct: 62 }, awayTeamMoreRested: { games: 3000, restedTeamWins: 1260, winPct: 42 } },
  venueBaseline: { games: 20000, homeWins: 12000, homeWinPct: 60, roadWinPct: 40 },
  seasonWinRates: [season("2022-23", 58.1), season("2023-24", 54.3), season("2024-25", 67.9), season("2025-26", 48.4, false, 0)],
}

async function mockAnalysis(page: Page, data: AnalysisResponse | "error") {
  await page.route("**/api/analysis", (route) => data === "error"
    ? route.fulfill({ status: 503, json: { data: null, error: "Analysis unavailable" } })
    : route.fulfill({ json: { data, error: null } }))
}

test.describe("routes", () => {
  test("/analysis and /home-court redirect to History and keep their query", async ({ request }) => {
    const analysis = await request.get("/analysis?gap=large", { maxRedirects: 0 })
    expect(analysis.status()).toBe(307)
    expect(analysis.headers().location).toBe("/history?gap=large")
    const home = await request.get("/home-court?season=2024-25", { maxRedirects: 0 })
    expect(home.status()).toBe(307)
    expect(home.headers().location).toBe("/history?season=2024-25#home-court")
    expect((await request.get("/home-court", { maxRedirects: 0 })).headers().location).toBe("/history#home-court")
  })

  test("/home-court lands on home court by season, in view", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto("/home-court")
    await expect(page).toHaveURL(/\/history#home-court$/)
    await expect(homeCourt(page).locator(".fc-hc-plot")).toBeVisible({ timeout: 60_000 })
    await expect(homeCourt(page).getByRole("heading", { level: 2 })).toBeInViewport()
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(400)
  })

  test("the History tab is current on History", async ({ page }) => {
    await page.goto("/history")
    await expect(page.getByRole("navigation").getByRole("link", { name: /^(Does rest matter\?|History)$/ }).first()).toHaveAttribute("aria-current", "page")
  })
})

test.describe("the answer", () => {
  test("the answer and the visitor rows are in the server's HTML, before any data", async ({ request }) => {
    const html = await (await request.get("/history")).text()
    expect(html).toContain(ANSWER)
    expect(html).toContain("Rested team visiting")
    expect(html).toContain("Rested visitors, era by era")
  })

  test("while the figures load, the answer is there and says it is counting", async ({ page }) => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    await page.route("**/api/analysis", async (route) => { await gate; await route.fulfill({ json: { data: mocked, error: null } }) })
    await page.goto("/history")
    await expect(h1(page)).toHaveText(ANSWER)
    await expect(page.locator(".fc-lede [aria-busy=true]")).toHaveText(/Counting every game/)
    await expect(page.locator(".fc-skel-dots")).toBeVisible()
    release()
    await expect(page.locator(".fc-lede .fc-sub")).toHaveText("Much more rested home teams won 70 of 100 (1,000 games). Home teams overall won 60 of 100. Team strength and scheduling can also explain the difference.")
  })
})

test.describe("gap by gap, against home court", () => {
  test("the three home gap sizes read against any home team, with counts and a plain verdict", async ({ page }) => {
    await mockAnalysis(page, mocked)
    await page.goto("/history")
    const rows = homeLadder(page).locator(".fc-lrow")
    await expect(rows).toHaveCount(3)
    await expect(rows.nth(0)).toContainText("A bit more rested")
    await expect(rows.nth(0)).toContainText("60 of 100 won, 6,000 games")
    await expect(rows.nth(0)).toContainText("About the same as any home team")
    await expect(rows.nth(0).locator(".fc-lv b")).toHaveText("0.0")
    await expect(rows.nth(2)).toContainText("Clearly more than any home team, about 10 more wins per 100")
    await expect(rows.nth(2).locator(".fc-lv b")).toHaveText("+10.0")
    await expect(page.getByText("Read against any home team, which wins 60 of 100.").first()).toBeVisible()
    await expect(page.locator(".fc-dotcol strong")).toHaveText(["All home teams", "Much more rested"])
    for (const grid of await page.locator(".fc-dotcol svg").all()) {
      await expect(grid.locator(".fc-d-win, .fc-d-loss, .fc-d-extra")).toHaveCount(100)
    }
    // The dot picture: 60 of 100 against 70 of 100, the 10 extra wins in teal.
    await expect(page.locator(".fc-dotcol figcaption b")).toHaveText(["60 of 100", "70 of 100"])
    await expect(page.locator(".fc-dotcol").nth(1).locator("path.fc-d-extra")).toHaveCount(10)
  })

  test("rested visitors are their own group: hollow marks, against any visitor, the thin gap says too few", async ({ page }) => {
    await page.goto("/history")
    const rows = roadLadder(page).locator(".fc-lrow")
    await expect(rows).toHaveCount(3)
    await expect(rows.first().locator(".fc-tri.fc-hollow")).toHaveCount(1)
    await expect(rows.nth(2)).toHaveClass(/fc-thin/)
    await expect(rows.nth(2)).toContainText("Too few games to say")
    await expect(page.getByText(/FullCourt does not call games for rested visitors/).first()).toBeVisible()
    // Visitors are read against what any visitor wins, never 50 of 100.
    await expect(page.locator(".fc-evpair .fc-quiet-group .fc-lg-note")).toContainText(/against what any visitor wins \(40 of 100\)/)
  })

  test("the eras each read against their own visitor baseline", async ({ page }) => {
    await page.goto("/history")
    const eras = page.locator("section[aria-labelledby=ev3] .fc-lrows > .fc-lrow")
    await expect(eras).toHaveCount(3)
    await expect(eras.nth(0)).toContainText("All seasons")
    await expect(eras.nth(1)).toContainText(/any visitor \d+/)
    await expect(page.locator(".fc-tiny li")).toHaveCount(2)
    await expect(page.locator(".fc-tiny li").first()).toContainText("Too few games to say how much.")
  })

  test("the ranges sit behind details until a reader opens them", async ({ page }) => {
    await mockAnalysis(page, mocked)
    await page.goto("/history")
    await expect(homeLadder(page).locator(".fc-lrow")).toHaveCount(3)
    await expect(page.locator(".fc-ci").first()).toBeHidden()
    await expect(page.getByText("95% interval").first()).toBeHidden()
    await page.getByText("How sure is each row?", { exact: true }).click()
    await expect(page.locator("details[open] .fc-ci").first()).toBeVisible()
    await expect(page.locator("details[open] .fc-lv span").first()).toHaveText(/^[+−]?\d+\.\d to [+−]?\d+\.\d$/)
    await page.getByText("Show the likely ranges", { exact: true }).click()
    await expect(page.getByRole("columnheader", { name: "95% interval" }).first()).toBeVisible()
  })
})

test.describe("home court, season by season", () => {
  test("every season is a point on the line, the season so far hollow, its figures in a table with counts", async ({ page }) => {
    await mockAnalysis(page, mocked)
    await page.goto("/history")
    const sec = homeCourt(page)
    await expect(sec.locator(".fc-st")).toHaveCount(4)
    await expect(sec.locator(".fc-st.fc-now")).toHaveCount(1)
    await expect(sec.getByRole("heading", { level: 2 })).toHaveText("Home court, season by season: 68 of 100 home wins in 2024-25, 54 in 2023-24")
    await expect(sec).toContainText("2025-26 so far: 48 of 100 (484 of 1,000), drawn hollow at the end of a dotted line.")
    await sec.getByText("Every season, with the rested home team").click()
    const now = sec.locator("tbody tr").first()
    await expect(now).toContainText("2025-26so far")
    await expect(now.locator("td").nth(1).locator("[data-fc-missing]")).toHaveText("— Not measured")
    const done = sec.locator("tbody tr").nth(1)
    await expect(done.locator("td").nth(0)).toHaveText("67.9%679 / 1,000")
    await expect(done.locator("td").nth(2)).toHaveText("−5.9")
  })

  test("with the live data, every season the backtest has gets a bar", async ({ page, request }) => {
    const live = (await (await request.get("/api/analysis")).json()).data as AnalysisResponse
    await page.goto("/history")
    await expect(homeCourt(page).locator(".fc-st")).toHaveCount(live.seasonWinRates.length, { timeout: 60_000 })
    await expect(homeCourt(page).locator(".fc-st.fc-now")).toHaveCount(live.seasonWinRates.filter((s) => !s.isComplete).length)
  })
})

test.describe("states", () => {
  test("a failed load says so and recovers on Try again; the published visitor rows stay", async ({ page }) => {
    let fail = true
    await page.route("**/api/analysis", (route) => fail
      ? route.fulfill({ status: 503, json: { data: null, error: "Analysis unavailable" } })
      : route.fulfill({ json: { data: mocked, error: null } }))
    await page.goto("/history")
    await expect(page.getByText("The rested-at-home figures did not load")).toBeVisible({ timeout: 30_000 })
    await expect(homeCourt(page).getByText("Home court by season did not load")).toBeVisible()
    await expect(roadLadder(page).locator(".fc-lrow")).toHaveCount(3)
    fail = false
    await page.getByRole("button", { name: "Try again" }).first().click()
    await expect(homeLadder(page).locator(".fc-lrow")).toHaveCount(3)
    await expect(homeCourt(page).locator(".fc-st")).toHaveCount(4)
  })

  test("a response with no seasons says home court comes once games are final", async ({ page }) => {
    await mockAnalysis(page, { ...mocked, seasonWinRates: [] })
    await page.goto("/history")
    await expect(homeCourt(page)).toContainText("No season has a home figure yet.")
  })
})

for (const theme of ["light", "dark"] as Theme[]) {
  for (const width of [390, 1280]) {
    test(`History is accessible, fits and keeps its targets at ${width}px in ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await open(page, "/history", theme)
      await expect(homeCourt(page).locator(".fc-hc-plot")).toBeVisible({ timeout: 60_000 })
      for (const summary of await page.locator("details.fc-more > summary").all()) await summary.click()
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0)
      if (width === 390) expect(await smallTargets(page)).toEqual([])
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([])
    })
  }
}
