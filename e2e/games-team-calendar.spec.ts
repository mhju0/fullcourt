import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import type { TeamScheduleGame } from "../src/types";

// Synthetic schedules exercise the calendar; the page's own API read is intercepted, so this needs
// no database. Time is pinned: today is Thursday, December 3, 2026 (Eastern).
const TODAY_UTC = new Date("2026-12-03T17:00:00Z");

const TEAMS = {
  HOU: { id: 10, name: "Rockets", abbreviation: "HOU", city: "Houston" },
  NYK: { id: 20, name: "Knicks", abbreviation: "NYK", city: "New York" },
  BOS: { id: 30, name: "Celtics", abbreviation: "BOS", city: "Boston" },
  LAL: { id: 40, name: "Lakers", abbreviation: "LAL", city: "Los Angeles" },
} as const;

let id = 5000;
function game(date: string, opponent: keyof typeof TEAMS, over: Partial<TeamScheduleGame> = {}): TeamScheduleGame {
  return {
    id: id++, date, tipOffEt: "7:30 PM ET", tipOffUtc: `${date}T00:30:00Z`, status: "scheduled", isHome: true,
    neutralCity: null, opponent: TEAMS[opponent], teamScore: null, opponentScore: null,
    restAdvantage: null, projectedFatigue: true, ...over,
  };
}

const HOU = [
  game("2026-12-02", "LAL", { status: "final", teamScore: 100, opponentScore: 90 }),
  game("2026-12-03", "NYK"),
  game("2026-12-05", "BOS", { isHome: false }),
  game("2026-12-06", "NYK", { cupSchedulePending: true }),
  game("2026-12-12", "LAL", { neutralCity: "Las Vegas" }),
  game("2026-12-20", "BOS"),
];
const NYK = [
  game("2026-12-03", "HOU", { isHome: false }),
  game("2026-12-04", "BOS"),
  game("2026-12-06", "LAL", { isHome: false }),
];

async function open(page: Page, query = "") {
  await page.clock.setFixedTime(TODAY_UTC);
  let reads = 0;
  await page.route("**/api/games/team?*", (route) => {
    reads += 1;
    const team = new URL(route.request().url()).searchParams.get("team");
    return route.fulfill({ json: { data: team === "NYK" ? NYK : HOU, error: null } });
  });
  await page.goto(`/games/team?season=2026-27&team=HOU${query}`);
  await expect(page.getByTestId("team-calendar")).toBeVisible({ timeout: 60_000 });
  return () => reads;
}

test.describe("Games by team: two-week calendar", () => {
  test("shows 14 dates from today with opponent, away mark and dashes, and no extra read", async ({ page }) => {
    const reads = await open(page);
    const cells = page.getByTestId("team-calendar-cell");
    await expect(cells).toHaveCount(14);
    await expect(cells.first()).toHaveAttribute("data-date", "2026-12-03");
    await expect(cells.last()).toHaveAttribute("data-date", "2026-12-16");
    await expect(cells.nth(0)).toHaveText(/NYK/);
    await expect(cells.nth(1)).toContainText("—");
    await expect(cells.nth(2)).toContainText("@ BOS");
    await expect(cells.nth(0)).toHaveAttribute("aria-pressed", "true");
    // The calendar reads the season list the table already loaded: one request, not two.
    expect(reads()).toBe(1);
  });

  test("selecting a date reads out the matchup, days off and back-to-back or four-in-six status", async ({ page }) => {
    await open(page);
    const readout = page.getByTestId("team-calendar-readout");
    await expect(readout).toHaveAttribute("aria-live", "polite");
    await expect(readout).toContainText("Home against New York Knicks");
    await expect(readout).toContainText("0 full days off before the game");
    await expect(readout).toContainText("Back-to-back");
    await page.locator('[data-date="2026-12-05"]').click();
    await expect(page.locator('[data-date="2026-12-05"]')).toHaveAttribute("aria-pressed", "true");
    await expect(readout).toContainText("Away at Boston Celtics");
    await expect(readout).toContainText("1 full day off before the game");
    await expect(readout).not.toContainText("Back-to-back");
    await page.locator('[data-date="2026-12-12"]').click();
    await expect(readout).toContainText("neutral site in Las Vegas");
  });

  test("a pending Cup fixture keeps its opponent and states no rest", async ({ page }) => {
    await open(page);
    await page.locator('[data-date="2026-12-06"]').click();
    const readout = page.getByTestId("team-calendar-readout");
    await expect(readout).toContainText("Days off to be determined");
    await expect(readout).toContainText("Rest and travel estimates pending schedule updates.");
    await expect(readout).not.toContainText("full day");
  });

  test("the comparison select lists only opponents in the window and stacks the second team's badge", async ({ page }) => {
    const reads = await open(page);
    const select = page.getByLabel("COMPARE WITH");
    const options = await select.locator("option").allInnerTexts();
    expect(options).toEqual(["No second team", "New York Knicks", "Boston Celtics", "Los Angeles Lakers"]);
    // Dec 20 is outside the window, so no extra opponent can appear from it.
    await select.selectOption("NYK");
    await expect(page).toHaveURL(/compare=NYK/);
    const cells = page.getByTestId("team-calendar-cell");
    await expect(cells.nth(0)).toContainText("@ HOU");
    await expect(cells.nth(1)).toContainText("BOS");
    await page.locator('[data-date="2026-12-03"]').click();
    const readout = page.getByTestId("team-calendar-readout");
    await expect(readout).toContainText("Houston Rockets");
    await expect(readout).toContainText("New York Knicks: Away at Houston Rockets");
    expect(reads()).toBe(2);
    await select.selectOption("");
    await expect(page).not.toHaveURL(/compare=/);
  });

  for (const width of [390, 1280]) {
    test(`fits ${width}px without sideways scroll and passes axe`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, "&compare=NYK");
      await expect(page.getByTestId("team-calendar-cell").first()).toContainText("@ HOU");
      await page.screenshot({ path: `.local/team-calendar-${width}.png`, fullPage: false });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const grid = page.getByRole("group", { name: /next 14 days/ });
      expect(await grid.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      const columns = await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
      expect(columns).toBe(7);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }

  test("a team with no games in the window says so", async ({ page }) => {
    await page.clock.setFixedTime(TODAY_UTC);
    await page.route("**/api/games/team?*", (route) =>
      route.fulfill({ json: { data: [game("2026-12-30", "BOS")], error: null } }));
    await page.goto("/games/team?season=2026-27&team=HOU");
    await expect(page.getByTestId("team-calendar-empty")).toContainText("no games in these 14 days");
  });
});
