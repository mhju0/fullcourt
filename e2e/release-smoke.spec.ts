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
  await expect(page).toHaveURL(/\/how-it-was-built$/);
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
  await expect(page).toHaveURL(/\/how-it-was-built$/);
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

test("raw Shot Value views preserve the selected season and explain unavailable models", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2024-12-25T17:00:00Z"));
  await page.goto("/shot-quality?season=2024-25&mode=actual");
  const season = page.getByLabel("SEASON", { exact: true });
  const rawCourt = page.getByRole("group", { name: /^Actual shot attempts: half-court/ });
  const shotAttempts = page.getByRole("button", { name: "SHOT ATTEMPTS", exact: true });
  const copy = page.getByRole("button", { name: "Copy this view", exact: true });
  await expect(season).toHaveValue("2024-25");
  await expect(rawCourt).toBeVisible();
  await expect(page.getByText(/NBA.com official play-by-play/)).toBeVisible();
  await expect(page.getByText("Collected from NBA.com’s completed-game slate.", { exact: true })).toBeVisible();
  await expect(copy).toBeVisible();
  await expect(copy).toBeEnabled();
  const selectedLocation = page.locator("figure").filter({ has: rawCourt }).getByRole("status");
  await expect(selectedLocation).toContainText("Near rim · 10 attempts");
  await expect(page.getByText("Court areas use each square’s center when source labels are unavailable.", { exact: true })).toBeVisible();
  await expect(page.getByText("Unclassified zone", { exact: false })).toHaveCount(0);
  await rawCourt.focus();
  await page.keyboard.press("ArrowRight");
  await expect(selectedLocation).toContainText("Mid-range · 4 attempts");
  await expect(selectedLocation).toContainText("21.5 ft across, 3.5 ft upcourt from the rim");
  await page.keyboard.press("ArrowLeft");
  await expect(selectedLocation).toContainText("Near rim · 10 attempts");
  await page.keyboard.press("ArrowUp");
  await expect(selectedLocation).toContainText("Mid-range · 6 attempts");
  await expect(selectedLocation).toContainText("8.5 ft across, 18.5 ft upcourt from the rim");
  await expect(page).toHaveURL(/\/shot-quality\?season=2024-25&mode=actual$/);
  await expect(season).toHaveValue("2024-25");
  await expect(page.getByText("2024-25 · 3 CELLS · 20 FGA", { exact: true })).toBeVisible();
  await expect(page.getByText("Model estimates are awaiting publication. The map shows observed shot attempts.", { exact: true })).toBeVisible();
  await expectAccessible(page);
  const actualScreenshot = info.outputPath("shot-value-raw-actual.png");
  await page.screenshot({ path: actualScreenshot, fullPage: true });
  await info.attach("Synthetic raw Shot Value", { path: actualScreenshot, contentType: "image/png" });

  for (const mode of ["value", "diff"] as const) {
    const modelView = page.getByRole("button", { name: mode === "value" ? "EXPECTED eFG%" : "MODEL DIFFERENCE", exact: true });
    await expect(modelView).toBeEnabled();
    await modelView.click();
    await expect(page).toHaveURL(new RegExp(`/shot-quality\\?season=2024-25&mode=${mode}$`));
    await expect(season).toHaveValue("2024-25");
    await expect(page.getByRole("button", { name: mode === "value" ? "EXPECTED eFG%" : "MODEL DIFFERENCE", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("MODEL ESTIMATES NOT AVAILABLE", { exact: true })).toBeVisible();
    await expect(page.getByText("Model estimates have not been published for this season. Choose Shot attempts to view observed shots.", { exact: true })).toBeVisible();
    await expect(rawCourt).toHaveCount(0);
    await expect(copy).toHaveCount(0);
    if (mode === "value") await expectAccessible(page);
    const guideScreenshot = info.outputPath(`shot-value-raw-${mode}-guide.png`);
    await page.screenshot({ path: guideScreenshot, fullPage: true });
    await info.attach(`Synthetic raw ${mode} guide`, { path: guideScreenshot, contentType: "image/png" });
    await expect(shotAttempts).toBeEnabled();
    await shotAttempts.click();
    await expect(page).toHaveURL(/\/shot-quality\?season=2024-25&mode=actual$/);
    await expect(season).toHaveValue("2024-25");
    await expect(rawCourt).toBeVisible();
    await expect(copy).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  }
});
