// Headless smoke for direction B. Usage: node smoke.cjs <port>
const { chromium } = require("@playwright/test");
const path = require("path");
const PORT = process.argv[2] || "8824";
const BASE = `http://127.0.0.1:${PORT}/strip/`;
const PAGES = ["index", "game", "team", "league", "evidence", "studies", "shooting"];
const STATES = ["rich", "thin", "empty", "first"];
const THEMES = ["light", "dark"];
const BANNED = ["fatigue score", "differential", " ra ", "venue baseline", "efg", "xpps", "l2m", "model"];
const fails = [];
const fail = (m) => { fails.push(m); console.log("FAIL " + m); };
const shots = path.join(__dirname, "shots");

async function open(ctx, url) {
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.addEventListener("pagereveal", async (e) => {
      if (!e.viewTransition) { window.__vtNames = []; return; }
      try { await e.viewTransition.ready; } catch (err) { window.__vtNames = ["skipped"]; return; }
      window.__vtNames = document.getAnimations().map((a) => a.effect && a.effect.pseudoElement).filter(Boolean);
    });
  });
  const errs = [];
  page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  page.on("pageerror", (e) => errs.push("pageerror " + e.message));
  page.on("requestfailed", (r) => errs.push("requestfailed " + r.url()));
  page.on("request", (r) => { const u = r.url(); if (!u.startsWith(BASE) && u !== `http://127.0.0.1:${PORT}/data.js` && !u.startsWith("data:")) errs.push("foreign request " + u); });
  page.on("response", (r) => { if (r.status() >= 400) errs.push(r.status() + " " + r.url()); });
  await page.goto(url, { waitUntil: "load" });
  return { page, errs };
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

