import { expect, test } from "@playwright/test";
import { releaseGame } from "../fixtures/release-data";

import { CUP_FATIGUE_PENDING_NOTE as NOTE } from "../../src/lib/cup-schedule-copy";

// Held from games-by-team.spec.ts when Team replaced the By team view (PR 6). The Explore game
// modal it checks goes with Studies (PR 9).
for (const width of [390, 1440]) {
  test(`game detail modal distinguishes Cup-pending estimates at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const game = releaseGame("2026-12-12");
    game.overtimePeriods = 2;
    game.cupSchedulePending = { home: true, away: false };
    game.homeFatigue = null;
    game.restAdvantage = null;
    await page.route("**/api/analysis**", route => route.fulfill({ json: { data: {
      latestEvidenceDate: "2026-12-12", totalGames: 1000, overallWins: 620, overallWinRate: 62,
      thresholds: [], gapRanges: [], eras: [], seasonWinRates: [],
      homeAwayBreakdown: { homeTeamMoreRested: { games: 1000, restedTeamWins: 620, winPct: 62 }, awayTeamMoreRested: { games: 500, restedTeamWins: 200, winPct: 40 } },
      venueBaseline: { games: 2000, homeWins: 1200, homeWinPct: 60, roadWinPct: 40 },
    }, error: null } }));
    await page.route("**/api/games/search?*", route => route.fulfill({ json: { data: {
      games: [{ gameId: game.id, date: game.date, season: game.season, homeTeamAbbreviation: "BOS", awayTeamAbbreviation: "BKN", homeScore: 110, awayScore: 100, homeFatigueScore: null, awayFatigueScore: 4, restAdvantageDifferential: null, advantageTeam: null, restedTeamWon: null }],
      total: 1, page: 1, limit: 20,
    }, error: null } }));
    await page.route(`**/api/game/${game.id}`, route => route.fulfill({ json: { data: { game, homeRecentWeek: [], awayRecentWeek: [] }, error: null } }));
    await page.goto("/analysis");
    await page.getByRole("button", { name: /^Open details:/ }).first().click();
    const dialog = page.getByRole("dialog", { name: "Game details" });
    await expect(dialog.getByText("FINAL/2OT", { exact: true })).toBeVisible();
    await expect(dialog.getByText(NOTE, { exact: true })).toHaveCount(1);
    await expect(dialog.getByText("HOME · BOS · TBD", { exact: true })).toBeVisible();
    await expect(dialog.getByText("NO DATA", { exact: true })).toHaveCount(0);
    await expect(dialog.getByText("NO FATIGUE DATA", { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
