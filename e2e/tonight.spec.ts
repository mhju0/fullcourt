import { expect, test, type Page } from "@playwright/test"

import type { GameDateCount, GameResponse, UpcomingGameWithRA } from "../src/types"
import { releaseAnalysis, releaseDates, releaseGame } from "./fixtures/release-data"

/**
 * Tonight (ADR 0017), on synthetic API data: every figure here exercises how the screen draws a
 * night, not what any night held. It carries the invariants of the board specs it replaced
 * (games, games-empty-days, games-cup-pending, games-overtime-records, game-status, home).
 */

type Nights = Record<string, GameResponse[]>

async function mock(page: Page, { dates, nights, upcoming = [], status = {} }: {
  dates: GameDateCount[] | ((season: string) => GameDateCount[])
  nights: Nights
  upcoming?: UpcomingGameWithRA[]
  status?: Record<string, number>
}) {
  const reads: string[] = []
  await page.route("**/api/games/dates?*", (route) => {
    const season = new URL(route.request().url()).searchParams.get("season") ?? ""
    reads.push(`dates:${season}`)
    return route.fulfill({ json: { data: typeof dates === "function" ? dates(season) : dates, error: null } })
  })
  await page.route("**/api/games/upcoming?*", (route) => route.fulfill({ json: { data: upcoming, error: null } }))
  await page.route("**/api/analysis", (route) => route.fulfill({ json: { data: releaseAnalysis, error: null } }))
  await page.route(/\/api\/games\/\d{4}-\d{2}-\d{2}(\?|$)/, (route) => {
    const date = new URL(route.request().url()).pathname.split("/").at(-1)!
    reads.push(date)
    if (status[date]) return route.fulfill({ status: status[date], json: { data: null, error: "Schedule unavailable" } })
    return route.fulfill({ json: { data: nights[date] ?? [], error: null } })
  })
  return reads
}

function game(date: string, id: number, patch: Partial<GameResponse> = {}): GameResponse {
  return { ...releaseGame(date), id, ...patch }
}

const unplayed = { status: "scheduled", homeScore: null, awayScore: null } as const
const POR = { id: 3, name: "Trail Blazers", abbreviation: "POR", city: "Portland" }
const DEN = { id: 4, name: "Nuggets", abbreviation: "DEN", city: "Denver" }
const NYK = { id: 5, name: "Knicks", abbreviation: "NYK", city: "New York" }

const h1 = (page: Page) => page.getByRole("heading", { level: 1 })
const strip = (page: Page) => page.getByRole("list", { name: "Nights of the season, earlier to the left" })
/** Called marks on the night itself, leaving out "Big gaps coming up", which is other nights. */
const called = (page: Page) => page.locator('main [data-fc-mark="called"]:not(section[aria-labelledby="up-h"] *)')

