import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const errors = new WeakMap<Page, string[]>();

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([]);
}

test.beforeEach(async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2026-09-15T17:00:00Z"));
  const unexpected: string[] = [];
  errors.set(page, unexpected);
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.hostname === "127.0.0.1" ? route.continue() : route.abort();
  });
  page.on("pageerror", error => unexpected.push(error.message));
  page.on("response", response => {
    if (response.url().includes("/api/") && response.status() >= 400) unexpected.push(`${response.status()} ${response.url()}`);
  });
  info.annotations.push({ type: "fixture", description: "Synthetic API data; built application; no database or provider access" });
  const response = await page.goto("/?date=2024-12-25");
  info.annotations.push({ type: "runtime", description: response!.headers()["x-fullcourt-fixture-runtime"] });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("There was 1 clear rest gap that night with the rested team at home.");
  await expect(page.locator("article.fc-card")).toHaveCount(1);
  expect(unexpected).toEqual([]);
});

test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([]);
});

test("a past night, its picker, the URL and a game page work with the keyboard", async ({ page }, info) => {
  const card = page.locator("article.fc-card");
  await expect(card).toContainText("Final: Brooklyn 100, Boston 110");
  await expect(card.locator('[data-fc-mark="called"]')).toHaveAttribute("data-fc-venue", "home");
  await expect(card.locator("[data-fc-rate]").first()).toHaveAttribute("data-fc-n", "200");
  await expectAccessible(page);
  const screenshot = info.outputPath("tonight-past-night.png");
  await page.screenshot({ path: screenshot, fullPage: true });
  await info.attach("A past night", { path: screenshot, contentType: "image/png" });

  const date = page.getByLabel("Pick a date", { exact: true });
  await date.fill("2024-01-02");
  await date.press("Enter");
  await expect(page).toHaveURL(/\/\?date=2024-01-02$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("that night");
  await expect(page.locator("article.fc-card h2")).toHaveText("Brooklyn at Boston");

  await page.locator("article.fc-card h2 a").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/game\?id=20240102&date=2024-01-02$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Boston was clearly more rested.");
  await expect(page.getByRole("heading", { name: "What history says" })).toBeVisible();
  await expectAccessible(page);
  const game = info.outputPath("game-page.png");
  await page.screenshot({ path: game, fullPage: true });
  await info.attach("A game page", { path: game, contentType: "image/png" });
  await page.getByRole("link", { name: "Back to Tue, Jan 2" }).click();
  await expect(page).toHaveURL(/\/\?date=2024-01-02$/);
});

test("opened Find is accessible and Escape returns opener focus", async ({ page }, info) => {
  const opener = page.getByRole("button", { name: "Find a team, player or page", exact: true });
  await opener.focus();
  await page.keyboard.press("Enter");
  const palette = page.getByRole("dialog", { name: "Find a team, player or page" });
  await expect(palette).toBeVisible();
  const input = palette.getByPlaceholder("Team, player or page");
  await expect(input).toBeFocused();
  await expectAccessible(page);
  const screenshot = info.outputPath("palette-opened.png");
  await page.screenshot({ path: screenshot, fullPage: true });
  await info.attach("Opened Find", { path: screenshot, contentType: "image/png" });
  await input.fill("zzzz-no-surface");
  await expect(palette.getByText('Nothing matches "zzzz-no-surface".', { exact: false })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();
  await expect(opener).toBeFocused();
});

test("Find shortcut returns focus and keyboard selection navigates", async ({ page }) => {
  const date = page.getByRole("button", { name: "Go to date", exact: true });
  await date.focus();
  await page.keyboard.press("Control+k");
  const input = page.getByPlaceholder("Team, player or page");
  await expect(input).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(date).toBeFocused();
  await page.keyboard.press("Control+k");
  await input.fill("how it was built");
  await expect(page.getByRole("dialog").getByRole("option")).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/about#how-it-was-built$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("the night strip moves by arrow key and keeps focus on the night picked", async ({ page }) => {
  const strip = page.getByRole("list", { name: "Nights of the season, earlier to the left" });
  await expect(strip).toBeVisible();
  const current = strip.locator('a[aria-current="date"]');
  await expect(current).toHaveAccessibleName(/^Wednesday, December 25: 1 game, 1 clear rest gap with the rested team at home\.$/);
  await current.focus();
  await page.keyboard.press("ArrowRight");
  const next = strip.getByRole("link", { name: /^Thursday, December 26:/ });
  await expect(next).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/\?date=2024-12-26$/);
  await expect(next).toHaveAttribute("aria-current", "date");
  await expect(next).toBeFocused();
  await expectAccessible(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test("rapid Find reopening keeps input focus and navigation does not refocus the old page", async ({ page }) => {
  const opener = page.getByRole("button", { name: "Find a team, player or page", exact: true });
  await opener.focus();
  await page.keyboard.press("Enter");
  const input = page.getByPlaceholder("Team, player or page");
  await expect(input).toBeFocused();
  await input.evaluate(element => {
    element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
  });
  await expect(input).toBeFocused();
  await page.waitForTimeout(100);
  await expect(input).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await page.keyboard.press("Control+k");
  await expect(input).toBeFocused();
  await input.fill("how it was built");
  await page.evaluate(() => {
    const button = document.querySelector<HTMLButtonElement>('button[aria-keyshortcuts]')!;
    const focus = button.focus.bind(button);
    button.focus = options => { button.dataset.paletteRestore = "called"; focus(options); };
  });
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/about#how-it-was-built$/);
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(opener).not.toHaveAttribute("data-palette-restore", "called");
});

test("Tonight press feedback honors reduced motion", async ({ page }, info) => {
  const reduced = info.project.name === "phone-reduced";
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(reduced);
  const back = page.getByRole("link", { name: "Back to today", exact: true });
  await back.scrollIntoViewIfNeeded();
  const box = await back.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await expect.poll(() => back.evaluate(el => getComputedStyle(el).transform)).toBe(reduced ? "none" : "matrix(0.97, 0, 0, 0.97, 0, 0)");
  // The site-wide reduced-motion rule sets 0.01ms, which reads back as 1e-05s: no visible motion.
  if (reduced) expect(parseFloat(await back.evaluate(el => getComputedStyle(el).transitionDuration))).toBeLessThan(0.001);
  await page.mouse.up();
});

