import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

import type { RestAdvantage, ScheduleDisparityResponse, TeamScheduleGame } from "../src/types"
import { releaseAnalysis } from "./fixtures/release-data"
import { open, smallTargets, type Theme } from "./fixtures/shell"

/**
 * Team (ADR 0017), on synthetic API data: one team's season on one strip, from that team's side.
 * The figures exercise the drawing and the rules (the board's mark, "—" for no games, counts on
 * every record, no won or lost mark on a single game), not any real season.
 */

const team = (abbreviation: string, city: string, name: string, id = 1) => ({ id, abbreviation, city, name })
const BOS = team("BOS", "Boston", "Celtics", 2)
const NYK = team("NYK", "New York", "Knicks", 3)
const MIA = team("MIA", "Miami", "Heat", 4)
const home = (differential: number): RestAdvantage => ({ differential, advantageTeam: "home" })
const away = (differential: number): RestAdvantage => ({ differential, advantageTeam: "away" })

let id = 100
function g(date: string, over: Partial<TeamScheduleGame> = {}): TeamScheduleGame {
  const final = date < "2026-12-09"
  return {
    id: id++, date, tipOffEt: "7:00 PM ET", tipOffUtc: `${date}T00:00:00Z`, status: final ? "final" : "scheduled",
    isHome: true, neutralCity: null, opponent: BOS, teamScore: final ? 110 : null, opponentScore: final ? 100 : null,
    restAdvantage: home(1), projectedFatigue: false, ...over,
  }
}

/** Denver, with today (Dec 9) an off day: played, a Cup-pending pair, then projected games. */
function season(): TeamScheduleGame[] {
  id = 100
  return [
    g("2026-11-01", { restAdvantage: home(4) }), // called at home: teal
    g("2026-11-03", { isHome: false, opponent: NYK, restAdvantage: home(6), teamScore: 120, opponentScore: 101 }), // facing a called home team: orange
    g("2026-11-04", { isHome: false, opponent: MIA, restAdvantage: away(6), teamScore: 95, opponentScore: 99 }), // a rested visitor: ink
    g("2026-11-08", { neutralCity: "Mexico City", restAdvantage: home(6) }), // neutral site: never marked
    g("2026-12-06", { cupSchedulePending: true, restAdvantage: home(6), status: "scheduled", teamScore: null, opponentScore: null }),
    g("2026-12-12", { restAdvantage: home(5.5), projectedFatigue: true }),
    g("2026-12-14", { isHome: false, opponent: NYK, restAdvantage: { differential: 0.2, advantageTeam: "neutral" }, projectedFatigue: true }),
  ]
}

const disparity = {
  season: "2026-27", provisional: true,
  teams: [
    { abbreviation: "BOS", netEdgeGames: 4, favorableGames: 20, unfavorableGames: 16 },
    { abbreviation: "DEN", netEdgeGames: 2, favorableGames: 18, unfavorableGames: 16 },
  ],
} as unknown as ScheduleDisparityResponse

async function mock(page: Page, games: () => TeamScheduleGame[] = season, status = 200) {
  await page.route("**/api/analysis", (route) => route.fulfill({ json: { data: releaseAnalysis, error: null } }))
  await page.route("**/api/schedule-disparity?*", (route) => route.fulfill({ json: { data: disparity, error: null } }))
  await page.route("**/api/games/team?*", (route) => status === 200
    ? route.fulfill({ json: { data: games(), error: null } })
    : route.fulfill({ status, json: { data: null, error: "Temporary failure" } }))
}

const h1 = (page: Page) => page.getByRole("heading", { level: 1 })
const strip = (page: Page) => page.getByRole("slider", { name: /season, game by game/ })
const marks = (page: Page) => strip(page).locator(".fc-sm")
const reading = (page: Page) => page.locator(".fc-pick p")
/** Move the season slider to game `index` (0-based) with the keyboard. */
async function pick(page: Page, index: number) {
  await strip(page).focus()
  await page.keyboard.press("Home")
  for (let i = 0; i < index; i++) await page.keyboard.press("ArrowRight")
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-09T17:00:00Z"))
})

