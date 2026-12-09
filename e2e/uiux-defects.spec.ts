import { expect, test } from "@playwright/test";

for (const route of ["games", "playoffs"]) {
  test(`${route} details change immediately under reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/${route}`);
    const control = page.getByRole("button", { name: route === "games" ? /^Expand .* game details$/ : "Expand series details" }).first();
    await expect(control).toBeVisible({ timeout: 45000 });
    await control.click();
    await expect(page.getByRole("button", { name: route === "games" ? /^Collapse .* game details$/ : "Collapse series details" }).first()).toHaveAttribute("aria-expanded", "true");
    const moving = await page.evaluate(() => document.getAnimations().filter((a) =>
      a.playState === "running" && a instanceof CSSTransition &&
      ["grid-template-rows", "rotate", "transform", "translate"].includes(a.transitionProperty)
    ).length);
    expect(moving).toBe(0);
  });
}

test("method sections expose headings and mobile descriptors stay inside their cards", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/behind-the-data/time-zones");
  const headings = page.locator("main h2");
  expect(await headings.count()).toBeGreaterThan(3);
  const clipped = await page.locator("main section[id]").evaluateAll((sections) => sections.some((section) =>
    [...section.querySelectorAll("h2, h2 ~ span")].some((e) => e.getBoundingClientRect().right > section.getBoundingClientRect().right + 1)
  ));
  expect(clipped).toBe(false);
});

test("keyboard navigation and palette selection skip cross-fades", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const original = document.startViewTransition.bind(document);
    document.startViewTransition = (...args) => {
      document.documentElement.dataset.auditTransition = "started";
      return original(...args);
    };
  });
  await page.goto("/games");
  await expect(page.getByTestId("selected-date-display")).not.toHaveText("PICK A DATE");
  await page.getByRole("navigation", { name: "Main", exact: true }).getByRole("link", { name: "League" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/schedule(?:\?|$)/);
  await expect(page.locator("html")).not.toHaveAttribute("data-audit-transition", "started");
  await page.keyboard.press("ControlOrMeta+k");
  const input = page.getByPlaceholder("Team, player or page");
  await input.fill("officiating");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/officiating$/);
  await expect(page.locator("html")).not.toHaveAttribute("data-audit-transition", "started");
});
