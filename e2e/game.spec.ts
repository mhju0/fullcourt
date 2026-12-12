import { expect, test, type Page } from "@playwright/test"

import type { GameDetailResponse, GameResponse, TeamRecentResultGame } from "../src/types"
import { releaseAnalysis, releaseDates, releaseGame } from "./fixtures/release-data"

/**
 * Game (ADR 0017), on synthetic API data: who is more rested and why, what history says against
 * home court, each team's week and its last 5. The figures exercise the drawing only.
 */

async function mock(page: Page, details: Record<number, GameDetailResponse>, nights: Record<string, GameResponse[]> = {}) {
  await page.route("**/api/analysis", (route) => route.fulfill({ json: { data: releaseAnalysis, error: null } }))
  await page.route("**/api/games/dates?*", (route) =>
    route.fulfill({ json: { data: releaseDates(new URL(route.request().url()).searchParams.get("season") ?? "2024-25"), error: null } }))
  await page.route(/\/api\/games\/\d{4}-\d{2}-\d{2}(\?|$)/, (route) =>
    route.fulfill({ json: { data: nights[new URL(route.request().url()).pathname.split("/").at(-1)!] ?? [], error: null } }))
  await page.route(/\/api\/game\/[^/]+$/, (route) => {
    const id = Number(new URL(route.request().url()).pathname.split("/").at(-1))
    const detail = details[id]
    return detail
      ? route.fulfill({ json: { data: detail, error: null } })
      : route.fulfill({ status: 404, json: { data: null, error: "Game not found" } })
  })
}

const last = (won: boolean[], opponent = "NYK"): TeamRecentResultGame[] =>
  won.map((w, i) => ({ gameId: 900 + i, date: `2026-10-${10 + i}`, opponentAbbreviation: opponent, isHome: i % 2 === 0, teamScore: w ? 110 : 98, opponentScore: w ? 101 : 104, won: w }))

const detail = (game: GameResponse, home: boolean[] = [true, true, false, true, true], away: boolean[] = [false, true, false, false, true]): GameDetailResponse =>
  ({ game, homeRecentWeek: last(home), awayRecentWeek: last(away, "MIA") })

const h1 = (page: Page) => page.getByRole("heading", { level: 1 })

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-20T16:00:00Z"))
})

test("a called game answers, shows its history against home court with counts, and its week", async ({ page }) => {
  const game: GameResponse = { ...releaseGame("2026-10-20"), id: 1, status: "scheduled", homeScore: null, awayScore: null, restAdvantage: { differential: 3.4, advantageTeam: "home" } }
  await mock(page, { 1: detail(game) })
  await page.goto("/game?id=1&date=2026-10-20")
  await expect(h1(page)).toHaveText("Boston is clearly more rested.")
  await expect(page.locator('[data-fc-mark="called"]')).toHaveAttribute("data-fc-gap", "medium")
  const history = page.locator("#history")
  await expect(history).toContainText("Home teams this rested won 64 of 100 (200 games). Any home team wins 60 (5,000 games).")
  await expect(history.locator(".fc-bar-row [data-fc-rate]")).toHaveCount(2)
  await expect(history.locator(".fc-bar-row [data-fc-rate]").first()).toHaveAttribute("data-fc-n", "200")
  await expect(history).toContainText("This shows what happened, not what caused it.")
  const table = page.getByRole("table", { name: "Each team's week before this game" })
  await expect(table.getByRole("row", { name: /^Back-to-back/ })).toContainText("Yes")
  await page.getByText("The numbers behind it").click()
  await expect(page.getByText("Brooklyn 4.00, Boston 1.00. Gap: 3.40 (clearly more rested).")).toBeVisible()
  // Recent form is team context: wins and losses of past games, never of this one.
  await expect(page.getByRole("heading", { name: "Boston: 4 wins in the last 5" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Brooklyn: 2 wins in the last 5" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Back to tonight" })).toHaveAttribute("href", "/")
})

test("a rested visitor is drawn in ink and read against what any visitor wins", async ({ page }) => {
  const game: GameResponse = { ...releaseGame("2026-10-20"), id: 2, status: "scheduled", homeScore: null, awayScore: null, restAdvantage: { differential: -5.6, advantageTeam: "away" } }
  await mock(page, { 2: detail(game) })
  await page.goto("/game?id=2&date=2026-10-20")
  await expect(h1(page)).toHaveText("Brooklyn is much more rested.")
  await expect(page.locator("[data-fc-mark]")).toHaveCount(0)
  await expect(page.locator("#history")).toContainText("Rested visitors won 41 of 100 (700 games). Visitors overall win 40 (5,000 games).")
})

test("a final game keeps its date in the back link and the team's season when it came from one", async ({ page }) => {
  await mock(page, { 20241225: detail(releaseGame("2024-12-25")) })
  await page.goto("/game?id=20241225&date=2024-12-25&team=bos")
  await expect(h1(page)).toHaveText("Boston was clearly more rested.")
  await expect(page.getByRole("link", { name: "Back to Wed, Dec 25" })).toHaveAttribute("href", "/?date=2024-12-25")
  await expect(page.getByRole("link", { name: "Back to Boston’s season" })).toHaveAttribute("href", "/teams?team=BOS")
})

