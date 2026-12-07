import { expect, test } from "@playwright/test";

// Held from the pre-2.0 suite until Tonight is rebuilt (PR 5). Focus indicators, the menu, Find
// and touch targets on every route moved to shell.spec.ts and accessibility.spec.ts.
for (const width of [360, 768]) {
  test(`the Games date arrows sit on one line at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/games", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toBeVisible();
    // A phone steps by week, because its date control is a week strip (D-78).
    const step = width < 640 ? "week" : "day";
    const previous = await page.getByRole("button", { name: `Previous ${step}` }).boundingBox();
    const next = await page.getByRole("button", { name: `Next ${step}`, exact: true }).boundingBox();
    expect(Math.abs(previous!.y - next!.y)).toBeLessThanOrEqual(1);
  });
}
