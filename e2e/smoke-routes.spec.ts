import { expect, test } from "@playwright/test";
import { ROUTES } from "./fixtures/routes";

for (const { path } of ROUTES) {
  test(`serves the canonical page at ${path}`, async ({ page }) => {
    await page.route("**/*", (route) =>
      new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort(),
    );
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("main").getByRole("heading", { level: 1 })).toBeVisible();
  });
}