(async () => {
  const browser = await chromium.launch();
  let count = 0;

  // 1. Every page, state and theme at 390x844.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  for (const p of PAGES) for (const s of STATES) for (const t of THEMES) {
    const tag = `${p} ${s} ${t}`;
    const { page, errs } = await open(ctx, `${BASE}${p}.html?state=${s}&theme=${t}`);
    count++;
    if (errs.length) fail(`${tag}: ${errs.join(" | ")}`);
    const r = await page.evaluate(() => {
      const out = { h1: document.querySelectorAll("h1").length, theme: document.documentElement.dataset.theme, small: [], lost: [], sample: !!document.querySelector(".sample"), main: !!document.querySelector("main"), em: 0 };
      const dlg = document.querySelector("dialog");
      for (const el of document.querySelectorAll("a[href], button, summary, input:not([type=hidden])")) {
        if (dlg && dlg.contains(el)) continue;
        if (el.closest("details:not([open])") && el.tagName !== "SUMMARY") continue;
        const b = el.getBoundingClientRect();
        if (b.width === 0 && b.height === 0) continue;
        if (el.classList.contains("skip")) continue;
        const inline = el.tagName === "A" && getComputedStyle(el).display === "inline";
        if (!inline && (b.width < 43.5 || b.height < 43.5)) out.small.push(`${el.tagName}.${el.className}[${(el.textContent || "").trim().slice(0, 24)}] ${Math.round(b.width)}x${Math.round(b.height)}`);
        if (inline) out.small.push(`inline link: ${(el.textContent || "").trim().slice(0, 30)}`);
      }
      for (const a of document.querySelectorAll("a[href]")) {
        const h = a.getAttribute("href");
        if (h.startsWith("#")) continue;
        const q = new URL(a.href).searchParams, cur = new URLSearchParams(location.search);
        const isSwitch = a.closest("footer");
        if (!isSwitch && (q.get("state") !== cur.get("state") || q.get("theme") !== cur.get("theme"))) out.lost.push(h);
      }
      out.em = (document.body.innerText.match(/—/g) || []).length;
      out.text = document.querySelector("main").innerText;
      return out;
    });
    if (r.h1 !== 1) fail(`${tag}: ${r.h1} h1`);
    if (s === "rich" && r.em) fail(`${tag}: ${r.em} em dashes outside a missing value`);
    if (r.theme !== t) fail(`${tag}: theme ${r.theme}`);
    if (!r.sample || !r.main) fail(`${tag}: missing sample label or main`);
    if (p === "index" && s !== "empty" && !(await page.locator(".card .axis").first().innerText()).includes("Sample data")) fail(`${tag}: strips are not labelled Sample data`);
    if (r.small.length) fail(`${tag}: small targets ${r.small.slice(0, 5).join("; ")}`);
    if (r.lost.length) fail(`${tag}: links drop params ${r.lost.slice(0, 3).join(", ")}`);
    if (await overflow(page) > 0) fail(`${tag}: horizontal overflow at 390`);
    if (/undefined|NaN|null|\[object/.test(r.text)) fail(`${tag}: leaked value in text: ${(r.text.match(/.{20}(undefined|NaN|null|\[object).{20}/) || [""])[0]}`);
    if (p === "index") {
      const low = " " + r.text.toLowerCase().replace(/\s+/g, " ") + " ";
      for (const w of BANNED) if (low.includes(w)) fail(`${tag}: banned word "${w.trim()}" on the first screen`);
    }
    if (t === "light" && ["index", "game", "team", "league"].includes(p)) await page.screenshot({ path: path.join(shots, `390-${p}-${s}.png`), fullPage: false });
    if (t === "light" && s === "thin" && ["shooting", "studies", "index", "league"].includes(p)) await page.screenshot({ path: path.join(shots, `390-${p}-thin.png`), fullPage: true });
    if (t === "light" && s === "rich" && p === "evidence") await page.screenshot({ path: path.join(shots, `390-evidence-full.png`), fullPage: true });
    if (t === "dark" && s === "rich") await page.screenshot({ path: path.join(shots, `390-${p}-dark.png`), fullPage: p !== "league" });
    await page.close();
  }

  // 2. The answer sits above the fold on Tonight, in every state and on a first visit.
  for (const s of STATES) for (const v of ["", "&visit=first"]) {
    const { page } = await open(ctx, `${BASE}index.html?state=${s}${v}`);
    await page.evaluate(() => document.fonts.ready);
    const y = await page.evaluate(() => { const a = document.querySelector(".card .answer strong") || document.querySelector("h1 + .sub") || document.querySelector("h1"); return a.getBoundingClientRect().bottom; });
    if (y > (v ? 844 : 422)) fail(`index ${s}${v}: first answer ends at ${Math.round(y)}px`);
    else console.log(`fold ok: index ${s}${v} answer ends at ${Math.round(y)}px`);
    if (v) await page.screenshot({ path: path.join(shots, `390-index-${s}-firstvisit.png`) });
    await page.close();
  }
  for (const p of PAGES) {
    const f = await open(ctx, `${BASE}${p}.html?visit=first`);
    if ((await f.page.locator(".explain.first").count()) !== 1) fail(`${p}: no first-visit explainer`);
    if ((await f.page.locator("a[href]:not(footer a)").evaluateAll((as) => as.filter((a) => !a.getAttribute("href").startsWith("#") && new URL(a.href).searchParams.get("visit") !== "first").length)) > 0) fail(`${p}: a link drops visit=first`);
    await f.page.close();
  }
  for (const p of ["game", "team", "league", "evidence", "studies", "shooting"]) {
    const { page } = await open(ctx, `${BASE}${p}.html`);
    const y = await page.evaluate(() => document.querySelector("h1").getBoundingClientRect().bottom);
    if (y > 844) fail(`${p}: h1 below the fold`);
    await page.close();
  }

  // 3. Edge params.
  for (const u of ["game.html?id=999", "game.html?id=41101", "game.html?id=41001&state=empty", "game.html?state=thin&id=42005", "game.html?state=thin&id=42001", "game.html?id=41007", "game.html?id=41002", "shooting.html?q=zzz", "shooting.html?q=brun", "shooting.html?q=%3Cb%3E", "team.html?team=XXX", "team.html?team=bos", "team.html?team=UTA&state=thin", "studies.html?study=playoffs", "studies.html?study=officiating&state=first", "index.html?state=bogus&theme=bogus", "index.html?date=2027-02-01", "index.html?date=nonsense"]) {
    const { page, errs } = await open(ctx, BASE + u);
    count++;
    if (errs.length) fail(`${u}: ${errs.join(" | ")}`);
    if ((await page.locator("h1").count()) !== 1) fail(`${u}: h1 count`);
    if (await overflow(page) > 0) fail(`${u}: overflow`);
    const txt = await page.locator("main").innerText();
    if (/undefined|NaN|\[object/.test(txt)) fail(`${u}: leaked value`);
    await page.screenshot({ path: path.join(shots, `edge-${u.replace(/[^a-z0-9]+/gi, "_")}.png`) });
    await page.close();
  }

  // 4. Interactions: dialog, team scroller, zoom.
  {
    const { page, errs } = await open(ctx, `${BASE}index.html`);
    await page.locator("[data-how]").first().focus();
    await page.keyboard.press("Enter");
    if (!(await page.evaluate(() => document.getElementById("how").open))) fail("dialog did not open");
    const inside = await page.evaluate(() => document.getElementById("how").contains(document.activeElement));
    if (!inside) fail("dialog did not take focus");
    for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
    if (!(await page.evaluate(() => document.getElementById("how").contains(document.activeElement)))) fail("focus escaped the dialog");
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(shots, "390-dialog.png") });
    await page.keyboard.press("Escape");
    const back = await page.evaluate(() => !document.getElementById("how").open && document.activeElement.hasAttribute("data-how"));
    if (!back) fail("dialog did not close on Esc and return focus");
    await Promise.all([page.waitForURL(/team\.html/), page.locator(".card .tlink").first().click()]);
    await page.waitForFunction(() => "__fcZoom" in window);
    await page.waitForFunction(() => "__vtNames" in window);
    const z = await page.evaluate(() => window.__vtNames);
    if (!z.includes("::view-transition-old(season-strip)") || !z.includes("::view-transition-new(season-strip)")) fail("strip to season zoom: strip did not pair with the calendar: " + z.join(","));
    else console.log("zoom ok: the tapped strip morphs into the season calendar");
    if (!/team=[A-Z]{3}/.test(page.url()) || !/from=strip/.test(page.url())) fail("strip link went to " + page.url());
    const sc = await page.evaluate(() => { const s = document.getElementById("season"); return { inner: s.scrollWidth, box: s.clientWidth, left: s.scrollLeft, doc: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
    if (!(sc.inner > sc.box * 3) || sc.doc > 0 || sc.left <= 0) fail("season scroller: " + JSON.stringify(sc));
    await page.locator(".gm.is-next").focus();
    await page.keyboard.press("ArrowRight");
    if (!(await page.evaluate(() => document.activeElement.classList.contains("gm") && !document.activeElement.classList.contains("is-next") && document.activeElement.getAttribute("aria-pressed") === "true"))) fail("arrow keys do not move through the calendar");
    const before = await page.locator("#pick").innerText();
    await page.locator(".gm").nth(3).click();
    const after = await page.locator("#pick").innerText();
    if (before === after) fail("picking a game did not update the detail line");
    await page.locator("#tonext").click();
    await page.locator("#ov").focus(); await page.keyboard.press("Home");
    if ((await page.evaluate(() => document.getElementById("season").scrollLeft)) > 5) fail("overview jump did not move the calendar to the first game");
    await page.locator("details.picker summary").click();
    await page.locator(".teams a").nth(1).click();
    await page.waitForURL(/team=BOS|team=[A-Z]{3}/);
    if (errs.length) fail("interaction errors: " + errs.join(" | "));
    await page.close();
    const l = await open(ctx, `${BASE}league.html`);
    await Promise.all([l.page.waitForURL(/team\.html/), l.page.locator(".terrain a").first().click()]);
    await l.page.waitForFunction(() => "__fcZoom" in window);
    await l.page.waitForFunction(() => "__vtNames" in window);
    const lz = await l.page.evaluate(() => window.__vtNames);
    if (!lz.includes("::view-transition-old(season-strip)")) fail("league row zoom: row did not pair with the calendar: " + lz.join(","));
    else console.log("zoom ok: league row morphs into the season calendar");
    await l.page.close();
    const s = await open(ctx, `${BASE}shooting.html?theme=dark&state=rich`);
    await s.page.fill("#q", "murray");
    await Promise.all([s.page.waitForURL(/q=murray/), s.page.keyboard.press("Enter")]);
    if (!/theme=dark/.test(s.page.url()) || (await s.page.locator(".players li:not(.hdr)").count()) !== 1) fail("shooting search lost params or rows: " + s.page.url());
    await s.page.close();
  }
  await ctx.close();

  // 5. Reduced motion: the zoom becomes an instant change.
  {
    const rm = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const { page } = await open(rm, `${BASE}index.html`);
    await Promise.all([page.waitForURL(/team\.html/), page.locator(".card .tlink").first().click()]);
    await page.waitForFunction(() => "__fcZoom" in window);
    if (await page.evaluate(() => window.__fcZoom)) fail("reduced motion still ran the view transition");
    else console.log("reduced motion ok: instant change");
    await rm.close();
  }

  // 6. 320px with 200% text: nothing overflows the page.
  {
    const c = await browser.newContext({ viewport: { width: 320, height: 700 } });
    for (const p of PAGES) for (const s of STATES) {
      const { page, errs } = await open(c, `${BASE}${p}.html?state=${s}`);
      await page.addStyleTag({ content: "html{font-size:200%}" });
      await page.waitForTimeout(50);
      count++;
      const o = await overflow(page);
      if (o > 0) {
        const who = await page.evaluate(() => { const w = document.documentElement.clientWidth; return [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > w + 1 && !e.closest(".season, .tbl-wrap, dialog")).slice(0, 4).map((e) => e.tagName + "." + e.className).join(", "); });
        fail(`${p} ${s}: overflow ${o}px at 320 and 200% (${who})`);
      }
      const clipped = await page.evaluate(() => [...document.querySelectorAll("main h1, main h2, main p, main a, main span, main li")].filter((e) => !e.closest(".season, .tbl-wrap, svg, .vh") && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== "visible").length);
      if (clipped) fail(`${p} ${s}: ${clipped} clipped text boxes at 320 and 200%`);
      if (errs.length) fail(`${p} ${s} 320: ${errs.join(" | ")}`);
      if (s === "rich") await page.screenshot({ path: path.join(shots, `320x2-${p}.png`) });
      await page.close();
    }
    await c.close();
  }

  // 7. Desktop 1280.
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    for (const p of PAGES) for (const t of THEMES) {
      const { page, errs } = await open(c, `${BASE}${p}.html?theme=${t}`);
      count++;
      if (await overflow(page) > 0) fail(`${p} ${t}: overflow at 1280`);
      if (errs.length) fail(`${p} 1280: ${errs.join(" | ")}`);
      await page.screenshot({ path: path.join(shots, `1280-${p}-${t}.png`) });
      await page.close();
    }
    await c.close();
  }

  await browser.close();
  console.log(`${count} page loads checked, ${fails.length} failures`);
  console.log(fails.length ? "SMOKE: FAIL" : "SMOKE: PASS");
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
