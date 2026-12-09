import { expect, test } from "@playwright/test";

test("Games has a route title and each matchup control names teams and date", async ({ page }) => {
  await page.goto("/games?season=2024-25&date=2024-12-25");
  await expect(page).toHaveTitle("Games · FullCourt");
  const controls = page.getByRole("button", { name: /^Expand .* at .* on 2024-12-25 game details$/ });
  await expect(controls.first()).toBeVisible({ timeout: 60_000 });
  expect(await controls.count()).toBeGreaterThan(1);
  await controls.first().focus();
  await page.keyboard.press("Enter");
  const collapse = page.getByRole("button", { name: /^Collapse .* at .* on 2024-12-25 game details$/ });
  await expect(collapse).toBeFocused();
  await page.keyboard.press("Space");
  await expect(controls.first()).toBeFocused();
});