test.describe("tonight", () => {
  test("the headline count, the picker's count and the called marks agree", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-20T16:00:00Z"))
    const night = [
      game("2026-10-20", 1, { ...unplayed, restAdvantage: { differential: 3.4, advantageTeam: "home" } }),
      game("2026-10-20", 2, { ...unplayed, awayTeam: POR, homeTeam: DEN, restAdvantage: { differential: -5.6, advantageTeam: "away" } }),
      game("2026-10-20", 3, { ...unplayed, awayTeam: NYK, restAdvantage: { differential: 1.2, advantageTeam: "home" } }),
      game("2026-10-20", 4, { ...unplayed, awayTeam: DEN, homeTeam: POR, restAdvantage: { differential: 0.2, advantageTeam: "neutral" } }),
    ]
    await mock(page, { dates: [{ date: "2026-10-20", gameCount: 4, clearHomeRested: 1, measuredGames: 4 }], nights: { "2026-10-20": night } })
    await page.goto("/")
    await expect(h1(page)).toHaveText("1 clear rest gap tonight with the rested team at home.")
    await expect(strip(page).locator('a[aria-current="date"]')).toHaveAccessibleName("Tuesday, October 20, today: 4 games, 1 clear rest gap with the rested team at home.")
    await expect(called(page)).toHaveCount(1)
    await expect(page.locator("article.fc-card")).toHaveCount(1)
    await expect(page.locator("article.fc-card h2")).toHaveText("Brooklyn at Boston")
    // A rested visitor is counted apart, drawn in ink and never called.
    await expect(page.getByText("1 more where the rested team is visiting.")).toBeVisible()
    await expect(page.locator("#game-2 .fc-side")).toHaveText("Portland much more rested, visiting")
    await expect(page.locator("#game-2 [data-fc-mark]")).toHaveCount(0)
    await expect(page.locator("#game-4 .fc-side")).toHaveText("About even")
    // Every rate carries its count, and is read against home court.
    const card = page.locator("article.fc-card")
    await expect(card.locator("[data-fc-rate]")).toHaveCount(2)
    await expect(card.locator(".fc-history")).toContainText("Home teams this rested won 64 of 100 (200 games). Any home team wins 60 (5,000 games).")
  })

  test("a night with no clear home gap still leads with its top game, and its count is 0", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-20T16:00:00Z"))
    const night = [game("2026-10-20", 1, { ...unplayed, restAdvantage: { differential: -3.4, advantageTeam: "away" } })]
    await mock(page, { dates: [{ date: "2026-10-20", gameCount: 1, clearHomeRested: 0, measuredGames: 1 }], nights: { "2026-10-20": night } })
    await page.goto("/")
    await expect(h1(page)).toHaveText("No clear rest gap tonight with the rested team at home.")
    await expect(strip(page).locator('a[aria-current="date"] .fc-cl')).toHaveCount(0)
    await expect(called(page)).toHaveCount(0)
  })

  test("a night with no measured game reads — in the picker, not 0", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-20T16:00:00Z"))
    const night = [game("2026-10-20", 1, { ...unplayed, homeFatigue: null, awayFatigue: null, restAdvantage: null })]
    await mock(page, { dates: [{ date: "2026-10-20", gameCount: 1, clearHomeRested: 0, measuredGames: 0 }], nights: { "2026-10-20": night } })
    await page.goto("/")
    const today = strip(page).locator('a[aria-current="date"]')
    await expect(today).toHaveAccessibleName("Tuesday, October 20, today: 1 game, rest gaps not measured.")
    await expect(today.locator(".fc-cl.fc-none")).toHaveText("—")
    await expect(page.locator("#game-1 [data-fc-missing]")).toContainText("Not measured")
    await expect(page.getByText("1 game is not measured.")).toBeVisible()
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rest is not measured for tonight's games.")
  })

  test("a future night after the first unplayed date is labelled projected", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-20T16:00:00Z"))
    const later = game("2026-11-05", 7, { ...unplayed, projectedFatigue: true, restAdvantage: { differential: 5.5, advantageTeam: "home" } })
    await mock(page, {
      dates: [
        { date: "2026-10-20", gameCount: 1, clearHomeRested: 0, measuredGames: 1 },
        { date: "2026-11-05", gameCount: 1, clearHomeRested: 1, measuredGames: 1, projected: true },
      ],
      nights: { "2026-10-20": [game("2026-10-20", 1, unplayed)], "2026-11-05": [later] },
    })
    await page.goto("/?date=2026-11-05")
    await expect(h1(page)).toHaveText("1 clear rest gap projected for Thu, Nov 5 with the rested team at home.")
    await expect(page.locator(".fc-lede .fc-tag")).toHaveText("Projected from the schedule")
    const cell = strip(page).locator('a[aria-current="date"]')
    await expect(cell).toHaveAccessibleName("Thursday, November 5: 1 game, 1 clear rest gap with the rested team at home, projected.")
    await expect(cell).toHaveClass(/fc-fut/)
    await expect(page.getByRole("link", { name: "Back to today" })).toBeVisible()
  })

  test("a past night shows final scores and one total, never a mark on a single game", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-09-15T17:00:00Z"))
    await mock(page, { dates: releaseDates, nights: { "2024-12-25": [releaseGame("2024-12-25")] } })
    await page.goto("/?date=2024-12-25")
    await expect(h1(page)).toHaveText("There was 1 clear rest gap that night with the rested team at home.")
    const card = page.locator("article.fc-card")
    await expect(card).toContainText("Final: Brooklyn 100, Boston 110")
    // The history line says what home teams won over the years; nothing marks how this game went.
    await expect(card).not.toContainText(/\b(W|L|Won|Lost|Win|Loss|Correct|Hit|Missed)\b|✓|✗/)
    await expect(page.locator(".fc-agg")).toHaveText(/More-rested home teams won 1 of 1\. One night proves nothing\./)
  })
})

