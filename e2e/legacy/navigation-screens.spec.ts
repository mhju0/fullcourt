import { expect, test, type Locator, type Page } from "@playwright/test";

// Held from navigation.spec.ts until About is rebuilt (PR 13); Studies (PR 9) now has its tiles.
// The shell's own checks moved to shell.spec.ts.

const paintOf = (el: Locator) =>
  el.evaluate((n) => {
    const cs = getComputedStyle(n);
    return `${cs.color} | ${cs.backgroundColor} | ${cs.textDecorationThickness}`;
  });

async function answersThePointer(page: Page, el: Locator) {
  await el.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const rest = await paintOf(el);
  await el.hover();
  await expect.poll(() => paintOf(el)).not.toBe(rest);
}

test("the method link visibly answers the pointer", async ({ page }) => {
  await page.goto("/history");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 60_000 });
  await answersThePointer(page, page.locator("main").locator('a[href^="/behind-the-data"]').first());
});

test("the footer's links visibly answer the pointer", async ({ page }) => {
  await page.goto("/history");
  const footer = page.getByRole("navigation", { name: "More pages" });
  await answersThePointer(page, footer.getByRole("link", { name: "Data status", exact: true }));
  await answersThePointer(page, footer.getByRole("link", { name: "How it's measured", exact: true }));
});

test("/about contains the brand story", async ({ page }) => {
  await page.goto("/about");
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { level: 1, name: "About FullCourt" })).toBeVisible();
});

test("Studies reaches Shot Value and stays the current tab", async ({ page }) => {
  await page.goto("/");
  const studies = page.getByRole("navigation", { name: "Main", exact: true }).getByRole("link", { name: "Studies", exact: true });
  await studies.click();
  await page.locator("main").getByRole("link", { name: /Where are shots worth the most\?/ }).click();
  await expect(page).toHaveURL(/\/shot-quality$/);
  await expect(studies).toHaveAttribute("aria-current", "page");
});