test("the season answers with the next game and draws every game from the team's side", async ({ page }) => {
  await mock(page)
  await page.goto("/teams?team=DEN&season=2026-27")
  await expect(h1(page)).toHaveText("Denver hosts Boston on Sat, Dec 12. Denver is much more rested.")
  await expect(page.locator("h1 .fc-called")).toHaveText("Denver")
  await expect(marks(page)).toHaveCount(7)
  // Only the rested team at home with a gap of 3+ carries the teal mark (restEdgeSize).
  const called = strip(page).locator('[data-fc-mark="called"]')
  await expect(called).toHaveCount(2)
  await expect(called.first()).toHaveAttribute("data-fc-gap", "medium")
  await expect(marks(page).nth(1)).toHaveAttribute("data-role", "tired")
  await expect(marks(page).nth(2)).not.toHaveAttribute("data-role")
  // D-197: "at" on the road, "vs" at home, a neutral site starred and named in the reading.
  await pick(page, 1)
  await expect(page.locator(".fc-window button[aria-pressed=true] .fc-wopp")).toHaveText("at NYK")
  await pick(page, 3)
  await expect(page.locator(".fc-window button[aria-pressed=true] .fc-wopp")).toHaveText("vs BOS*")
  await expect(reading(page)).toContainText("against Boston in Mexico City")
  await expect(strip(page)).toHaveAttribute("aria-valuetext", /against Boston in Mexico City/)
  await expect(marks(page).nth(3)).not.toHaveAttribute("data-role")
  await expect(page.getByText("Less rest than the opponent in", { exact: false }).or(page.getByText("More rest than the opponent in", { exact: false })).first()).toBeVisible()
  await pick(page, 5)
  const cupDay = page.locator(".fc-window li").filter({ hasText: "Dec 11" })
  await expect(cupDay).toContainText("No regular-season game")
  await expect(page.getByText("The Cup final is excluded.", { exact: false })).toBeVisible()
  await expect(page.getByText("Projected from the schedule").first()).toBeVisible()
})

test("no single game is marked won or lost; a final reads as a neutral score", async ({ page }) => {
  await mock(page)
  await page.goto("/teams?team=DEN&season=2026-27")
  await expect(marks(page)).toHaveCount(7)
  await pick(page, 2)
  await expect(reading(page)).toContainText(/Wed, Nov.4, at Miami\..*Final: Denver 95, Miami 99\./)
  for (let i = 0; i < 7; i++) {
    await pick(page, i)
    expect(await reading(page).textContent()).not.toMatch(/\b(Won|Lost|win|loss)\b/)
  }
  // A tap on the row picks the game nearest the pointer.
  await pick(page, 0)
  const third = (await marks(page).nth(2).boundingBox())!
  await page.mouse.click(third.x + third.width / 2, third.y + third.height / 2)
  await expect(strip(page)).toHaveAttribute("aria-valuenow", "3")
  await expect(page.locator(".fc-pick p")).toContainText("Final: Denver 95, Miami 99.")
  await expect(page.locator(".fc-pick p")).not.toContainText(/Won|Lost/)
})

test("a Cup-pending game shows no gap and no stale rest pair", async ({ page }) => {
  await mock(page)
  await page.goto("/teams?team=DEN&season=2026-27")
  const cup = marks(page).nth(4)
  await expect(cup).toHaveAttribute("data-sign", "none")
  await pick(page, 4)
  await expect(reading(page)).toContainText("Rest gap coming once the Cup schedule is set")
  await expect(page.getByText("NBA Cup window.")).toBeVisible()
})

test("arrow keys move along the season and each game opens on Game", async ({ page }) => {
  await mock(page)
  await page.goto("/teams?team=DEN&season=2026-27")
  await expect(strip(page)).toHaveAttribute("aria-valuenow", "6")
  await expect(marks(page).nth(5)).toHaveAttribute("data-sel", "")
  await expect(reading(page)).toContainText("Next game. Sat, Dec 12, home to Boston. Denver is much more rested.")
  await strip(page).focus()
  await page.keyboard.press("ArrowRight")
  await expect(strip(page)).toHaveAttribute("aria-valuenow", "7")
  await expect(reading(page)).toContainText("Mon, Dec 14, at New York. About even.")
  await page.getByRole("button", { name: "Earlier game" }).click()
  await expect(strip(page)).toHaveAttribute("aria-valuenow", "6")
  await page.keyboard.press("Home")
  await strip(page).focus()
  await page.keyboard.press("Home")
  await expect(marks(page).nth(0)).toHaveAttribute("data-sel", "")
  await expect(page.getByRole("link", { name: "Open this game" })).toHaveAttribute("href", "/game?id=100&date=2026-11-01&team=DEN")
  await expect(page.getByRole("link", { name: "The next game in full" })).toHaveAttribute("href", "/game?id=105&date=2026-12-12&team=DEN")
})