test.describe("nights and the address", () => {
  test("links restore the night, history moves A to B to A, and a reload keeps it", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-09-15T17:00:00Z"))
    // No games on Christmas Eve this time, so the night between is an empty one.
    const dates = (season: string) => [
      { date: "2024-12-20", gameCount: 1, clearHomeRested: 0, measuredGames: 1 },
      ...releaseDates(season).filter((d) => !d.date.endsWith("12-24")),
    ]
    await mock(page, { dates, nights: { "2024-12-25": [releaseGame("2024-12-25")] } })
    await page.goto("/?date=2024-12-25")
    await expect(page.locator("article.fc-card")).toHaveCount(1)
    await strip(page).getByRole("link", { name: /^Tuesday, December 24:/ }).click()
    await expect(page).toHaveURL(/date=2024-12-24/)
    await expect(h1(page)).toHaveText("No games on Tue, Dec 24.")
    await expect(page.locator(".fc-sub")).toContainText("Christmas Eve. No games scheduled.")
    await page.reload()
    await expect(page.locator(".fc-sub")).toContainText("Christmas Eve. No games scheduled.")
    await page.goBack()
    await expect(page).toHaveURL(/date=2024-12-25/)
    await expect(page.locator("article.fc-card")).toHaveCount(1)
    await page.goForward()
    await expect(h1(page)).toHaveText("No games on Tue, Dec 24.")
  })

  test("a date alone picks its season, and a date that cannot exist falls back and says so", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-09-15T17:00:00Z"))
    const reads = await mock(page, { dates: releaseDates, nights: { "2023-12-25": [releaseGame("2023-12-25")] } })
    await page.goto("/?date=2023-12-25")
    await expect(page.locator("article.fc-card")).toHaveCount(1)
    expect(reads).toContain("dates:2023-24")
    await page.goto("/?date=2024-02-30")
    await expect(page.getByText(/That isn't a date we can read/)).toBeVisible()
    await expect(page).not.toHaveURL(/date=2024-02-30/)
  })

  test("the date form reaches another season", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-09-15T17:00:00Z"))
    const reads = await mock(page, { dates: releaseDates, nights: { "2024-12-25": [releaseGame("2024-12-25")], "2022-12-25": [releaseGame("2022-12-25")] } })
    await page.goto("/?date=2024-12-25")
    await page.getByLabel("Pick a date").fill("2022-12-25")
    await page.getByRole("button", { name: "Go to date" }).click()
    await expect(page).toHaveURL(/date=2022-12-25/)
    // Both nights are past, so the heading alone can't tell them apart: wait on the reads.
    await expect.poll(() => reads).toEqual(expect.arrayContaining(["dates:2022-23", "2022-12-25"]))
    await expect(h1(page)).toContainText("that night")
  })

  test("the Tonight tab from another night comes back to tonight", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-09-15T17:00:00Z"))
    await mock(page, { dates: releaseDates, nights: { "2024-12-25": [releaseGame("2024-12-25")] } })
    await page.goto("/?date=2024-12-25")
    await expect(page.locator("article.fc-card")).toHaveCount(1)
    await page.getByRole("navigation", { name: "Main", exact: true }).getByRole("link", { name: "Tonight", exact: true }).click()
    await expect(page).not.toHaveURL(/date=2024-12-25/)
  })

  test("old /games links land here with their night and game, and /upcoming lands here", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-09-15T17:00:00Z"))
    await mock(page, { dates: releaseDates, nights: { "2024-12-25": [releaseGame("2024-12-25")] } })
    await page.goto("/games?date=2024-12-25&game=20241225")
    await expect(page).toHaveURL(/^https?:\/\/[^/]+\/\?date=2024-12-25&game=20241225/)
    await expect(page.locator("#game-20241225")).toHaveAttribute("data-target", "")
    await page.goto("/upcoming")
    await expect(page).toHaveURL(/^https?:\/\/[^/]+\/(?:\?|$)/)
  })

  test("the night stays until 6 AM ET and moves on after", async ({ page }) => {
    await mock(page, {
      dates: [
        { date: "2026-10-20", gameCount: 1, clearHomeRested: 0, measuredGames: 1 },
        { date: "2026-10-21", gameCount: 1, clearHomeRested: 0, measuredGames: 1 },
      ],
      nights: { "2026-10-20": [game("2026-10-20", 1, unplayed)], "2026-10-21": [game("2026-10-21", 2, unplayed)] },
    })
    await page.clock.setFixedTime(new Date("2026-10-21T04:30:00Z"))
    await page.goto("/")
    await expect(strip(page).locator('a[aria-current="date"]')).toHaveAccessibleName(/^Tuesday, October 20, today:/)
    await page.clock.setFixedTime(new Date("2026-10-21T10:30:00Z"))
    await page.goto("/")
    await expect(strip(page).locator('a[aria-current="date"]')).toHaveAccessibleName(/^Wednesday, October 21, today:/)
  })
})

