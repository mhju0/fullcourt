// Held from the pre-2.0 suite until History is rebuilt (PR 8); League (PR 7) retired the Season report boundary check.
import { expect, test } from "@playwright/test";

for (const width of [1280, 768, 390]) {
  test(`Analysis filters stay equal and usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/analysis");
    const filters = page.locator(".fc-filter-grid select");
    await expect(filters).toHaveCount(5, { timeout: 60_000 });
    const boxes = await filters.evaluateAll((elements) => elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    }));
    expect(boxes.every((box) => box.height === 44)).toBe(true);
    expect(Math.max(...boxes.map((box) => box.width)) - Math.min(...boxes.map((box) => box.width))).toBeLessThan(1);
    await filters.first().focus();
    await expect(filters.first()).toBeFocused();
    expect(await filters.first().evaluate((element) => getComputedStyle(element).outlineStyle)).toBe("solid");
    await page.getByLabel("Team filter", { exact: true }).selectOption("BOS");
    await expect(page.getByRole("button", { name: "CLEAR FILTERS" })).toBeVisible();
    await page.getByRole("button", { name: "CLEAR FILTERS" }).click();
    await expect(page.getByLabel("Team filter", { exact: true })).toHaveValue("");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