test("records by rest are read against home court with their counts, and \"—\" for none", async ({ page }) => {
  await mock(page)
  await page.goto("/teams?team=DEN&season=2026-27")
  const table = page.getByRole("table", { name: /games played, by venue and rest/ })
  await expect(table.getByRole("columnheader", { name: /At home/ })).toContainText("Any home team wins 60 of 100 (5,000 games)")
  await expect(table.getByRole("columnheader", { name: /On the road/ })).toContainText("Any visitor wins 40 of 100 (5,000 games)")
  const rested = table.getByRole("row", { name: /^More rested/ })
  await expect(rested.getByRole("cell").first()).toHaveText("1 of 1 won")
  await expect(rested.locator("[data-fc-rate]").first()).toHaveAttribute("data-fc-n", "1")
  // Miami was the rested visitor's opponent: Denver rested on the road, and lost.
  await expect(rested.getByRole("cell").nth(1)).toHaveText("0 of 1 won")
  await expect(table.getByRole("row", { name: /^More tired/ }).getByRole("cell").nth(1)).toHaveText("1 of 1 won")
  await expect(table.getByRole("row", { name: /^About even/ }).locator("[data-fc-missing]")).toHaveCount(2)
  await expect(table).not.toContainText(/\b0 of 0\b/)
  await expect(page.getByText("1 neutral-site game is left out")).toBeVisible()
  await expect(page.getByText("Denver’s schedule ranks 2nd friendliest of 2: 18 games as the more rested team and 16 as the more tired one.")).toBeVisible()
})

test("/games/team redirects to /teams with its team and season", async ({ page }) => {
  await mock(page)
  await page.goto("/games/team?team=DEN&season=2026-27")
  await expect(page).toHaveURL(/\/teams\?team=DEN&season=2026-27$/)
  await expect(h1(page)).toContainText("Denver hosts Boston")
})

test("the pickers keep the address in sync", async ({ page }) => {
  await mock(page)
  await page.goto("/teams?team=DEN&season=2026-27")
  await expect(marks(page)).toHaveCount(7)
  await page.getByLabel("Team", { exact: true }).selectOption("NYK")
  await expect(page).toHaveURL(/team=NYK/)
  await page.getByLabel("Season", { exact: true }).selectOption("2024-25")
  await expect(page).toHaveURL(/team=NYK.*season=2024-25|season=2024-25.*team=NYK/)
})

// UI audit 2026-12-15, finding 2: a change used to swap the page for a placeholder and rebuild it.
test("a newly picked team keeps the one on screen, marked busy, until its season arrives", async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>((ok) => { release = ok })
  await page.route("**/api/analysis", (route) => route.fulfill({ json: { data: releaseAnalysis, error: null } }))
  await page.route("**/api/schedule-disparity?*", (route) => route.fulfill({ json: { data: disparity, error: null } }))
  await page.route("**/api/games/team?*", async (route) => {
    if (route.request().url().includes("team=NYK")) await held
    await route.fulfill({ json: { data: season(), error: null } })
  })
  await page.goto("/teams?team=DEN&season=2026-27")
  await expect(marks(page)).toHaveCount(7)
  const screen = page.locator(".fc-team")
  const teamPicker = page.getByLabel("Team", { exact: true })
  const before = { top: (await teamPicker.boundingBox())!.y + await page.evaluate(() => window.scrollY), h1: await h1(page).innerText() }
  expect(before.h1).toContain("Denver")

  await teamPicker.selectOption("NYK")
  await expect(screen).toHaveAttribute("aria-busy", "true")
  await expect(page.getByRole("status").filter({ hasText: /Loading New York.s 2026-27 season/ })).toBeAttached()
  await page.waitForTimeout(600)
  await expect(h1(page)).toHaveText(before.h1)
  await expect(marks(page)).toHaveCount(7)
  await expect(teamPicker).toHaveValue("NYK")
  expect((await teamPicker.boundingBox())!.y + await page.evaluate(() => window.scrollY)).toBe(before.top)

  release()
  await expect(h1(page)).toContainText("New York")
  await expect(screen).not.toHaveAttribute("aria-busy", "true")
  expect((await teamPicker.boundingBox())!.y + await page.evaluate(() => window.scrollY)).toBe(before.top)
})

test("a newly picked team that fails to load says so, without the old team's games", async ({ page }) => {
  await page.route("**/api/analysis", (route) => route.fulfill({ json: { data: releaseAnalysis, error: null } }))
  await page.route("**/api/schedule-disparity?*", (route) => route.fulfill({ json: { data: disparity, error: null } }))
  await page.route("**/api/games/team?*", (route) => route.request().url().includes("team=NYK")
    ? route.fulfill({ status: 503, json: { data: null, error: "Temporary failure" } })
    : route.fulfill({ json: { data: season(), error: null } }))
  await page.goto("/teams?team=DEN&season=2026-27")
  await expect(marks(page)).toHaveCount(7)
  await page.getByLabel("Team", { exact: true }).selectOption("NYK")
  await expect(h1(page)).toHaveText(/^We couldn.t load New York.s season\.$/)
  await expect(page.getByRole("alert").filter({ hasText: "The season did not load" })).toBeVisible()
  await expect(marks(page)).toHaveCount(0)
})