test.describe("empty days and held games", () => {
  const season = [
    { date: "2026-10-20", gameCount: 2, clearHomeRested: 0, measuredGames: 2 },
    { date: "2026-10-26", gameCount: 5, clearHomeRested: 0, measuredGames: 5 },
    { date: "2027-04-11", gameCount: 15, clearHomeRested: 0, measuredGames: 15 },
  ]

  test("every empty day says why", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-26T16:00:00Z"))
    await mock(page, { dates: season, nights: {} })
    for (const [date, heading, message] of [
      ["2026-11-03", "No games on Tue, Nov 3.", "Election Day. No games scheduled."],
      ["2026-11-26", "No games on Thu, Nov 26.", "Thanksgiving. No games scheduled."],
      ["2026-12-24", "No games on Thu, Dec 24.", "Christmas Eve. No games scheduled."],
      ["2026-12-11", "No regular-season games on Fri, Dec 11.", "NBA Cup Championship: San Antonio vs. Boston in Indianapolis. No regular-season games scheduled."],
      ["2027-02-19", "No games on Fri, Feb 19.", "All-Star break."],
      ["2027-04-10", "No games on Sat, Apr 10.", "League off day before the regular-season finale."],
    ]) {
      await page.goto(`/?date=${date}`)
      await expect(h1(page), date).toHaveText(heading)
      await expect(page.locator(".fc-sub"), date).toContainText(message)
    }
  })

  test("the Cup final is outside the regular-season slate even when it is today", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-11T16:00:00Z"))
    await mock(page, { dates: season, nights: {} })
    await page.goto("/")
    await expect(h1(page)).toHaveText("No regular-season games today.")
    await expect(page.locator(".fc-sub")).toContainText("NBA Cup Championship")
    await expect(page.locator(".fc-sub")).toContainText("The next regular-season games are on")
  })

  test("Cup nights before the schedule is set read TBD, in the heading and the picker", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-26T16:00:00Z"))
    await mock(page, { dates: season, nights: {} })
    await page.goto("/?date=2026-12-04")
    await expect(h1(page)).toHaveText("Games on Fri, Dec 4 wait on the NBA Cup schedule.")
    await expect(page.locator(".fc-sub")).toContainText("NBA Cup schedule pending. Matchups to be announced.")
    const cell = strip(page).locator('a[aria-current="date"]')
    await expect(cell.locator(".fc-gn")).toHaveText("TBD")
    await expect(cell).toHaveAccessibleName(/^Friday, December 4: games to be set by the NBA Cup schedule\./)
  })

  test("a failed load is an error with a way to retry, never an empty day", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-26T16:00:00Z"))
    let fail = true
    await mock(page, { dates: season, nights: {} })
    await page.route("**/api/games/2026-10-20", (route) => fail
      ? route.fulfill({ status: 500, json: { data: null, error: "Schedule unavailable" } })
      : route.fulfill({ json: { data: [game("2026-10-20", 1, unplayed)], error: null } }))
    await page.goto("/?date=2026-10-20")
    await expect(h1(page)).toHaveText("We couldn't load the games for Tue, Oct 20.")
    await expect(page.locator("main").getByRole("alert")).toContainText("Schedule unavailable")
    await expect(page.locator(".fc-lede")).not.toContainText("No games")
    fail = false
    await page.getByRole("button", { name: "Try again" }).click()
    await expect(page.locator("#game-1")).toBeVisible()
  })

  test("a pending Cup schedule hides a stale rest pair, and overtime stays on the final", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-13T17:00:00Z"))
    const held = game("2026-12-12", 9, {
      awayTeam: POR, overtimePeriods: 2, cupSchedulePending: { home: true, away: false },
      homeFatigue: { ...releaseGame("2026-12-12").homeFatigue!, score: 9.9, isBackToBack: true },
      restAdvantage: { differential: 7.8, advantageTeam: "home" },
    })
    await mock(page, { dates: [{ date: "2026-12-12", gameCount: 1, clearHomeRested: 0, measuredGames: 0 }], nights: { "2026-12-12": [held] } })
    await page.goto("/?date=2026-12-12")
    await expect(h1(page)).toHaveText("Rest gaps for Sat, Dec 12 are waiting on the NBA Cup schedule.")
    // The row puts the result in its time column and each score beside its team.
    await expect(page.locator("#game-9 .fc-rwhen")).toHaveText("Final (2OT)")
    await expect(page.locator("#game-9 .fc-away")).toHaveText("Portland Trail Blazers 100")
    await expect(page.locator("#game-9 .fc-home")).toHaveText("Boston Celtics 110")
    await expect(page.locator("#game-9")).toHaveAccessibleName(/^Final \(2OT\) Portland Trail Blazers 100 at Boston Celtics 110 Rest gap coming/)
    await expect(page.locator("#game-9")).toContainText("Rest gap coming once the Cup schedule is set")
    await expect(page.locator("main [data-fc-mark]")).toHaveCount(0)
    await expect(page.locator("main")).not.toContainText("9.9")
    await expect(page.locator("main")).not.toContainText("7.8")
  })

  for (const status of ["postponed", "cancelled"] as const) {
    test(`a ${status} game says so at any hour`, async ({ page }) => {
      const held = game("2026-10-20", 1, { status, homeScore: null, awayScore: null, homeFatigue: null, awayFatigue: null, restAdvantage: null })
      await mock(page, { dates: [{ date: "2026-10-20", gameCount: 1, clearHomeRested: 0, measuredGames: 0 }], nights: { "2026-10-20": [held] } })
      for (const hours of [0, 3, 12]) {
        await page.clock.setFixedTime(new Date(Date.parse(held.tipOffUtc!) + hours * 3_600_000))
        await page.goto("/?date=2026-10-20")
        const row = page.locator("#game-1")
        await expect(row).toContainText(status === "postponed" ? "Postponed" : "Cancelled")
        await expect(row).not.toContainText(/Live|Result pending|0-0/)
      }
    })
  }

  test("live and pending come from the clock, and a game before its tip shows its time", async ({ page }) => {
    const at = (id: number, et: string, utc: string, away = POR) =>
      game("2026-10-20", id, { ...unplayed, awayTeam: away, tipOffEt: et, tipOffUtc: utc, restAdvantage: { differential: 0.1, advantageTeam: "neutral" } })
    const night = [
      at(1, "3:00 PM ET", "2026-10-20T19:00:00.000Z"),
      at(2, "7:00 PM ET", "2026-10-20T23:00:00.000Z", NYK),
      at(3, "9:50 PM ET", "2026-10-21T01:50:00.000Z", DEN),
    ]
    await mock(page, { dates: [{ date: "2026-10-20", gameCount: 3, clearHomeRested: 0, measuredGames: 3 }], nights: { "2026-10-20": night } })
    await page.clock.setFixedTime(new Date("2026-10-20T23:30:00Z"))
    await page.goto("/")
    await expect(page.locator("#game-1")).toContainText("Result pending, tipped 3:00 PM ET")
    await expect(page.locator("#game-2")).toContainText("Live, tipped 7:00 PM ET")
    await expect(page.locator("#game-3")).toContainText("9:50 PM ET")
    await expect(page.locator("#game-3")).not.toContainText(/Live|pending/)
    await page.clock.setFixedTime(new Date("2026-10-20T15:00:00Z"))
    await page.goto("/")
    await expect(page.locator("main")).not.toContainText(/Live,|Result pending|Final/)
  })
})

