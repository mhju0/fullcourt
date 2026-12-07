import { expect, test } from "@playwright/test";

test("schedule facts distinguish four nights, and altitude is tonight's venue only", async ({ request, page }) => {
  const response = await request.get("/api/games/2026-04-12");
  expect(response.ok()).toBeTruthy();
  const { data } = await response.json();
  const detroit = data.find((game: { awayTeam: { abbreviation: string } }) => game.awayTeam.abbreviation === "DET");
  expect(detroit.awayFatigue.is3In4).toBe(false);
  const prior = await Promise.all(["2026-04-09", "2026-04-10", "2026-04-11"].map(async date => {
    const result = await request.get(`/api/games/${date}`);
    expect(result.ok()).toBeTruthy();
    return (await result.json()).data;
  }));
  let denseTeams = 0;
  for (const game of data) {
    for (const side of ["home", "away"] as const) {
      const teamId = game[`${side}Team`].id;
      const count = 1 + prior.flat().filter(g => g.homeTeam.id === teamId || g.awayTeam.id === teamId).length;
      const dense = count >= 3;
      if (dense) denseTeams++;
      expect(game[`${side}Fatigue`].is3In4, `team ${teamId}: ${count} games in four nights`).toBe(dense);
    }
  }
  expect(denseTeams).toBeGreaterThan(0);
  const oklahoma = data.find((game: { homeTeam: { abbreviation: string } }) => game.homeTeam.abbreviation === "OKC");
  // The Thunder came home from altitude: no carryover charge, so no altitude flag.
  expect(oklahoma.homeFatigue.altitudePenalty).toBe(false);
  expect(oklahoma.homeFatigue.altitudeArenaLabel).toBeNull();
  await page.goto("/games?season=2025-26&date=2026-04-12");
  await expect(page.getByText(/after an altitude trip/)).toHaveCount(0);
  await expect(page.getByText(/Pistons playing a 3rd game in 4 nights/)).toHaveCount(0);
});

test("mobile games keep season, month and date visible", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/games?season=2025-26&date=2026-04-12");
  const first = page.getByRole("button", { name: /^Expand .* at .* on \d{4}-\d{2}-\d{2} game details$/ }).first();
  await expect(first).toBeInViewport({ ratio: 1 });
  const header = page.getByTestId("matchups-heading-controls");
  await expect(header.getByRole("button", { name: "Refresh view" })).toBeVisible();
  const headingRow = await header.boundingBox();
  const refresh = await header.getByRole("button", { name: "Refresh view" }).boundingBox();
  expect(refresh!.y + refresh!.height).toBeLessThanOrEqual(headingRow!.y + headingRow!.height);
  const row = await first.boundingBox();
  // No bottom bar since 2.0 (ADR 0017): the row has to fit the first screen itself.
  expect(row!.y + row!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await expect(page.getByLabel("SEASON", { exact: true })).toBeVisible();
  await expect(page.getByRole("group", { name: "Week" }).getByRole("button", { name: /April 12, 2026/ })).toHaveAttribute("aria-current", "date");
  // On a phone the months sit behind the Calendar button.
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await expect(page.getByRole("button", { name: "APR", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "MAR", exact: true }).click();
  await expect(page.getByRole("button", { name: "MAR", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("mobile shooting exposes a player before optional definitions", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/shooting?year=2025");
  const first = page.getByTestId("player-row").first();
  await expect(first).toBeInViewport({ ratio: 1 });
  const row = await first.boundingBox();
  // No bottom bar since 2.0 (ADR 0017): the row has to fit the first screen itself.
  expect(row!.y + row!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.getByRole("searchbox", { name: "Search player" }).fill("LeBron");
  await page.getByTestId("player-row").first().click();
  await expect(page.getByTestId("career-row")).toBeVisible();
  await page.getByText("Rest definitions and uncertainty", { exact: true }).click();
  await expect(page.getByText(/not a 95% significance threshold/)).toBeVisible();
});

test("homepage introduction stays concise and builder walkthrough is reachable", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Understand the schedule behind an NBA game. Compare rest and travel, then check what happened.", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Inspect this matchup" })).toHaveCount(0);
  await page.getByRole("navigation", { name: "More pages", exact: true }).getByRole("link", { name: "How it was built" }).click();
  await expect(page.getByRole("heading", { name: "Three implementation decisions" })).toBeVisible();
});

test("rare officiating categories stay accessible and shareable", async ({ page }) => {
  await page.goto("/officiating");
  await expect(page.getByRole("button", { name: /^Turnover: Palming/ })).toHaveCount(0);
  await page.getByRole("button", { name: /^All \d+ call types/ }).click();
  await page.getByRole("button", { name: /^Turnover: Palming/ }).click();
  const url = page.url();
  await page.reload();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole("button", { name: /Turnover: Palming/ })).toHaveAttribute("aria-pressed", "true");
});
