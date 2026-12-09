import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import data from "../src/data/officiating.json";
import { open } from "./fixtures/shell";

const season = data.seasons.find((s) => s.season === "2025-26")!;
const report = season.games.find((g) => g.missed + g.wrong > 0)!;
const clean = season.games.find((g) => g.missed + g.wrong === 0)!;
const gameHref = (game: string) => `/officiating?season=${season.season}&game=${game}`;

test("season and team links reopen the published view, including after browser history", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/officiating");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/league|no close-game reviews/i);
  await expect(page.getByText(/Last successful refresh.* ET/)).toBeVisible();
  await expect(page.getByText(/Latest daily update check.* ET/)).toBeVisible();
  await expect(page.getByRole("region", { name: /errors by team/ })).toBeVisible();
  await page.getByRole("combobox", { name: "Season", exact: true }).selectOption("2024-25");
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(page).toHaveURL(/season=2024-25/, { timeout: 25_000 });
  await expect(page.getByRole("heading", { name: "By team and by game, 2024-25" })).toBeVisible();
  await page.getByRole("combobox", { name: "Team", exact: true }).selectOption("NYK");
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Games, NYK" })).toBeVisible();
  const teamGames = page.locator(".fc-review-games li");
  expect(await teamGames.count()).toBeGreaterThan(0);
  for (const row of await teamGames.all()) await expect(row).toContainText(/NYK at|at NYK/);
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Team", exact: true })).toHaveValue("NYK");
  await page.goBack();
  await expect(page).toHaveURL(/\?season=2024-25#games$/);
  await expect(page.getByRole("combobox", { name: "Team", exact: true })).toHaveValue("");
  await page.goForward();
  await expect(page.getByRole("heading", { name: "Games, NYK" })).toBeVisible();
});

test("keeps the league figures when a team is absent and pages the list by fifty", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/officiating?season=2025-26&team=UNKNOWN");
  await expect(page.getByText("No reviewed games match these filters.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("2025-26");
  await page.getByRole("link", { name: "Show all teams" }).click();
  const rows = page.locator(".fc-review-games li");
  await expect(rows).toHaveCount(50);
  await page.getByRole("link", { name: "Show 50 more" }).click();
  await expect(page).toHaveURL(/n=100/, { timeout: 25_000 });
  await expect(rows).toHaveCount(100);
});

test("a report preserves its address, grades, source reasoning and error filter", async ({ page }) => {
  await page.goto(gameHref(report.id));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(`${report.awayName} at ${report.homeName}`);
  await expect(page.getByRole("heading", { name: "Crew" })).toBeVisible();
  await expect(page.locator("blockquote").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Source: NBA/ })).toHaveAttribute("href", report.source);
  const rows = page.locator(".fc-review-plays li");
  await page.getByRole("link", { name: /Errors only/ }).click();
  await expect(rows).toHaveCount(report.missed + report.wrong);
  await page.reload();
  await expect(rows).toHaveCount(report.missed + report.wrong);
  await page.getByRole("link", { name: /All \d+ plays/ }).click();
  await expect.poll(() => rows.count()).toBeGreaterThan(report.missed + report.wrong);
  await expect(page.getByRole("link", { name: /Watch the play/ }).first()).toHaveAttribute("href", /^https:\/\//);
});

test("a clean review opens all assessments and an unavailable report offers recovery", async ({ page }) => {
  await page.goto(gameHref(clean.id));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("no missed calls or wrong whistles");
  await expect(page.locator("blockquote").first()).toBeVisible();
  await page.route(/\/(?:data\/officiating\/|api\/officiating\/report\?)/, (route) => route.fulfill({ status: 503, body: "Unavailable" }));
  await page.goto(gameHref(report.id));
  await expect(page.getByRole("main").getByRole("alert")).toContainText("This report could not be loaded.");
  await expect(page.getByRole("link", { name: /Source: NBA/ })).toHaveAttribute("href", report.source);
  await page.unroute(/\/(?:data\/officiating\/|api\/officiating\/report\?)/);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("blockquote").first()).toBeVisible();
  await page.goto(gameHref("0022599999"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We have no review for that game.");
  await expect(page.getByRole("link", { name: "Back to reviewed games" })).toBeVisible();
});

for (const [historical, theme, width] of [[data.seasons[0], "dark", 390], [data.seasons[2], "light", 390], [data.seasons[4], "dark", 1280]] as const) {
  test(`the ${historical.season} report has evidence and reflows at ${width}px in ${theme}`, async ({ page }) => {
    const game = historical.games.find((g) => g.missed + g.wrong > 0)!;
    await page.setViewportSize({ width, height: 844 });
    await open(page, `/officiating?game=${game.id}`, theme);
    await expect(page.locator("blockquote").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Source: NBA/ })).toHaveAttribute("href", game.source);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
    if (historical.season === "2014-15") await expect(page.getByText("No video is linked for this play.").first()).toBeVisible();
  });
}

test("the study publishes team totals and game crews without per-official figures", async ({ page }) => {
  await page.goto("/referees");
  await expect(page).toHaveURL(/\/officiating$/);
  await page.goto("/officiating?season=2025-26");
  const region = page.getByRole("region", { name: /errors by team/ });
  await expect(region.getByRole("row")).toHaveCount(31);
  const gameCounts = await region.locator("tbody tr td:first-of-type").allTextContents();
  expect(gameCounts.reduce((sum, count) => sum + Number(count), 0)).toBe(season.games.length * 2);
  const details = page.getByText("The numbers behind the strip", { exact: true });
  await details.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: /errors by season/ })).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(2);
  await page.goto(gameHref(report.id));
  const crew = page.getByRole("region", { name: "Crew" });
  await expect(crew).toContainText("Errors are counted for the game as a whole.");
  await expect(crew.getByRole("table")).toHaveCount(0);
});

test("a shared link can still open a rare call category after reload", async ({ page }) => {
  const category = "Turnover: Palming";
  const published = data.seasons.find((candidate) => candidate.games.some((game) => ((game.categories as Record<string, number>)[category] ?? 0) > 0))!;
  const count = published.games.filter((game) => ((game.categories as Record<string, number>)[category] ?? 0) > 0).length;
  const query = new URLSearchParams({ season: published.season, type: category });
  await page.goto(`/officiating?${query}#games`);
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(page.locator("#games").getByRole("status")).toContainText(
      `${count} ${count === 1 ? "game" : "games"} with an error classified as ${category}`,
    );
    await expect(page.locator(".fc-review-games li")).toHaveCount(Math.min(count, 50));
    expect(new URL(page.url()).searchParams.get("type")).toBe(category);
  }
});
