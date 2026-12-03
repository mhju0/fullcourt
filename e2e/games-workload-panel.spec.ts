import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { releaseGame } from "./fixtures/release-data";
import type { WorkloadGame } from "../src/lib/game-workload";

// Synthetic game and workload payload; both API reads are intercepted, so no database or publication is needed.
const DATE = "2026-12-03";
const EXTERNAL_ID = "0022600100";
const DATES = ["2026-11-14", "2026-11-16", "2026-11-18", "2026-11-20", "2026-11-22", "2026-11-24", "2026-11-26", "2026-11-28", "2026-11-30", "2026-12-02"];
const m = (s: number) => ["m", s];
const player = (id: string, name: string, cells: unknown[]) => ({ id, name, cells });
const side = (team: string, players: unknown[], over = {}) => ({
  team, dates: DATES, cutoff: DATE, daysOff: 0, fourInSix: false, playersAppeared: 13, players, ...over,
});
const WORKLOAD: WorkloadGame = {
  date: DATE,
  away: side("BKN", [
    player("espn:1", "Alpha Guard", [["d", null], ["n", null], m(1860), m(1860), m(1866), m(1951), m(2100), m(2150), m(2200), m(2243)]),
    player("espn:2", "Beta Wing", [m(1800), ["?", null], ["z", 0], m(900), ["d", null], m(1200), m(1300), ["d", null], m(1100), m(1000)]),
  ], { fourInSix: true }),
  home: null,
} as unknown as WorkloadGame;

async function open(page: Page, status = "scheduled") {
  await page.clock.setFixedTime(new Date("2026-12-03T17:00:00Z"));
  const game = releaseGame(DATE);
  Object.assign(game, {
    externalId: EXTERNAL_ID, status, homeScore: null, awayScore: null,
    tipOffUtc: "2026-12-04T00:30:00.000Z", tipOffEt: "7:30 PM ET", projectedFatigue: false,
  });
  let reads = 0;
  await page.route("**/api/games/dates?*", (r) => r.fulfill({ json: { data: [{ date: DATE, gameCount: 1 }], error: null } }));
  await page.route("**/api/games/upcoming?*", (r) => r.fulfill({ json: { data: [], error: null } }));
  await page.route(`**/api/games/${DATE}`, (r) => r.fulfill({ json: { data: [game], error: null } }));
  await page.route("**/api/game-workload?*", (r) => {
    reads += 1;
    return r.fulfill({ json: { data: { game: WORKLOAD, generatedAt: "2026-12-03T12:00:00+00:00" }, error: null } });
  });
  await page.goto(`/games?season=2026-27&date=${DATE}`);
  return { game, reads: () => reads };
}

test.describe("Games: Who's been playing", () => {
  test("nothing is fetched until the explanation opens, then the panel shows both sides", async ({ page }) => {
    const { game, reads } = await open(page);
    const row = page.getByRole("button", { name: /^Expand .* game details$/ });
    await expect(row).toBeVisible({ timeout: 60_000 });
    expect(reads()).toBe(0);
    await row.click();
    const panel = page.getByTestId("workload-panel");
    await expect(panel).toBeVisible();
    expect(reads()).toBe(1);
    await expect(panel.getByRole("heading", { name: "Who’s been playing" })).toBeVisible();
    await expect(panel).toContainText("do not measure fatigue");
    const teams = panel.getByTestId("workload-team");
    await expect(teams).toHaveCount(2);
    await expect(teams.nth(0)).toContainText("AWAY · BKN");
    await expect(teams.nth(0)).toContainText("0 full days off before this game.");
    await expect(teams.nth(0)).toContainText("Fourth game in six nights.");
    await expect(teams.nth(0)).toContainText("Showing 2 of 13 players");
    await expect(teams.nth(1)).toContainText("HOME · BOS");
    await expect(teams.nth(1)).toContainText("Shown once this team’s ten latest games are in");
    expect(game.id).toBeGreaterThan(0);
  });

  test("a player row reads appearances, minutes per appearance and the change, and opens to details", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: /^Expand .* game details$/ }).click();
    const alpha = page.getByTestId("workload-player").first();
    await expect(alpha).toContainText("Alpha Guard");
    await expect(alpha).toContainText("3/5 → 5/5");
    await expect(alpha.getByTestId("workload-minutes")).toHaveText(/31\.0 → 35\.5 min\s*\+4\.4/);
    await expect(alpha.getByTestId("workload-strip")).toHaveAccessibleName(/oldest first: Nov 14 did not play; Nov 16 not on the box score; Nov 18 31:00/);
    await expect(alpha.getByTestId("workload-cause")).toBeHidden();
    await alpha.locator("summary").click();
    await expect(alpha.getByTestId("workload-cause")).toHaveText("2 more appearances and longer appearances (+4.4 min each).");
    await expect(alpha).toContainText("Last seven days (Nov 26 to Dec 2): 144:53.");
    await expect(alpha).toContainText("Last appearance Dec 2, 0 full days off before this game.");
    const beta = page.getByTestId("workload-player").nth(1);
    await beta.locator("summary").click();
    await expect(beta).toContainText("0:00 (played)");
    await expect(beta).toContainText("minutes missing");
  });

  test("a game that has been played shows no panel and makes no read", async ({ page }) => {
    const { reads } = await open(page, "final");
    await page.getByRole("button", { name: /^Expand .* game details$/ }).click();
    await expect(page.getByText("Fatigue", { exact: false }).first()).toBeVisible();
    expect(reads()).toBe(0);
    await expect(page.getByTestId("workload-panel")).toHaveCount(0);
  });

  for (const width of [390, 1280]) {
    test(`fits ${width}px without sideways scroll and passes axe`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page);
      await page.getByRole("button", { name: /^Expand .* game details$/ }).click();
      await page.getByTestId("workload-player").first().locator("summary").click();
      await expect(page.getByTestId("workload-panel")).toBeVisible();
      await page.screenshot({ path: `.local/workload-panel-${width}.png`, fullPage: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
});
