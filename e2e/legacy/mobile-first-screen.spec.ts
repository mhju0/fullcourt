// Held from the pre-2.0 suite until Shooting is rebuilt (PR 9). The phone bottom bar is gone
// (ADR 0017, change 7), so the first player now has to fit the whole first screen.
import { expect, test } from "@playwright/test";

for (const [width, height] of [[375, 812], [402, 874], [420, 912], [440, 956]]) {
  test(`default Shooting shows a complete first player on the first screen at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.clock.setFixedTime(new Date("2026-10-21T12:00:00Z"));
    await page.goto("/shooting", { waitUntil: "networkidle" });
    const row = page.getByTestId("player-row").first();
    await row.waitFor({ state: "visible" });
    await page.evaluate(() => document.fonts.ready);
    const first = await row.boundingBox();
    expect(first).not.toBeNull();
    expect(first!.y + first!.height).toBeLessThanOrEqual(height);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