test("a past season reads as complete", async ({ page }) => {
  await mock(page, () => [g("2025-01-02"), g("2025-04-10", { isHome: false, opponent: NYK })])
  await page.goto("/teams?team=DEN&season=2024-25")
  await expect(h1(page)).toHaveText("Denver’s 2024-25 season is complete.")
  await expect(page.getByText("82 games played", { exact: false }).or(page.getByText("games played, about even", { exact: false })).first()).toBeVisible()
})

test("no team asks for one, and an unknown team says so", async ({ page }) => {
  await mock(page)
  await page.goto("/teams")
  await expect(h1(page)).toHaveText("Pick a team to see its season.")
  await expect(page.locator(".fc-teams a")).toHaveCount(30)
  await page.goto("/teams?team=XYZ")
  await expect(h1(page)).toHaveText("We don't know that team.")
  await page.getByRole("link", { name: /^DEN\b.*Denver Nuggets$/ }).click()
  await expect(page).toHaveURL(/team=DEN/)
})

test("a failed load says why and retry recovers; a failed refresh keeps the season", async ({ page }) => {
  let failing = true
  await page.route("**/api/analysis", (route) => route.fulfill({ json: { data: releaseAnalysis, error: null } }))
  await page.route("**/api/schedule-disparity?*", (route) => route.fulfill({ json: { data: disparity, error: null } }))
  await page.route("**/api/games/team?*", (route) => failing
    ? route.fulfill({ status: 503, json: { data: null, error: "Temporary failure" } })
    : route.fulfill({ json: { data: season(), error: null } }))
  await page.goto("/teams?team=DEN&season=2026-27")
  await expect(page.getByRole("alert").filter({ hasText: "The season did not load" })).toContainText("Temporary failure")
  failing = false
  await page.getByRole("button", { name: "Try again" }).click()
  await expect(marks(page)).toHaveCount(7)
  await page.waitForTimeout(2_100)
  failing = true
  await page.evaluate(() => { window.dispatchEvent(new Event("offline")); window.dispatchEvent(new Event("online")) })
  await expect(page.getByText("Could not refresh this season. Showing the last one fetched.")).toBeVisible()
  await expect(marks(page)).toHaveCount(7)
})

test("arriving from a week strip grows the season out of it", async ({ page }) => {
  await mock(page)
  await page.addInitScript(() => sessionStorage.setItem("fc-zoom", "DEN"))
  await page.goto("/teams?team=DEN&season=2026-27")
  await expect(strip(page)).toHaveClass(/fc-zoom-in/)
  expect(await page.evaluate(() => sessionStorage.getItem("fc-zoom"))).toBeNull()
})

for (const width of [320, 390]) {
  test(`fits ${width}px without sideways scroll, the season one target of 44px or more`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await mock(page)
    await page.goto("/teams?team=DEN&season=2026-27")
    await expect(marks(page)).toHaveCount(7)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const box = (await strip(page).boundingBox())!
    expect(Math.round(Math.min(box.width, box.height))).toBeGreaterThanOrEqual(44)
    for (const name of ["Earlier game", "Later game"]) {
      const button = (await page.getByRole("button", { name }).boundingBox())!
      expect(Math.round(Math.min(button.width, button.height))).toBeGreaterThanOrEqual(44)
    }
  })
}

// The route specs walk bare /teams (the picker); these check a season as it is drawn.
for (const theme of ["light", "dark"] as Theme[]) {
  for (const width of [390, 1440]) {
    test(`a season passes axe${width < 600 ? " with 44px targets" : ""}, ${theme}, ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await mock(page)
      await open(page, "/teams?team=DEN&season=2026-27", theme)
      await expect(marks(page)).toHaveCount(7)
      await page.locator("details.fc-picker > summary").click()
      const found = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).analyze()).violations
        .map((v) => ({ id: v.id, nodes: v.nodes.length, first: v.nodes[0]?.target?.join(" ") }))
      expect(found, JSON.stringify(found, null, 2)).toEqual([])
      // The 44px rule is a phone rule, as in accessibility.spec.ts.
      if (width < 600) expect(await smallTargets(page)).toEqual([])
    })
  }
}
