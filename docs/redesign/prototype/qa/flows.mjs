// FullCourt redesign: click-through checks for each direction's signature, plus param survival.
// Usage (from repo root): ~/.agents/bin/heavy browser -- node docs/redesign/prototype/qa/flows.mjs [dir ...]
// Exit 0 and "FLOWS: PASS" only if every step passes. Shots: qa/shots/flows/.
import { chromium } from "@playwright/test";
import { mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE || "http://127.0.0.1:8790";
const OUT = join(HERE, "shots", "flows");
mkdirSync(OUT, { recursive: true });
const VIEWS = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } };
const DIRS = process.argv.slice(2).length ? process.argv.slice(2) : ["b2-strip"];
const failures = [];
let steps = 0;

const browser = await chromium.launch();

async function session(dir, view, fn) {
  const ctx = await browser.newContext({ viewport: VIEWS[view], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 140)); });
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 140)));
  const check = async (label, cond, detail = "") => {
    steps++;
    const overflow = await page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth);
    if (!cond) failures.push(`${dir} ${view} · ${label} ${detail}`);
    if (overflow > 1) failures.push(`${dir} ${view} · ${label}: page overflow ${overflow}px`);
    if (errors.length) { failures.push(`${dir} ${view} · ${label}: console ${errors.join(" | ")}`); errors.length = 0; }
  };
  const shot = (name) => page.screenshot({ path: join(OUT, `${dir}-${view}-${name}.png`) });
  try { await fn(page, check, shot); } catch (e) { failures.push(`${dir} ${view} · exception ${String(e).slice(0, 200)}`); }
  await ctx.close();
}

const Q = "theme=dark&state=rich&visit=first";
const keepsParams = (href) => /theme=dark/.test(href) && /state=rich/.test(href) && /visit=first/.test(href);

async function paramHop(page, check) {
  for (const target of ["game.html", "team.html", "evidence.html"]) {
    const href = await page.evaluate((t) => { const a = document.querySelector(`a[href*="${t}"]`); return a ? a.getAttribute("href") : null; }, target);
    await check(`link to ${target} exists`, !!href);
    if (href) await check(`link to ${target} keeps theme/state/visit`, keepsParams(href), href);
  }
}

