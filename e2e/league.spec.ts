import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

import { buildSeasonReport, type SeasonReportResponse } from "../src/lib/season-report"
import { open, sidewaysOverflow, smallTargets, type Theme } from "./fixtures/shell"

/**
 * League (ADR 0017, PR 7): every team's schedule ranked friendliest first, travel, time zones and
 * worth team by team, the crowded days, and the season so far against home court. Replaces the
 * Season Report and Schedule specs (season, schedule-disparity, audit-season-schedule,
 * team-records-legend) and the Season Report checks of result-season-policy.
 */

const h1 = (page: Page) => page.getByRole("heading", { level: 1 })
const soFar = (page: Page) => page.locator("section#so-far")
const terrain = (page: Page) => page.locator("ol.fc-terrain > li > a")
const picker = (page: Page) => page.getByLabel("Season", { exact: true })

/** Answers the publication check, as a list of published seasons or as a failure. */
async function publication(page: Page, seasons: string[] | "error") {
  await page.route("**/api/season-report-publication", (route) => seasons === "error"
    ? route.fulfill({ status: 503, json: { data: null, error: "Publication check unavailable" } })
    : route.fulfill({ json: { data: { seasons }, error: null } }))
}

/** Every season up to `last`, as the publication check lists them. */
function through(last: string) {
  const seasons: string[] = []
  for (let y = 1985; ; y++) {
    const s = `${y}-${String((y + 1) % 100).padStart(2, "0")}`
    seasons.push(s)
    if (s === last) return seasons
  }
}

test.describe("routes", () => {
  test("/schedule and /season redirect to League and keep the season", async ({ request }) => {
    const schedule = await request.get("/schedule?season=2024-25", { maxRedirects: 0 })
    expect(schedule.status()).toBe(307)
    expect(schedule.headers().location).toBe("/league?season=2024-25")
    const season = await request.get("/season?season=2024-25", { maxRedirects: 0 })
    expect(season.status()).toBe(307)
    expect(season.headers().location).toBe("/league?season=2024-25#so-far")
    const bare = await request.get("/season", { maxRedirects: 0 })
    expect(bare.headers().location).toBe("/league#so-far")
  })

  test("/season lands on the season so far, in view", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto("/season?season=2024-25")
    await expect(page).toHaveURL(/\/league\?season=2024-25#so-far$/)
    await expect(soFar(page).locator("[data-fc-rate]").first()).toBeVisible({ timeout: 60_000 })
    await expect(soFar(page).getByRole("heading", { level: 2 })).toBeInViewport()
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(400)
  })

  test("the League tab is current on League", async ({ page }) => {
    await page.goto("/league?season=2024-25")
    await expect(page.getByRole("navigation").getByRole("link", { name: "League" }).first()).toHaveAttribute("aria-current", "page")
  })
})

