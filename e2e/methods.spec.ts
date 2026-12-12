import { expect, test } from "@playwright/test";

import { BEHIND_THE_DATA_SECTIONS } from "../src/lib/behind-the-data-sections";
import ablation from "../ml/fatigue_ablation_facts.json";
import timing from "../src/data/referee-timing.json";
import { REDIRECTS } from "./fixtures/routes";
import { releaseRawShotQuality } from "./fixtures/release-data";

const HUB = "/behind-the-data";
const articles = BEHIND_THE_DATA_SECTIONS.filter((item) => item.href !== HUB);

test("the hub lists all ten addressable articles in the footer’s reference area", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("navigation", { name: "More pages" });
  await footer.getByRole("link", { name: "How it's measured", exact: true }).click();
  await expect(page).toHaveURL(/\/behind-the-data$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How the rest reading is built.");
  await expect(page.getByText(/Where a study uses uncertainty styling/)).toBeVisible();
  await expect(page.getByText("Muted differences have not cleared", { exact: false })).toHaveCount(0);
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
    if (surface === "/shot-value") {
      await page.route("**/api/shot-quality**", (route) =>
        route.fulfill({ json: { data: releaseRawShotQuality, error: null } }));
    }
    await page.goto(surface);
    await expect(page.locator(`main a[href="${article}"]`).first()).toBeVisible({ timeout: 15_000 });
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
  await page.goto(`${HUB}/referees#make-up-calls`);
  await expect(page.locator("#make-up-calls details")).toHaveAttribute("open", "");
  await expect(page.getByText(/below the shuffled chance benchmark/)).toBeVisible();
  await expect(page.getByText(/cannot rule out individual make-up calls/)).toBeVisible();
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

const METHOD_ROUTES = articles.map(({ href }) => href.split("/").at(-1)!);

for (const topic of METHOD_ROUTES) {
  test(`${topic}: mobile topic, technical details and deep links`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/behind-the-data/${topic}`);
    await expect(page.locator(".reference-topics > summary")).toBeInViewport();
    await page.locator(".reference-topics > summary").click();
    await expect(page.locator('.reference-topics [aria-current="page"]')).toBeVisible();
    await page.locator(".reference-topics > summary").click();
    const section = page.locator("#reference-body > section").filter({ has: page.locator(":scope > details") }).last();
    const id = await section.getAttribute("id");
    expect(id).toBeTruthy();
    await page.goto("about:blank");
    await page.goto(`/behind-the-data/${topic}#${id}`);
    await expect(section.locator(":scope > details")).toHaveAttribute("open", "");
    await section.locator(":scope > details > summary").focus();
    await page.keyboard.press("Enter");
    await expect(section.locator(":scope > details")).not.toHaveAttribute("open", "");
    await page.locator(".reference-contents > summary").click();
    await page.getByRole("button", { name: "Expand technical detail", exact: true }).click();
    await expect(page.locator("#reference-body details:not([open])")).toHaveCount(0);
    await page.getByRole("button", { name: "Collapse technical detail", exact: true }).click();
    await expect(page.locator("#reference-body details[open]")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    await page.locator(`.reference-contents a[href$="#${id}"]`).click();
    await expect(section.locator(":scope > details")).toHaveAttribute("open", "");
    await page.locator(".reference-contents a").first().click();
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/behind-the-data/${topic}#${id}$`));
    await expect(section.locator(":scope > details")).toHaveAttribute("open", "");
    await page.getByRole("link", { name: "How it’s measured", exact: true }).click();
    await expect(page).toHaveURL(/\/behind-the-data$/);
    await expect(page.getByRole("heading", { name: "How the rest reading is built.", exact: true, level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/behind-the-data/${topic}#${id}$`));
    await expect(page.locator(`#${id} > details`)).toHaveAttribute("open", "");
  });
}

test("the topic list closes on Escape and outside press", async ({ page }) => {
  await page.goto(`${HUB}/rest-advantage`);
  const topic = page.locator(".reference-topics");
  const trigger = topic.locator("summary");
  const title = page.getByRole("heading", { level: 1 });
  const titleY = (await title.boundingBox())?.y;
  await trigger.click();
  await expect(topic.locator('a[aria-current="page"]')).toBeVisible();
  expect((await title.boundingBox())?.y).toBe(titleY);
  await page.keyboard.press("Escape");
  await expect(topic).not.toHaveAttribute("open", "");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.locator(".reference-page > .fc-caveat").click();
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
  await expect(page.locator(".reference-contents")).toHaveAttribute("open", "");
  await expect(page.getByRole("button", { name: "Expand technical detail", exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await expect(page.locator("#reference-body details:not([open])")).toHaveCount(0);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText(ablation.terms[0].found.toLocaleString(), { exact: true }).first()).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await expect(page.locator("#reference-body details[open]")).toHaveCount(0);
});

test.describe("Prose spacing", () => {
  const ROUTES = [HUB, ...articles.map(({ href }) => href), "/", "/game", "/league", "/history", "/shooting", "/shot-value", "/playoffs", "/availability", "/officiating", "/about", "/data-status"];

  for (const route of ROUTES) {
    test(`no run-together words on ${route}`, async ({ page }) => {
      await page.goto(route);

      // A streamed status list can still be hidden at load. In that state innerText
      // returns raw textContent and joins adjacent headings and definition lists.
      if (route === "/data-status") await expect(page.locator(".fc-status-item").last()).toBeVisible()

      // Prose only. Formula blocks are <pre> and tables are cells; camelCase inside them is
      // code, not run-together words, so reading <p> and <li> is both simpler and stricter
      // than stripping the code blocks out of a whole-body dump.
      const text = (await page.locator("p, li").allInnerTexts()).join("\n");
      // Whole words, then the seam test — not the seam alone. Matching the seam yielded
      // fragments like "lCourt" for "FullCourt", which no entry in the allow-list below could
      // ever match, so the allow-list was inert until the first camelCase proper noun reached
      // one of these pages. `.,)` stay inside a word because "x.Word" IS the defect.
      const offenders = (text.match(/[A-Za-z0-9.,)]+/g) ?? [])
        .filter((w) => /[a-z.,)][A-Z][a-z]{2,}|\d[a-z]{3,}/.test(w))
        // Legitimately unspaced: proper nouns and metric names the prose uses inline.
        .filter((w) => !/^(NBA|FullCourt|GBM|UTC|eFG|xeFG|ESPN|hoopR|McBride|GitHub|TypeScript|76ers)$/.test(w.replace(/^[.,)]+|[.,)]+$/g, "")));

      expect(offenders, `run-together text: ${offenders.join(", ")}`).toEqual([]);
    });

    // The text sweep above only catches a join it can see — a capital or a digit at the seam.
    // `</strong>rather` is the same defect and is invisible to it, because both sides are
    // lowercase. Two of them were shipped and live on these pages until 2026-07-30. The seam
    // itself is checkable even when the words are not: an inline tag is never legitimately
    // followed straight by a letter in this prose, only by punctuation or a space.
    test(`no lost space after an inline tag on ${route}`, async ({ page }) => {
      await page.goto(route);

      const html = await page.content();
      const seams = [...html.matchAll(/<\/(strong|em|code)>[a-zA-Z(]\w*/g)].map((m) => m[0]);

      expect(seams, `lost space: ${seams.join(", ")}`).toEqual([]);
    });
  }
});

test("the reading position follows scrolling independently of the URL", async ({ page }) => {
  await page.goto(HUB + "/rest-advantage");
  const current = page.locator('.reference-contents a[aria-current="location"]');
  const sections = page.locator("#reference-body > section");
  await expect(current).toHaveAttribute("href", HUB + "/rest-advantage#" + await sections.first().getAttribute("id"));
  await sections.nth(1).evaluate((section) => section.scrollIntoView({ behavior: "instant" }));
  await expect(current).toHaveAttribute("href", HUB + "/rest-advantage#" + await sections.nth(1).getAttribute("id"));
  await expect(page).toHaveURL(/\/rest-advantage$/);
});
