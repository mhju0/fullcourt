import { expect, test } from "@playwright/test";

import { BEHIND_THE_DATA_SECTIONS } from "../src/lib/behind-the-data-sections";
import ablation from "../ml/fatigue_ablation_facts.json";
import timing from "../src/data/referee-timing.json";
import { REDIRECTS } from "./fixtures/routes";
import { open, sidewaysOverflow } from "./fixtures/shell";

const HUB = "/behind-the-data";
const articles = BEHIND_THE_DATA_SECTIONS.filter((item) => item.href !== HUB);

test("the hub lists all ten addressable articles in the footer’s reference area", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("navigation", { name: "More pages" });
  await footer.getByRole("link", { name: "How it's measured", exact: true }).click();
  await expect(page).toHaveURL(/\/behind-the-data$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How the rest reading is built.");
  const sections = page.getByRole("navigation", { name: "Reference sections" });
  await expect(sections.getByRole("link")).toHaveCount(articles.length);
  for (const { href } of articles) await expect(sections.locator(`a[href="${href}"]`)).toBeVisible();
});

const surfaceLinks = [
  ["/league", "/behind-the-data/schedule-edge"],
  ["/history", "/behind-the-data/rest-advantage"],
  ["/shooting", "/behind-the-data/player-shooting"],
  ["/shot-value", "/behind-the-data/shot-value"],
  ["/availability", "/behind-the-data/availability"],
  ["/playoffs", "/behind-the-data/playoffs"],
  ["/officiating", "/behind-the-data/officiating"],
] as const;

for (const [surface, article] of surfaceLinks) {
  test(`${surface} links to the article for its figures`, async ({ page }) => {
    await page.goto(surface);
    await expect(page.locator(`main a[href="${article}"]`).first()).toBeVisible();
  });
}

test("the rest article keeps the formula, observed counts, and technical deep links", async ({ page }) => {
  await page.goto(`${HUB}/rest-advantage#what-each-term-is-worth`);
  const details = page.locator("#what-each-term-is-worth > details");
  await expect(details).toHaveAttribute("open", "");
  await expect(details.getByText(ablation.terms[0].found.toLocaleString(), { exact: true })).toBeVisible();
  await expect(details.getByText(`${ablation.terms[0].foundWinPct.toFixed(1)}%`, { exact: true })).toBeVisible();
  await expect(page.getByText("including losses, not a count of winning predictions", { exact: false })).toBeVisible();
  await expect(page.locator("#the-score")).toBeVisible();
  await page.locator("#the-terms > details > summary").click();
  await expect(page.locator("#the-terms pre").first()).toBeVisible();
  await expect(page.locator("#what-this-cannot-see")).toBeVisible();
});