test.describe("one season", () => {
  test("a finished season ranks 30 schedules, says it is complete and links every team to its season", async ({ page }) => {
    await page.goto("/league?season=2024-25")
    await expect(h1(page)).toContainText(/friendliest schedule in 2024-25/i, { timeout: 60_000 })
    await expect(page.getByText("2024-25 season, complete")).toBeVisible()
    await expect(terrain(page)).toHaveCount(30)
    for (const href of await terrain(page).evaluateAll((els) => els.map((el) => el.getAttribute("href")))) {
      expect(href).toMatch(/^\/teams\?team=[A-Z]{3}&season=2024-25$/)
    }
    // Ranks are competition ranks: ties share a rank and the next skips.
    const ranks = (await page.locator("ol.fc-terrain .fc-rk").allTextContents()).map(Number)
    expect(ranks[0]).toBe(1)
    for (let i = 1; i < ranks.length; i++) expect(ranks[i] === ranks[i - 1] || ranks[i] === i + 1).toBe(true)
    // Net is signed and ordered friendliest first.
    const nets = (await page.locator("ol.fc-terrain .fc-netv").allTextContents()).map((t) => Number(t.replace("−", "-")))
    expect([...nets].sort((a, b) => b - a)).toEqual(nets)
    await expect(page.locator('.fc-lgt th[aria-sort="ascending"] button')).toHaveAttribute("data-sort", "team")
    const names = await page.locator(".fc-lgt tbody .fc-nm").allTextContents()
    expect(names).toHaveLength(30)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
    await page.locator('.fc-lgt [data-sort="team"]').click()
    await expect(page.locator('.fc-lgt th[aria-sort="descending"] button')).toHaveAttribute("data-sort", "team")
    await expect(page.locator(".fc-lgt tbody .fc-nm")).toHaveText([...names].reverse())
    // Clicking a team opens Team on that season.
    await terrain(page).first().click()
    await expect(page).toHaveURL(/\/teams\?team=[A-Z]{3}&season=2024-25/)
  })

  test("the season picker keeps the address in step, through reload and Back", async ({ page }) => {
    await page.goto("/league?season=2024-25")
    await expect(h1(page)).toContainText("2024-25", { timeout: 60_000 })
    await picker(page).selectOption("2023-24")
    await expect(page).toHaveURL(/season=2023-24/)
    await expect(h1(page)).toContainText("2023-24", { timeout: 60_000 })
    await page.reload()
    await expect(picker(page)).toHaveValue("2023-24")
    await page.goBack()
    await expect(picker(page)).toHaveValue("2024-25")
  })

  test("the current season says it is still being played", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-09T17:00:00Z"))
    await publication(page, through("2026-27"))
    await page.goto("/league?season=2026-27")
    await expect(page.getByText("2026-27 season, still being played")).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText(/Still changing\./)).toBeVisible()
  })

  test("team by team: sorting keeps the address, and a team opens its worth and records", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto("/league?season=2024-25")
    const table = page.locator("table.fc-lgt")
    await expect(table.locator("tbody tr")).toHaveCount(30, { timeout: 60_000 })
    await table.getByRole("button", { name: /Travel/ }).click()
    await expect(page).toHaveURL(/sort=travel/)
    await expect(table.getByRole("columnheader", { name: /Travel/ })).toHaveAttribute("aria-sort", "descending")
    const miles = (await table.locator("tbody tr td:nth-child(2)").allTextContents()).map((t) => Number(t.replace(/,/g, "")))
    expect([...miles].sort((a, b) => b - a)).toEqual(miles)
    await table.locator("tbody tr").first().getByRole("link").click()
    await expect(page).toHaveURL(/team=[A-Z]{3}/)
    await expect(page.locator("article#detail")).toBeVisible()
    await expect(page.locator("article#detail")).toContainText("What the rest edges were worth")
    await page.reload()
    await expect(page.locator("article#detail")).toBeVisible({ timeout: 60_000 })
  })
})

test.describe("seasons that are not like the others", () => {
  test("2019-20 is not ranked, but its season so far and its note still show", async ({ page }) => {
    const ranked: string[] = []
    page.on("request", (r) => { if (r.url().includes("/api/schedule-disparity")) ranked.push(r.url()) })
    await page.goto("/league?season=2019-20")
    await expect(h1(page)).toHaveText("2019-20 can't be ranked.", { timeout: 60_000 })
    await expect(page.getByRole("heading", { name: "Why 2019-20 is not ranked" })).toBeVisible()
    await expect(soFar(page).getByTestId("abnormal-season-note")).toBeVisible({ timeout: 60_000 })
    await expect(soFar(page).locator("[data-fc-rate]").first()).toBeVisible()
    expect(ranked).toEqual([])
  })

  for (const season of ["2020-21", "2011-12"]) {
    test(`${season} is ranked and its season so far carries the abnormal-season note`, async ({ page }) => {
      await page.goto(`/league?season=${season}`)
      await expect(terrain(page)).toHaveCount(30, { timeout: 60_000 })
      await expect(soFar(page).getByTestId("abnormal-season-note")).toBeVisible({ timeout: 60_000 })
    })
  }

  test("an unknown season falls back to the newest one and says so", async ({ page }) => {
    await page.goto("/league?season=1900-01")
    await expect(page.getByRole("status").filter({ hasText: "1900-01 is unavailable on this page" })).toBeVisible({ timeout: 60_000 })
    await expect(terrain(page)).toHaveCount(30, { timeout: 60_000 })
  })
})

