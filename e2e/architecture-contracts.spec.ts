import { expect, test, type Page } from "@playwright/test";
import type { ScheduleDisparityResponse, ScheduleDisparityTeam } from "../src/types";

const team = (teamId: number, abbreviation: string, netEdgeGames: number | null, netRestEdge = 0): ScheduleDisparityTeam => ({
  teamId, abbreviation, name: `${abbreviation} team`, netEdgeGames, netRestEdge,
  favorableGames: netEdgeGames === null ? null : Math.max(netEdgeGames, 0),
  unfavorableGames: netEdgeGames === null ? null : Math.max(-netEdgeGames, 0),
  scheduleValueWins: 0.1, // A priced opener does not grant a place in the fatigue ranking.
  bigFavorableGames: null, bigUnfavorableGames: null, backToBackEdge: 0, threeInFourEdge: 0, strip: "", stripNext: -1,
});
const mixed = [team(1, "ATL", null, 8), team(2, "BOS", 2), team(3, "CHI", 0), team(4, "DEN", -3)];

async function openSchedule(page: Page, teams = mixed) {
  await page.route("**/api/schedule-disparity?*", (route) => {
    const data: ScheduleDisparityResponse = {
      season: new URL(route.request().url()).searchParams.get("season")!,
      provisional: true, missingFixtureGames: null, latestFinalDate: "2025-10-24", scheduledGames: 10, teams,
      league: { delta: 5, gamesWithAnyEdge: 5, gamesWithThreePlusEdge: 2, countedGames: 8, measuredGames: 4, projectedGames: 0 },
    };
    return route.fulfill({ json: { data, error: null } });
  });
  await page.goto("/league?season=2025-26");
  await expect(page.locator("ol.fc-terrain > li").first()).toBeVisible({ timeout: 60_000 });
}

/** League's ranking (PR 7): rank, team and net per row, read from the visible parts. */
const ranking = (page: Page) => page.locator("ol.fc-terrain > li").evaluateAll((items) => items.map((li) =>
  [li.querySelector(".fc-rk")?.textContent ?? "", li.querySelector(".fc-ab")?.textContent ?? "", li.querySelector(".fc-netv")?.textContent?.trim() ?? ""].join(" ")));

test("mixed-season ranking leaves a missing measurement unranked, with a dash", async ({ page }) => {
  await openSchedule(page);
  expect(await ranking(page)).toEqual(["1 BOS +2", "2 CHI 0", "3 DEN −3", " ATL — Not measured"]);
  await expect(page.locator("ol.fc-terrain > li").last().locator("[data-fc-missing]")).toBeVisible();
  await expect(page.getByText('"—" means not measured yet (1 team).')).toBeVisible();
});

test("an entirely unmeasured season ranks by net rest days and says so", async ({ page }) => {
  await openSchedule(page, [team(1, "ATL", null, -2), team(2, "BOS", null, 4)]);
  expect(await ranking(page)).toEqual(["1 BOS +4", "2 ATL −2"]);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("The friendliest calendar");
  await expect(page.getByText(/net is the calendar's rest days/)).toBeVisible();
  await expect(page.getByText(/means not measured yet/)).toHaveCount(0);
});

test("ties share a rank, and the headline names every tied team", async ({ page }) => {
  await openSchedule(page, [team(1, "ATL", 2), team(2, "BOS", 2), team(3, "CHI", -1)]);
  expect(await ranking(page)).toEqual(["1 ATL +2", "1 BOS +2", "3 CHI −1"]);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("(tied)");
});

// Observe the real browser transition; the controller's focused tests own timing edge cases.
async function observeTransitions(page: Page) {
  await page.addInitScript(() => {
    const state = { started: 0, settled: 0 };
    Object.assign(window, { observedTransitions: state });
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      state.started++;
      const transition = start(update);
      void transition.updateCallbackDone.then(() => { state.settled++; });
      return transition;
    };
  });
}
const transitions = (page: Page) => page.evaluate(() =>
  (window as typeof window & { observedTransitions: { started: number; settled: number } }).observedTransitions
);

test("current tab and Find's same-page result skip motion; a different pathname cross-fades", async ({ page }) => {
  await observeTransitions(page);
  await openSchedule(page);
  const current = page.getByRole("navigation", { name: "Main", exact: true }).getByRole("link", { name: "League", exact: true });
  await current.click();
  await expect(current).toHaveAttribute("aria-current", "page");
  expect((await transitions(page)).started).toBe(0);
  await page.getByRole("button", { name: "Find a team, player or page" }).click();
  const find = page.getByRole("dialog", { name: "Find a team, player or page" });
  await find.getByRole("combobox").fill("league");
  await find.getByRole("option").filter({ hasText: "League" }).first().click();
  await expect(find).toBeHidden();
  expect((await transitions(page)).started).toBe(0);
  await page.getByRole("navigation", { name: "More pages" }).getByRole("link", { name: "How it's measured" }).click();
  await expect(page).toHaveURL(/\/behind-the-data$/);
  await expect.poll(() => transitions(page)).toEqual({ started: 1, settled: 1 });
});

test("reduced motion keeps normal navigation for a different pathname", async ({ page }) => {
  await observeTransitions(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openSchedule(page);
  await page.getByRole("navigation", { name: "More pages" }).getByRole("link", { name: "How it's measured" }).click();
  await expect(page).toHaveURL(/\/behind-the-data$/);
  expect((await transitions(page)).started).toBe(0);
});