test("the win-total check is in the hub, with a cross-link from Schedule edge", async ({ page }) => {
  await page.goto(`${HUB}/schedule-edge#the-market-check`);
  await page.getByRole("link", { name: "Read the win-total check" }).click();
  await expect(page).toHaveURL(/\/behind-the-data#the-market-check$/);
  const section = page.locator("#the-market-check");
  await expect(section.getByRole("columnheader", { name: /Went over/i })).toBeVisible();
  await expect(section.getByText(/archive does not show a consistent relationship/i)).toBeVisible();
});

test("both archive entries pair all ten referee checks with chance and keep the caveat", async ({ page }) => {
  for (const path of [`${HUB}#referees`, `${HUB}/referees/archive?source=old`]) {
    await page.goto(path);
    const archive = page.getByRole("region", { name: "Referee research archive", exact: true });
    await expect(archive.getByRole("row")).toHaveCount(12);
    await expect(archive.getByRole("columnheader", { name: "Chance alone", exact: true })).toBeVisible();
    const late = archive.getByRole("row", { name: /Last two minutes/ });
    await expect(late.getByRole("cell", { name: String(timing.lateWindow.observed), exact: true })).toBeVisible();
    await expect(late.getByRole("cell", { name: `About ${timing.lateWindow.expected}`, exact: true })).toBeVisible();
    await expect(archive.getByText(/cannot establish an official’s bias/)).toBeVisible();
  }
  await expect(page).toHaveURL(/\/referees\?source=old#archive$/);
});

test("Playoffs preserves its historical comparison and About preserves all six chapters and privacy", async ({ page }) => {
  await page.goto(`${HUB}/playoff-predictions?season=2025-26`);
  await expect(page).toHaveURL(/\/behind-the-data\/playoffs\?season=2025-26$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Playoffs");
  await expect(page.getByText(/Rounds 2 and later have a previous round to measure/)).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/winner accuracy|probability quality/i);
  await page.goto("/about#how-it-was-built");
  for (const chapter of ["problem", "data-flow", "decisions", "checks", "lesson", "limits"]) {
    await expect(page.locator(`#how-it-was-built #${chapter}`)).toBeVisible();
  }
  await page.goto("/privacy?source=footer");
  await expect(page).toHaveURL(/\/about\?source=footer#privacy$/);
  const privacy = page.locator("#privacy");
  for (const source of ["Vercel", "Supabase", "ESPN", "Sentry"]) {
    await expect(privacy.getByRole("heading", { name: source, exact: true })).toBeVisible();
  }
  await expect(privacy).toContainText("your browser saves that setting on this device");
  await expect(privacy.getByRole("link", { name: "Email FullCourt" })).toHaveAttribute("href", /^mailto:/);
});

test("Data status distinguishes reachability from coverage and links to sources", async ({ page }) => {
  await page.goto("/data-status");
  await expect(page.getByRole("heading", { name: /Database (reachable|unavailable)/ })).toBeVisible();
  const datasets = page.getByRole("region", { name: "Each dataset" });
  await expect(datasets.getByRole("listitem").filter({ hasText: /Playoffs.*completed series.*Fixed record/ })).toBeVisible();
  await expect(datasets.getByText("Last successful refresh", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Data sources and coverage" })).toHaveAttribute("href", `${HUB}/data-and-limits`);
});

for (const { from, to } of REDIRECTS.slice(-4)) {
  test(`the old ${from} address preserves its query`, async ({ page, request }) => {
    const response = await request.get(`${from}?q=source%20notes`, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    const target = new URL(to, "https://fullcourt.test");
    target.searchParams.set("q", "source notes");
    await page.goto(`${from}?q=source%20notes`);
    await expect(page).toHaveURL((url) => url.pathname === target.pathname && url.hash === target.hash && url.searchParams.get("q") === "source notes");
  });
}

for (const { href } of articles) {
  test(`${href} keeps its mobile reading path and prose spacing`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, href, "dark");
    const contents = page.locator(".reference-contents");
    await contents.locator("summary").click();
    const option = contents.getByRole("navigation", { name: "On this page" }).getByRole("link").first();
    await option.click();
    await expect(page).toHaveURL(/#[^#]+$/);
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(1);
    const paragraphs = page.locator("#reference-body p");
    for (const el of await paragraphs.allTextContents()) expect(el).not.toMatch(/\b\d+seasons\b|\b\d+team-seasons\b/);
  });
}

test("the topic list closes on Escape and outside press", async ({ page }) => {
  await page.goto(`${HUB}/rest-advantage`);
  const topic = page.locator(".reference-topics");
  const trigger = topic.locator("summary");
  await trigger.click();
  await expect(topic.locator('a[aria-current="page"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(topic).not.toHaveAttribute("open", "");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.getByRole("heading", { level: 1 }).click();
  await expect(topic).not.toHaveAttribute("open", "");
});

test("method evidence is readable without JavaScript", async ({ browser, baseURL, extraHTTPHeaders }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL, extraHTTPHeaders });
  try {
    const page = await context.newPage();
    await page.goto(`${HUB}/rest-advantage`);
    await page.locator("#the-terms > details > summary").click();
    await expect(page.locator("#the-terms").getByText("2.65", { exact: false }).first()).toBeVisible();
    await page.locator(".reference-contents > summary").click();
    await expect(page.getByRole("navigation", { name: "On this page" }).getByRole("link").first()).toBeVisible();
  } finally {
    await context.close();
  }
});

test("print reveals evidence and restores the prior reading state", async ({ page }) => {
  await page.goto(`${HUB}/rest-advantage`);
  await page.locator(".reference-contents > summary").click();
  await expect(page.getByRole("button", { name: "Expand technical detail", exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await expect(page.locator("#reference-body details:not([open])")).toHaveCount(0);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText(ablation.terms[0].found.toLocaleString(), { exact: true }).first()).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await expect(page.locator("#reference-body details[open]")).toHaveCount(0);
});