test.describe("big gaps coming up", () => {
  test("lists the next large home gaps on other nights, each a called mark", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-20T16:00:00Z"))
    const up = (gameId: number, date: string, d: number): UpcomingGameWithRA => ({
      gameId, date, season: "2026-27", tipOffUtc: `${date}T23:00:00.000Z`,
      homeTeam: { id: 1, name: "Celtics", abbreviation: "BOS", city: "Boston" }, awayTeam: POR,
      homeFatigueScore: 0, awayFatigueScore: d, restAdvantageDifferential: d, predictedAdvantageAbbreviation: "BOS", neutralCity: null, projectedFatigue: true,
    })
    await mock(page, {
      dates: [{ date: "2026-10-20", gameCount: 1, clearHomeRested: 0, measuredGames: 1 }],
      nights: { "2026-10-20": [game("2026-10-20", 1, unplayed)] },
      upcoming: [up(11, "2026-10-20", 6), up(12, "2026-10-23", 5.2), up(13, "2026-10-25", 7)],
    })
    await page.goto("/")
    const section = page.locator('section[aria-labelledby="up-h"]')
    await expect(section.getByRole("heading", { name: "Big gaps coming up" })).toBeVisible()
    await expect(section.getByRole("link")).toHaveCount(2)
    await expect(section.locator('[data-fc-mark="called"][data-fc-venue="home"][data-fc-gap="large"]')).toHaveCount(2)
    await expect(section.getByRole("link").first()).toHaveAttribute("href", "/game?id=12&date=2026-10-23")
    await expect(section).toContainText("Projected from the schedule so far.")
  })
})