test.describe("publication", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-09T17:00:00Z"))
  })

  test("without a season in the address, League waits for publication and then shows the newest published season", async ({ page }) => {
    await publication(page, through("2025-26"))
    await page.goto("/league")
    await expect(picker(page)).toHaveValue("2025-26", { timeout: 60_000 })
    await expect(page.getByRole("status").filter({ hasText: "Showing 2025-26. 2026-27 results are awaiting publication." })).toBeVisible()
    await expect(soFar(page).locator("[data-fc-rate]").first()).toBeVisible({ timeout: 60_000 })
  })

  test("a held season named in the address shows its schedules and holds every figure read from a result", async ({ page }) => {
    const reports: string[] = []
    page.on("request", (r) => { if (r.url().includes("/api/season-report?")) reports.push(r.url()) })
    await publication(page, through("2025-26"))
    await page.goto("/league?season=2026-27")
    await expect(terrain(page)).toHaveCount(30, { timeout: 60_000 })
    const held = soFar(page).getByTestId("league-awaiting")
    await expect(held).toContainText("2026-27 results are not published yet.")
    await expect(page.locator('.fc-contents a[href="#lg"], .fc-contents a[href="#ld-h"]')).toHaveCount(0)
    await expect(page.locator('.fc-contents a[href="#so-far"]')).toBeVisible()
    await expect(held.getByRole("link", { name: "See the 2025-26 season so far" })).toHaveAttribute("href", "/league?season=2025-26#so-far")
    await expect(page.locator("table.fc-lgt")).toHaveCount(0)
    await expect(page.locator("[data-fc-rate]")).toHaveCount(0)
    expect(reports).toEqual([])
  })

  test("a failed publication check offers to check again and never shows the held figures", async ({ page }) => {
    await publication(page, "error")
    await page.goto("/league?season=2026-27")
    await expect(soFar(page).getByRole("button", { name: "Check again" })).toBeVisible({ timeout: 60_000 })
    await expect(soFar(page)).not.toContainText("not published yet")
    await expect(page.locator("[data-fc-rate]")).toHaveCount(0)
  })

  test("a failed report shows the error and recovers on Try again", async ({ page }) => {
    let fail = true
    await page.route("**/api/season-report?*", (route) => fail
      ? route.fulfill({ status: 500, json: { data: null, error: "Season report unavailable" } })
      : route.fallback())
    await page.goto("/league?season=2024-25")
    await expect(soFar(page).getByText("The season so far did not load")).toBeVisible({ timeout: 60_000 })
    await expect(soFar(page)).toContainText("Season report unavailable")
    const links = page.getByRole("navigation", { name: "League sections" })
    await expect(links.getByRole("link", { name: "Results" })).toBeVisible()
    await expect(links.getByRole("link")).toHaveCount(1)
    fail = false
    await soFar(page).getByRole("button", { name: "Try again" }).click()
    await expect(links.getByRole("link")).toHaveCount(3, { timeout: 60_000 })
    await expect(soFar(page).locator("[data-fc-rate]").first()).toBeVisible({ timeout: 60_000 })
  })
})

test.describe("early season", () => {
  test("the season so far shows its home baseline without the historical API or rested-home games", async ({ page }) => {
    const report = { ...buildSeasonReport("2025-26", []), basis: "played", scheduledGames: 1230,
      completedGames: 10, latestFinalDate: "2025-10-24", seasonComplete: false,
      homeRate: { games: 10, homeWins: 7, winPct: 70 } }
    const { promise: releaseReport, resolve } = Promise.withResolvers<void>()
    await page.route("**/api/season-report?*", async (route) => {
      await releaseReport
      await route.fulfill({ json: { data: report, error: null } })
    })
    await page.route("**/api/analysis*", route => route.fulfill({ status: 503, json: { data: null, error: "Unavailable" } }))
    await page.goto("/league?season=2025-26")
    const result = page.locator("section#so-far")
    try {
      await expect(result.getByRole("status")).toHaveText("Loading the season so far")
    } finally {
      resolve()
    }
    await expect(result).toContainText("Any home team won 70 of 100 (7 of 10)", { timeout: 60_000 })
    await expect(result).toContainText("No home team has had more rest yet.")
    await expect(result.locator("[data-fc-rate]")).toHaveCount(1)
  })
})