test("with no id it opens the night's first game in Tonight's order", async ({ page }) => {
  const small = { ...releaseGame("2024-12-25"), id: 5, restAdvantage: { differential: 1, advantageTeam: "home" as const } }
  const big = { ...releaseGame("2024-12-25"), id: 6, restAdvantage: { differential: 5.5, advantageTeam: "home" as const } }
  await mock(page, { 6: detail(big) }, { "2024-12-25": [small, big] })
  await page.goto("/game?date=2024-12-25")
  await expect(h1(page)).toHaveText("Boston was much more rested.")
})

test("a game that does not exist says so and offers tonight", async ({ page }) => {
  await mock(page, {})
  for (const url of ["/game?id=abc", "/game?id=999"]) {
    await page.goto(url)
    await expect(h1(page), url).toHaveText("We can't find that game.")
    await expect(page.getByRole("link", { name: "See tonight's games" })).toHaveAttribute("href", "/")
  }
})

test("a pending Cup schedule shows no stale rest figures", async ({ page }) => {
  const game: GameResponse = {
    ...releaseGame("2026-12-12"), id: 9, overtimePeriods: 2, cupSchedulePending: { home: true, away: false },
    homeFatigue: { ...releaseGame("2026-12-12").homeFatigue!, score: 9.9 }, restAdvantage: { differential: 7.8, advantageTeam: "home" },
  }
  await page.clock.setFixedTime(new Date("2026-12-13T17:00:00Z"))
  await mock(page, { 9: detail(game) })
  await page.goto("/game?id=9&date=2026-12-12")
  await expect(h1(page)).toHaveText("Rest gap coming once the Cup schedule is set.")
  await expect(page.locator("main")).toContainText("(2OT)")
  await expect(page.locator("main")).not.toContainText("9.9")
  await expect(page.locator("main")).not.toContainText("7.8")
  await expect(page.getByRole("table")).toHaveCount(0)
  await expect(page.locator("[data-fc-mark]")).toHaveCount(0)
})

test("a game with no reading reads — and Not measured", async ({ page }) => {
  const game: GameResponse = { ...releaseGame("2026-10-20"), id: 3, status: "scheduled", homeScore: null, awayScore: null, homeFatigue: null, awayFatigue: null, restAdvantage: null }
  await mock(page, { 3: detail(game, [], []) })
  await page.goto("/game?id=3&date=2026-10-20")
  await expect(h1(page)).toContainText("Not measured for this game.")
  await expect(page.locator("[data-fc-missing]").first()).toContainText("—")
})

test("a projected game says so", async ({ page }) => {
  const game: GameResponse = { ...releaseGame("2026-11-05"), id: 4, status: "scheduled", homeScore: null, awayScore: null, projectedFatigue: true, restAdvantage: { differential: 5.5, advantageTeam: "home" } }
  await mock(page, { 4: detail(game, [], []) })
  await page.goto("/game?id=4&date=2026-11-05")
  await expect(page.locator(".fc-metarow .fc-tag")).toHaveText("Projected from the schedule")
})

test("schedule facts distinguish four nights, and altitude is tonight's venue only", async ({ request }) => {
  const response = await request.get("/api/games/2026-04-12");
  expect(response.ok()).toBeTruthy();
  const { data } = (await response.json()) as { data: GameResponse[] };
  const detroit = data.find((game) => game.awayTeam.abbreviation === "DET");
  expect(detroit).toBeDefined();
  expect(detroit?.awayFatigue?.is3In4).toBe(false);
  const prior = await Promise.all(["2026-04-09", "2026-04-10", "2026-04-11"].map(async date => {
    const result = await request.get(`/api/games/${date}`);
    expect(result.ok()).toBeTruthy();
    return ((await result.json()) as { data: GameResponse[] }).data;
  }));
  let denseTeams = 0;
  for (const game of data) {
    for (const side of ["home", "away"] as const) {
      const teamId = game[`${side}Team`].id;
      const count = 1 + prior.flat().filter(g => g.homeTeam.id === teamId || g.awayTeam.id === teamId).length;
      const dense = count >= 3;
      if (dense) denseTeams++;
      expect(game[`${side}Fatigue`]?.is3In4, `team ${teamId}: ${count} games in four nights`).toBe(dense);
    }
  }
  expect(denseTeams).toBeGreaterThan(0);
  const oklahoma = data.find((game) => game.homeTeam.abbreviation === "OKC");
  // The Thunder came home from altitude: no carryover charge, so no altitude flag.
  expect(oklahoma).toBeDefined();
  expect(oklahoma?.homeFatigue?.altitudePenalty).toBe(false);
  expect(oklahoma?.homeFatigue?.altitudeArenaLabel).toBeNull();
});