test.describe("rows and cards on any screen", () => {
  const night = () => [
    game("2026-10-20", 1, { ...unplayed, restAdvantage: { differential: 5.4, advantageTeam: "home" } }),
    game("2026-10-20", 2, { ...unplayed, tipOffEt: "10:00 PM ET", awayTeam: POR, homeTeam: DEN, restAdvantage: { differential: -5.6, advantageTeam: "away" } }),
    game("2026-10-20", 3, { ...unplayed, awayTeam: NYK, restAdvantage: { differential: 1.2, advantageTeam: "home" } }),
    game("2026-10-20", 4, { ...unplayed, awayTeam: DEN, homeTeam: POR, restAdvantage: { differential: 0.2, advantageTeam: "neutral" } }),
  ]
  const dates = [{ date: "2026-10-20", gameCount: 4, clearHomeRested: 1, measuredGames: 4 }]

  test("a failed logo does not hide the next matchup’s logo", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.clock.setFixedTime(new Date("2026-10-20T16:00:00Z"))
    await mock(page, { dates, nights: { "2026-10-20": night() } })
    await page.route("https://a.espncdn.com/**", route => route.fulfill({
      contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28"/>',
    }))
    await page.goto("/")
    await page.locator("#game-1").click()
    const logo = page.locator("#selected-matchup .fc-card-logos .fc-logo").first()
    const light = logo.locator(".fc-logo-l")
    await expect(logo.locator(".fc-initials")).toHaveAttribute("data-code", "BKN")
    await light.dispatchEvent("error")
    await expect(light).toHaveAttribute("hidden", "")
    await page.locator("#game-2").click()
    await expect(logo.locator(".fc-initials")).toHaveAttribute("data-code", "POR")
    await expect(light).not.toHaveAttribute("hidden", "")
  })

  test("a keyboard user can return from the mobile comparison to the selected game", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.clock.setFixedTime(new Date("2026-10-20T16:00:00Z"))
    await mock(page, { dates, nights: { "2026-10-20": night() } })
    await page.goto("/")
    const row = page.locator("#game-2")
    await row.focus()
    await page.keyboard.press("Enter")
    const comparison = page.locator("#selected-matchup")
    await expect(comparison).toBeFocused()
    const back = comparison.getByRole("button", { name: "Back to selected matchup" })
    await expect(back).toBeVisible()
    for (const selector of ["a[href^=\"/game?\"]", "a[href*=\"team=POR\"]", "a[href*=\"team=DEN\"]", "a.fc-history", "a.fc-textlink", "summary", "button.fc-return-row"]) {
      await page.keyboard.press("Tab")
      await expect(comparison.locator(selector + ":focus")).toHaveCount(1)
    }
    await expect(back).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(row).toBeFocused()
    await expect(row).toBeInViewport()
    await page.goto("/?game=4")
    await expect(comparison.locator("article")).toHaveAttribute("id", "preview-4")
    await expect(comparison.locator(".fc-kicker").first()).toBeInViewport()
  })

  test("every row shares its columns, whatever the team names", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.clock.setFixedTime(new Date("2026-10-20T16:00:00Z"))
    await mock(page, { dates, nights: { "2026-10-20": night() } })
    await page.goto("/")
    const rows = page.locator("section[aria-labelledby='rest-h'] .fc-mrow")
    await expect(rows).toHaveCount(4)
    await page.locator("#game-2").click()
    await expect(page.locator("#game-2")).toHaveAttribute("aria-pressed", "true")
    await expect(page.locator("#selected-matchup article")).toHaveAttribute("id", "preview-2")
    await page.evaluate(() => window.history.pushState(null, "", "?game=3"))
    await expect(page.locator("#selected-matchup article")).toHaveAttribute("id", "preview-3")
    // Wrapped white text must stay on the solid part of the background.
    const called = rows.locator(".fc-side.fc-called").first()
    await expect(called).toBeVisible()
    const inset = await called.evaluate((el) => {
      const style = getComputedStyle(el)
      return parseFloat(style.paddingRight) - parseFloat(style.borderTopRightRadius)
    })
    expect(inset).toBeGreaterThanOrEqual(0)
    const edges = await rows.evaluateAll((els) => els.map((el) => ({
      at: Math.round(el.querySelector(".fc-rat")!.getBoundingClientRect().left),
      home: Math.round(el.querySelector(".fc-home")!.getBoundingClientRect().left),
      side: Math.round(el.querySelector(".fc-side")!.getBoundingClientRect().right),
    })))
    for (const e of edges) expect(e).toEqual(edges[0])
    const lateTip = page.locator("#game-2 .fc-rwhen")
    await expect(lateTip).toHaveText("10:00 PM ET")
    expect(await lateTip.evaluate(el => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getClientRects().length
    })).toBe(1)
    // Each team is named in full, beside its logo.
    await expect(page.locator("#game-2 .fc-away")).toHaveText("Portland Trail Blazers")
    await expect(page.locator("#game-2 .fc-away img").first()).toHaveAttribute("alt", "")
  })

  test("nothing scrolls sideways at 320 px with 200% text", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await page.clock.setFixedTime(new Date("2026-10-20T16:00:00Z"))
    await mock(page, { dates, nights: { "2026-10-20": night() } })
    await page.goto("/")
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" })
    await expect(page.locator("article.fc-card")).toHaveCount(1)
    await expect(page.locator(".fc-mrow")).toHaveCount(4)
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth)).toBe(0)
  })
})