test.describe("truths", () => {
  test("team records show their counts, read against home court, and \"—\" where a team was not counted", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    // Real 2024-25 report, with three teams bent to the edge cases.
    await page.route("**/api/season-report?*", async (route) => {
      const response = await route.fetch()
      const body = (await response.json()) as { data: SeasonReportResponse }
      const [a, b, c] = body.data.teams
      Object.assign(a, { restedGames: 0, restedWins: 0 })
      Object.assign(b, { restedGames: 5, restedWins: 2 })
      Object.assign(c, { travelMiles: 0, backToBacks: 0, restStates: { restedHome: 0, tiredHome: 0, neutralHome: 0, restedRoad: 0, tiredRoad: 0, neutralRoad: 0 } })
      await route.fulfill({ response, json: body })
    })
    await page.goto("/league?season=2024-25")
    const table = page.locator("table.fc-lgt")
    await expect(table.locator("tbody tr")).toHaveCount(30, { timeout: 60_000 })
    // Every rate on the page carries its count.
    for (const n of await page.locator("[data-fc-rate]").evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-fc-n"))))) {
      expect(n).toBeGreaterThan(0)
    }
    await expect(page.locator("p.fc-lgnote").filter({ hasText: "Reading the columns." })).toContainText("visiting teams. Compare each rate")
    // A rate reads against any home team, never against 50.
    await expect(table.getByRole("columnheader", { name: /Rested at home/ })).toBeVisible()
    await expect(page.getByText(/any home team \(\d+ of 100\)/)).toBeVisible()
    await expect(page.getByText(/\b50 of 100\b/)).toHaveCount(0)
    // Too few games shows the count, not a rate; none shows no 0.
    await expect(table.getByText("No games").first()).toBeVisible()
    await expect(table.getByText("2 of 5")).toBeVisible()
    await expect(table.locator("[data-fc-missing]").first()).toBeVisible()
    // No road calls: teal and orange stay off the team-by-team table (truths.spec checks forecast words).
    await expect(table.locator(".fc-called")).toHaveCount(0)
  })
})

for (const theme of ["light", "dark"] as Theme[]) {
  for (const width of [390, 1280]) {
    test(`League is accessible, fits and keeps its targets at ${width}px in ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await open(page, "/league?season=2024-25", theme)
      await expect(terrain(page)).toHaveCount(30, { timeout: 60_000 })
      await expect(soFar(page).locator("[data-fc-rate]").first()).toBeVisible({ timeout: 60_000 })
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0)
      // The shell's footer links are 44 px only on a phone, where accessibility.spec checks them.
      if (width === 390) expect(await smallTargets(page)).toEqual([])
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([])
    })
  }
}

test("a linked schedule stays marked when the ranking arrives after the report", async ({ page }) => {
  const ready = Promise.withResolvers<void>()
  await page.route("**/api/schedule-disparity?season=2024-25", async route => {
    await ready.promise
    await route.continue()
  })
  try {
    await page.goto("/league?season=2024-25#rank-TOR", { waitUntil: "domcontentloaded" })
    await expect(page.locator("#ld-h")).toBeVisible({ timeout: 60_000 })
  } finally {
    ready.resolve()
  }
  const current = page.locator(".fc-terrain li[data-current]")
  await expect(current).toHaveId("rank-TOR", { timeout: 60_000 })
  await expect(current).toBeInViewport()
  await expect(current).not.toHaveCSS("box-shadow", "none")
  await expect(page.locator(".fc-balance [aria-current=location]")).toHaveAttribute("href", "#rank-TOR")
  await page.locator('.fc-balance a[href="#rank-DAL"]').click()
  await expect(current).toHaveId("rank-DAL")
  await page.goBack()
  await expect(current).toHaveId("rank-TOR")
})