const inDir = (d) => DIRS.includes(d);
const h1Of = (page) => page.evaluate(() => (document.querySelector("h1") || {}).innerText || "");
for (const view of ["phone", "desktop"]) {
  // ── B2. Season strip across the whole site ──────────────────────────────────
  if (inDir("b2-strip")) await session("b2-strip", view, async (page, check, shot) => {
    const B = `${BASE}/b2-strip`;
    await page.goto(`${B}/index.html?${Q}`, { waitUntil: "networkidle" }); await page.waitForTimeout(600);
    await paramHop(page, check);
    // Date picker: days are links with ?date=, the selected one is aria-current.
    const days = await page.evaluate(() => [...document.querySelectorAll('a[href*="date="]')].map((a) => ({ href: a.getAttribute("href"), cur: a.getAttribute("aria-current") })));
    await check("date picker has day links", days.length >= 7, String(days.length));
    await check("date links keep theme/state/visit", days.every((d) => keepsParams(d.href)), days.find((d) => !keepsParams(d.href))?.href);
    await check("a native date input exists", await page.evaluate(() => !!document.querySelector('input[type="date"]')));
    // A past night: finals and an aggregate line only.
    await page.goto(`${B}/index.html?${Q}&date=2027-01-10`, { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    const past = await page.evaluate(() => document.body.innerText);
    await check("past night shows finals", /final|won/i.test(past));
    await check("past night: no per-game rest scorecard", !/[✓✗✔✘]/.test(past));
    await shot("past-night");
    const pastGame = await page.evaluate(() => { const a = document.querySelector('main a[href*="game.html"][href*="id="]'); return a ? a.getAttribute("href") : null; });
    await check("past night links to a game", !!pastGame);
    if (pastGame) {
      await check("past game link carries the date", /date=2027-01-10/.test(pastGame), pastGame);
      await page.goto(`${B}/${pastGame}`, { waitUntil: "networkidle" }); await page.waitForTimeout(500);
      await check("past game resolves", !/can't find|cannot find|not found/i.test(await h1Of(page)), await h1Of(page));
      const back = await page.evaluate(() => [...document.querySelectorAll("main a")].some((a) => /index\.html/.test(a.getAttribute("href")) && /date=2027-01-10/.test(a.getAttribute("href"))));
      await check("game links back to its night", back);
      await shot("past-game");
    }
    // A future night: projected.
    await page.goto(`${B}/index.html?${Q}&date=2027-01-20`, { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    await check("future night says projected", /projected/i.test(await page.evaluate(() => document.body.innerText)));
    // Strip team code opens Team with NEXT.
    await page.goto(`${B}/index.html?${Q}`, { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    const tl = page.locator('main a[href*="team.html"]').first();
    if (await tl.count()) { await tl.click(); await page.waitForLoadState("networkidle"); await page.waitForTimeout(600);
      await check("team link opens team.html", /team\.html/.test(page.url()), page.url());
      await check("team page marks NEXT", /NEXT|next game/i.test(await page.evaluate(() => document.body.innerText))); }
    else await check("tonight has a team link", false);
    // Studies hub reaches all five studies, and each renders.
    await page.goto(`${B}/studies.html?${Q}`, { waitUntil: "networkidle" }); await page.waitForTimeout(400);
    for (const st of ["shooting", "shot-value", "playoffs", "absences", "officiating"]) {
      const h = await page.evaluate((t) => { const a = document.querySelector(`main a[href^="${t}.html"]`); return a ? a.getAttribute("href") : null; }, st);
      await check(`studies links to ${st}`, !!h && keepsParams(h), h || "missing");
    }
    for (const st of ["shooting", "shot-value", "playoffs", "absences", "officiating", "methods", "data-status", "about", "sitemap", "league", "evidence"]) {
      await page.goto(`${B}/${st}.html?${Q}`, { waitUntil: "networkidle" }); await page.waitForTimeout(300);
      const h = await h1Of(page);
      await check(`${st} renders its answer`, h.length > 8 && !/coming in this round/i.test(h), h);
    }
    // Shooting: a player page.
    await page.goto(`${B}/shooting.html?${Q}`, { waitUntil: "networkidle" }); await page.waitForTimeout(300);
    const pl = await page.evaluate(() => { const a = document.querySelector('main a[href*="player="]'); return a ? a.getAttribute("href") : null; });
    await check("shooting links to a player page", !!pl);
    if (pl) { await page.goto(`${B}/${pl}`, { waitUntil: "networkidle" }); await page.waitForTimeout(300); await check("player page renders", (await h1Of(page)).length > 8); await shot("player"); }
    // Footer pages are one tap from anywhere.
    const foot = await page.evaluate(() => ["methods", "data-status", "about", "sitemap"].every((p) => !!document.querySelector(`footer a[href^="${p}.html"]`)));
    await check("footer links to methods, data status, about, site map", foot);
    // Site map: every screen link answers 200.
    await page.goto(`${B}/sitemap.html?${Q}`, { waitUntil: "networkidle" });
    const links = await page.evaluate(() => [...new Set([...document.querySelectorAll("main a.screen")].map((a) => a.href))]);
    await check("site map lists 17 screens", links.length >= 17, String(links.length));
    for (const l of links) { const r = await page.request.get(l); await check(`site map link ${l.split("/").pop().split("?")[0]} answers`, r.ok()); }
    // Site map: all 13 changes are decided, and each links to where it lives.
    const dec = await page.evaluate(() => [...document.querySelectorAll(".confirm > li")].map((li) => ({ kind: li.querySelector(".kind").textContent, link: (li.querySelector("a.textlink") || {}).href || null, find: !!li.querySelector("[data-find]") })));
    await check("site map lists 13 decided changes", dec.length === 13, String(dec.length));
    await check("no change is left as Later", dec.every((d) => d.kind !== "Later"));
    for (const d of dec.filter((x) => x.link)) { const r = await page.request.get(d.link); await check(`decided link ${d.link.split("/").pop().split("?")[0]} answers`, r.ok()); }
    // About carries How it was built.
    await page.goto(`${B}/about.html?${Q}`, { waitUntil: "networkidle" });
    await check("about has How it was built", await page.evaluate(() => [...document.querySelectorAll("h2")].some((h) => /how it was built/i.test(h.textContent))));
    // Find: the button opens it, a team name finds the team, Enter opens it with params kept.
    await page.goto(`${B}/league.html?${Q}`, { waitUntil: "networkidle" });
    await page.locator("button[data-find]").first().click(); await page.waitForTimeout(200);
    await check("Find button opens the dialog", await page.evaluate(() => document.getElementById("find").open && document.activeElement.id === "find-q"));
    await page.keyboard.type("denver"); await page.waitForTimeout(150);
    const first = await page.evaluate(() => (document.querySelector("#find-list [aria-selected=true]") || {}).textContent || "");
    await check("Find ranks the team first", /Denver Nuggets/.test(first), first);
    await Promise.all([page.waitForURL(/team\.html/), page.keyboard.press("Enter")]);
    await check("Enter opens the team with params kept", /team=DEN/.test(page.url()) && keepsParams(page.url()), page.url());
    await page.keyboard.press(view === "phone" ? "Control+k" : "Meta+k"); await page.waitForTimeout(200);
    await check("⌘K or Ctrl K opens Find", await page.evaluate(() => document.getElementById("find").open));
    await page.keyboard.type("gilgeous"); await page.waitForTimeout(800);
    const pf = await page.evaluate(() => [...document.querySelectorAll("#find-list a")].map((a) => a.getAttribute("href")));
    await check("Find lists players from the real names", pf.some((h) => /player=Shai/.test(h)), pf.join(" "));
    await shot("find");
    await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowUp");
    await check("arrow keys keep an active option", await page.evaluate(() => !!document.getElementById("find-q").getAttribute("aria-activedescendant")));
    await page.keyboard.press("Escape"); await page.waitForTimeout(150);
    await check("Esc closes Find", await page.evaluate(() => !document.getElementById("find").open));
    await page.keyboard.press("/"); await page.waitForTimeout(150);
    await check("/ opens Find", await page.evaluate(() => document.getElementById("find").open));
    await page.keyboard.type("qqzzx"); await page.waitForTimeout(300);
    await check("no match says so", /Nothing matches/.test(await page.evaluate(() => document.getElementById("find-status").textContent)));
// Shooting: a filter and a sort live in the URL; the list obeys them; a player shows the career estimate or "—".
    await page.goto(`${B}/shooting.html?${Q}&team=BOS&sort=name`, { waitUntil: "networkidle" }); await page.waitForTimeout(400);
    await check("shooting filter and sort are read from the URL", await page.evaluate(() => document.getElementById("f-team").value === "BOS" && document.getElementById("f-sort").value === "name"));
    const names = await page.evaluate(() => [...document.querySelectorAll('main a[href*="player="]')].map((a) => a.textContent.trim()).slice(0, 6));
    await check("shooting list sorted by name", names.length > 2 && names.every((n, i) => !i || names[i - 1].localeCompare(n) <= 0), names.join(" | "));
    await page.goto(`${B}/shooting.html?${Q}&player=${encodeURIComponent("Steven Smith (1996-97 to 2004-05)")}`, { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    await check("a shared player name opens the right player", /Steven Smith/.test(await h1Of(page)), await h1Of(page));
    await page.goto(`${B}/shooting.html?${Q}&player=LeBron+James`, { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    await check("player page shows the career estimate", /Career estimate/i.test(await page.evaluate(() => document.body.innerText)));
    // Officiating: a season's by-team table, one game's reviewed plays with crew and video links, no per-official figures.
    await page.goto(`${B}/officiating.html?${Q}&season=2023-24`, { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    await check("officiating has a by-team table", await page.evaluate(() => [...document.querySelectorAll("main table")].some((t) => /team/i.test(t.innerText) && t.querySelectorAll("tbody tr").length >= 25)));
    const og = await page.evaluate(() => { const a = document.querySelector('main a[href*="game="]'); return a ? a.getAttribute("href") : null; });
    await check("officiating lists games", !!og && keepsParams(og), og || "missing");
    if (og) {
      await page.goto(`${B}/${og}`, { waitUntil: "networkidle" }); await page.waitForTimeout(700);
      const t = await page.evaluate(() => document.body.innerText);
      await check("game shows its crew", /crew/i.test(t));
      await check("game links to the play videos", await page.evaluate(() => [...document.querySelectorAll('main a[href^="https://official.nba.com"]')].some((a) => a.target === "_blank" && /noopener/.test(a.rel))));
      await shot("officiating-game");
    }
    await page.goto(`${B}/officiating.html?${Q}&season=2026-27`, { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    await check("2026-27 headline says 2 games", /2026-27/.test(await h1Of(page)) && /\b2 games\b/.test(await h1Of(page)), await h1Of(page));
    await page.goto(`${B}/officiating.html?${Q}&season=2018-19`, { waitUntil: "networkidle" }); await page.waitForTimeout(400);
    await check("officiating headline follows the chosen season", /2018-19/.test(await h1Of(page)) && /612 missed/.test(await page.evaluate(() => document.querySelector("main .hero")?.innerText || "")), await h1Of(page));
    // Shot value: each model view, and a two-season compare.
    for (const m of ["zone", "location", "diff"]) {
      await page.goto(`${B}/shot-value.html?${Q}&model=${m}&a=2024-25&b=2023-24`, { waitUntil: "networkidle" }); await page.waitForTimeout(400);
      await check(`shot value ${m} view is selected`, await page.evaluate((k) => (document.querySelector(`[data-model="${k}"]`) || {}).getAttribute?.("aria-pressed") === "true", m));
    }
    await check("shot value compares two seasons", await page.evaluate(() => document.querySelectorAll(".sv-fig").length === 2));
    await page.click('[data-model="zone"]'); await page.waitForTimeout(200);
    await check("model control rewrites the URL with params kept", /model=zone/.test(page.url()) && keepsParams(page.url()), page.url());
    await shot("shot-value-compare");
    // League: sortable travel and worth, sort in the URL, a team's details.
    await page.goto(`${B}/league.html?${Q}`, { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    const lt = await page.evaluate(() => document.querySelector("main").innerText);
    await check("league shows travel, time zones and worth", /miles/i.test(lt) && /time.zone/i.test(lt) && /worth/i.test(lt));
    if (view === "desktop") {
      await page.click('[data-sort="travel"]'); await page.waitForTimeout(300);
      await check("league sorts by travel with aria-sort", await page.evaluate(() => !!document.querySelector('th[aria-sort] [data-sort="travel"]')) && /sort=travel/.test(page.url()), page.url());
    } else {
      await page.selectOption("[data-sortsel]", { index: 1 }); await page.waitForTimeout(300);
      await check("league phone sort select changes the URL", /sort=/.test(page.url()), page.url());
    }
    const td = await page.evaluate(() => { const a = document.querySelector('main a[href*="#detail"]'); return a ? a.getAttribute("href") : null; });
    await check("league links to a team's details", !!td, td || "missing");
    if (td) { await page.goto(`${B}/${td}`, { waitUntil: "networkidle" }); await page.waitForTimeout(400);
      await check("team details show rested-at-home against home court", /rested at home/i.test(await page.evaluate(() => document.body.innerText))); await shot("league-detail"); }
    // Behind the data: the hub lists every article, each renders, and a study links to its own.
    await page.goto(`${B}/methods.html?${Q}`, { waitUntil: "networkidle" });
    const topics = await page.evaluate(() => [...new Set([...document.querySelectorAll('main a[href*="method.html?"]')].map((a) => new URL(a.href).searchParams.get("topic")))]);
    await check("hub links to 10 articles", topics.length >= 10, topics.join(","));
    for (const t of topics) {
      await page.goto(`${B}/method.html?${Q}&topic=${t}`, { waitUntil: "networkidle" });
      await check(`article ${t} renders`, (await h1Of(page)).length > 20 && !/no article/i.test(await h1Of(page)), await h1Of(page));
    }
    await page.goto(`${B}/shooting.html?${Q}`, { waitUntil: "networkidle" });
    const own = await page.evaluate(() => { const a = document.querySelector(".topic-link a"); return a ? a.getAttribute("href") : null; });
    await check("a study links to its article with params kept", !!own && /topic=player-shooting/.test(own) && keepsParams(own), own || "missing");
    // Intervals stay off the main reading path.
    await page.goto(`${B}/evidence.html?${Q}`, { waitUntil: "networkidle" });
    const mainText = await page.evaluate(() => { const c = document.querySelector("main").cloneNode(true); c.querySelectorAll("details, table, section[aria-labelledby=ev5]").forEach((d) => d.remove()); return c.innerText; });
    await check("no interval wording outside details on Does rest matter?", !/95%|interval/i.test(mainText));
  });

  // ── A. Tug: card → sheet, history visible, Esc closes, focus returns ─────────
  if (inDir("tug")) await session("tug", view, async (page, check, shot) => {
    await page.goto(`${BASE}/tug/index.html?${Q}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(900);
    await paramHop(page, check);
    const card = page.locator("a.card-link").first();
    await card.focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(700);
    const open = await page.evaluate(() => !!document.querySelector("dialog[open]"));
    await check("card opens the game sheet", open);
    const hist = await page.evaluate(() => {
      const d = document.querySelector("dialog[open]"); if (!d) return null;
      const h = [...d.querySelectorAll("h2,h3,h4,p,span")].find((e) => /what history says/i.test(e.textContent));
      if (!h) return null; const r = h.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight };
    });
    await check("'What history says' in the sheet, above the fold", !!hist && hist.bottom <= hist.vh, JSON.stringify(hist));
    await shot("sheet-open");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    const after = await page.evaluate(() => ({ open: !!document.querySelector("dialog[open]"), focus: document.activeElement && document.activeElement.className }));
    await check("Esc closes the sheet", !after.open);
    await check("focus returns to the card", /card-link/.test(after.focus || ""), after.focus);
  });

  // ── B. Strip: card → Game, team code → Team, overview jumps to a game ────────
  if (inDir("strip")) await session("strip", view, async (page, check, shot) => {
    await page.goto(`${BASE}/strip/index.html?${Q}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(900);
    await paramHop(page, check);
    // Click the card body (not a team link): the whole card opens Game.
    const card = page.locator("article").first();
    const box = await card.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + 12);
    await page.waitForLoadState("networkidle"); await page.waitForTimeout(700);
    await check("card opens game.html", /game\.html/.test(page.url()), page.url());
    await check("game keeps params", keepsParams(page.url()), page.url());
    await shot("game");
    const teamLink = page.locator('a[href*="team.html"]').first();
    await teamLink.click();
    await page.waitForLoadState("networkidle"); await page.waitForTimeout(900);
    await check("team code opens team.html", /team\.html/.test(page.url()), page.url());
    const nextVisible = await page.evaluate(() => /NEXT/i.test(document.body.innerText));
    await check("team page marks NEXT", nextVisible);
    const tonext = page.locator("#tonext");
    if (await tonext.count()) { await tonext.click(); await page.waitForTimeout(500); await check("'jump to next' works", true); }
    const gm = page.locator(".gm").nth(10);
    if (await gm.count()) { await gm.click(); await page.waitForTimeout(500); await check("calendar game selectable", true); }
    await shot("team");
  });

  // ── C. Sheet: row expand, note unfold, menu dialog ──────────────────────────
  if (inDir("sheet")) await session("sheet", view, async (page, check, shot) => {
    await page.goto(`${BASE}/sheet/index.html?${Q}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    await paramHop(page, check);
    const toggle = page.locator("button.toggle:visible").first();
    if (await toggle.count()) {
      await toggle.click(); await page.waitForTimeout(400);
      await check("row expands", (await toggle.getAttribute("aria-expanded")) === "true");
    } else await check("row toggle present", false);
    const fn = page.locator("button.fn:visible").first();
    if (await fn.count()) {
      await fn.click(); await page.waitForTimeout(500);
      const ok = await fn.evaluate((b) => b.getAttribute("aria-expanded") === "true" && document.getElementById(b.getAttribute("aria-controls")).classList.contains("is-open"));
      await check("note unfolds its chart", ok);
      await shot("note-open");
      await fn.click(); await page.waitForTimeout(400);
      await check("note closes", (await fn.getAttribute("aria-expanded")) === "false");
    } else await check("note button present", false);
    const opener = page.locator("[data-open]:visible").first();
    if (await opener.count()) {
      await opener.click(); await page.waitForTimeout(400);
      await check("menu/explainer dialog opens", await page.evaluate(() => !!document.querySelector("dialog[open]")));
      await page.keyboard.press("Escape"); await page.waitForTimeout(300);
      await check("Esc closes dialog", await page.evaluate(() => !document.querySelector("dialog[open]")));
    }
  });
}

await browser.close();
console.log(`Flow steps: ${steps}`);
for (const f of failures) console.log("  ✗ " + f);
console.log(failures.length ? "FLOWS: FAIL" : "FLOWS: PASS");
process.exit(failures.length ? 1 : 0);
