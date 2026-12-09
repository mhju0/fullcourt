import { expect, test } from "@playwright/test";

// The Season Report's publication checks moved to league.spec.ts with League (PR 7). The rest wait for
// Officiating (PR 12), Shot value (PR 10) and Playoffs (PR 11).

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-21T12:00:00Z"));
});

for (const width of [390, 1280]) {
  test(`officiating defaults to published current results and preserves season history at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/officiating");
    const selector = page.locator("#officiating-season");
    await expect(selector).toHaveValue("2026-27");
    await expect(page.getByRole("region", { name: "Season finding" })).toBeVisible();
    await expect(page.getByText(/Season to date: published reports so far/)).toBeVisible();
    await expect(page.getByText(/Last successful refresh.* ET/)).toBeVisible();
    await expect(page.getByText(/Latest daily update check.* ET/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width === 390) await page.screenshot({ path: testInfo.outputPath("officiating-390.png") });
    await selector.selectOption("2025-26");
    await page.reload();
    await expect(selector).toHaveValue("2025-26");
    await selector.selectOption("2026-27");
    await expect(page.getByTestId("season-data-guide")).toHaveCount(0);
    await page.goBack();
    await expect(selector).toHaveValue("2025-26");
    await page.goForward();
    await expect(selector).toHaveValue("2026-27");
  });
}

test("playoffs follows its own latest publication without the regular-season gate", async ({ page }) => {
  let readinessReads = 0;
  await page.route("**/api/season-readiness?*", route => {
    readinessReads++;
    return route.fulfill({ status: 503, json: { data: null, error: "Unavailable" } });
  });
  await page.route("**/api/playoffs*", route => {
    const season = new URL(route.request().url()).searchParams.get("season") ?? "2024-25";
    return route.fulfill({ json: { data: { season, latestPublishedSeason: "2024-25", rounds: [] }, error: null } });
  });
  await page.goto("/playoffs");
  await expect(page.locator("#playoffs-season")).toHaveValue("2024-25");
  await page.locator("#playoffs-season").selectOption("2026-27");
  await expect(page.locator("#playoffs-season")).toHaveValue("2026-27");
  await expect(page.getByTestId("season-data-guide")).toContainText("2026-27");
  await expect(page.getByTestId("season-data-guide")).toContainText("have not been published");
  expect(readinessReads).toBe(0);
});
