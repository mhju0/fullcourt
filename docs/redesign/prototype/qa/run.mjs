// FullCourt redesign QA: captures + invariants for every prototype direction.
// Usage (from repo root): ~/.agents/bin/heavy browser -- node docs/redesign/prototype/qa/run.mjs [dir ...]
// Env: QA_BASE (default http://127.0.0.1:8790), QA_DIRS (comma list; default b2-strip)
// Exit 0 and "QA: PASS" only if every check passes. Report: qa/report.json; shots: qa/shots/.
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE || "http://127.0.0.1:8790";
const DIRS = process.argv.slice(2).length ? process.argv.slice(2) : (process.env.QA_DIRS || "b2-strip").split(",");
const SCREENS = ["index", "game", "team", "league", "evidence", "studies", "shooting"];
// A direction may list its own screens in <dir>/screens.json (b2-strip covers the whole site).
const ONLY = process.env.QA_SCREENS ? process.env.QA_SCREENS.split(",") : null; // e.g. QA_SCREENS=index,game
const screensFor = (dir) => { const f = join(HERE, "..", dir, "screens.json"); const all = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : SCREENS; return ONLY ? all.filter((x) => ONLY.includes(x)) : all; };
const DEVICES = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 }, zoom320: { width: 320, height: 700 } };
const SHOTS = join(HERE, "shots");
// Clear only the directions being checked, so builders can run their own folder without wiping others.
import { readdirSync } from "node:fs";
if (existsSync(SHOTS)) for (const g of readdirSync(SHOTS)) for (const f of readdirSync(join(SHOTS, g))) if (DIRS.some((d) => f.startsWith(d + "-") && (!ONLY || ONLY.some((sc) => f.startsWith(`${d}-${sc}-`))))) rmSync(join(SHOTS, g, f));

// ── The matrix ────────────────────────────────────────────────────────────────
const jobs = [];
for (const dir of DIRS) {
  for (const screen of screensFor(dir)) {
    for (const device of ["phone", "desktop"]) for (const theme of ["light", "dark"]) {
      jobs.push({ group: "core", dir, screen, device, theme, state: "rich", axe: true });
      jobs.push({ group: "thin", dir, screen, device, theme, state: "thin", axe: device === "phone" && theme === "dark" });
    }
    jobs.push({ group: "zoom320", dir, screen, device: "zoom320", theme: "light", state: "rich", zoom: true });
    jobs.push({ group: "zoom320", dir, screen, device: "zoom320", theme: "dark", state: "thin", zoom: true });
  }
  if (screensFor(dir).includes("index")) for (const state of ["empty", "first"]) for (const theme of ["light", "dark"]) for (const device of ["phone", "desktop"])
    jobs.push({ group: "states", dir, screen: "index", device, theme, state, axe: device === "phone" });
  if (screensFor(dir).includes("index")) jobs.push({ group: "states", dir, screen: "index", device: "phone", theme: "light", state: "rich", visit: "first" });
  for (const screen of ["index", "game", "team"].filter((x) => screensFor(dir).includes(x))) jobs.push({ group: "motion", dir, screen, device: "phone", theme: "light", state: "rich", reduced: true });
}

// ── Checks run in the page ────────────────────────────────────────────────────
async function inPageChecks(page) {
  return page.evaluate(() => {
    const out = {};
    const se = document.scrollingElement;
    out.overflowPx = Math.max(0, se.scrollWidth - se.clientWidth);
    const text = document.body.innerText;
    out.badText = (text.match(/\b(NaN|undefined|null|\[object Object\])\b/g) || []).slice(0, 5);
    out.sampleLabel = /sample data/i.test(text);
    out.h1 = document.querySelectorAll("h1").length;
    out.main = !!document.querySelector("main, [role=main]");
    // Win-probability language must never appear.
    out.probability = (text.match(/\b(win probability|chance to win|odds of|odds are|% to win|% chance|favorite to win|favou?red to win|pick:|our pick|projected winner)/gi) || []).slice(0, 3);
    // Tap targets ≥ 44×44 for visible interactive elements (inline links inside running text exempt).
    const small = [];
    const sel = "a[href], button, select, summary, input:not([type=hidden]), [role=button], [role=tab], [role=link], [tabindex]:not([tabindex='-1'])";
    for (const el of document.querySelectorAll(sel)) {
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || el.closest("[hidden],[inert],[aria-hidden=true]")) continue;
      let r = el.getBoundingClientRect();
      if (el.matches("input[type=radio], input[type=checkbox]") && (cs.opacity === "0" || r.width < 4)) {
        const l = el.closest("label"); if (!l) continue; r = l.getBoundingClientRect();
      }
      if (r.width === 0 && r.height === 0) continue;
      if (el.matches("a") && cs.display === "inline") {
        const p = el.parentElement; const own = p ? p.innerText.replace(el.innerText, "").trim() : "";
        if (own.length > 0) continue;
      }
      if (el.matches(".skip-link, [class*=skip]") ) continue;
      el.scrollIntoView({ block: "center", inline: "nearest" });
      r = el.getBoundingClientRect();
      if (r.width < 43.5 || r.height < 43.5) {
        // The visible box may be small while a pseudo-element extends the hit area: probe the real tap area.
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const hits = [[-21.5, 0], [21.5, 0], [0, -21.5], [0, 21.5]].every(([dx, dy]) => {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true; // off-screen probe: can't judge, don't fail
          const hit = document.elementFromPoint(x, y);
          return !!hit && (hit === el || el.contains(hit));
        });
        if (hits) continue;
        small.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""} "${(el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    scrollTo(0, 0);
    out.smallTargets = small.slice(0, 8); out.smallTargetCount = small.length;
    out.skipLink = !!document.querySelector("a[href^='#']") && /skip/i.test([...document.querySelectorAll("a[href^='#']")].map((a) => a.textContent).join(" "));
    // Long-running animations under reduced motion.
    out.longAnimations = document.getAnimations().filter((a) => {
      const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
      return a.playState === "running" && t && (t.duration === Infinity || t.duration > 200 || t.iterations === Infinity);
    }).length;
    return out;
  });
}

// ── Runner ────────────────────────────────────────────────────────────────────
const browser = await chromium.launch();
const failures = [];
const results = [];
const fail = (job, msg) => failures.push(Object.assign(new String(`${job.dir}/${job.screen} [${job.group} ${job.device} ${job.theme} ${job.state}${job.visit ? " visit" : ""}${job.reduced ? " reduced" : ""}] ${msg}`), { job }));

async function run(job) {
  const ctx = await browser.newContext({ viewport: DEVICES[job.device], deviceScaleFactor: job.device === "desktop" ? 1 : 2, reducedMotion: job.reduced ? "reduce" : "no-preference", colorScheme: job.theme });
  const page = await ctx.newPage();
  const errors = [];
  const external = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
  page.on("request", (r) => { const u = r.url(); if (!u.startsWith(BASE) && !u.startsWith("data:") && !u.startsWith("blob:") && !u.startsWith("about:")) external.push(u); });
  page.on("requestfailed", (r) => { if (!r.url().endsWith("favicon.ico")) errors.push(`request failed ${r.url()}`); });
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().endsWith("favicon.ico")) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  const p = new URLSearchParams({ theme: job.theme, state: job.state });
  if (job.visit) p.set("visit", "first");
  const url = `${BASE}/${job.dir}/${job.screen}.html?${p}`;
  const res = { ...job, url };
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 20000 });
    if (job.zoom) await page.addStyleTag({ content: "html{font-size:200% !important}" });
    await page.waitForTimeout(job.reduced ? 300 : 1400);
    const shot = join(SHOTS, job.group, `${job.dir}-${job.screen}-${job.device}-${job.theme}-${job.state}${job.visit ? "-visit" : ""}${job.reduced ? "-reduced" : ""}.png`);
    mkdirSync(dirname(shot), { recursive: true });
    await page.screenshot({ path: shot, fullPage: job.group !== "core" || job.device === "phone" });
    res.shot = shot;
    const c = await inPageChecks(page);
    Object.assign(res, c, { errors, external });
    if (errors.length) fail(job, `console/page errors: ${errors.slice(0, 3).join(" | ")}`);
    if (external.length) fail(job, `external requests: ${external.slice(0, 2).join(", ")}`);
    if (c.overflowPx > 1) fail(job, `horizontal overflow ${c.overflowPx}px`);
    if (c.badText.length) fail(job, `raw values in text: ${c.badText.join(", ")}`);
    if (c.probability.length) fail(job, `probability language: ${c.probability.join(", ")}`);
    if (!c.sampleLabel) fail(job, "no 'Sample data' label");
    if (c.h1 !== 1) fail(job, `h1 count ${c.h1}`);
    if (!c.main) fail(job, "no main landmark");
    if (!c.skipLink) fail(job, "no skip link");
    if (!job.zoom && c.smallTargetCount) fail(job, `${c.smallTargetCount} tap targets < 44px: ${c.smallTargets.slice(0, 3).join("; ")}`);
    if (job.reduced && c.longAnimations) fail(job, `${c.longAnimations} long animations running under reduced motion`);
    if (job.axe) {
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      res.axe = bad.map((v) => ({ id: v.id, n: v.nodes.length, sample: v.nodes[0] && v.nodes[0].target.join(" ") }));
      for (const v of res.axe) fail(job, `axe ${v.id} ×${v.n} (${v.sample})`);
    }
  } catch (e) {
    fail(job, `exception: ${String(e).slice(0, 200)}`);
  }
  results.push(res);
  await ctx.close();
}

const runOnce = run;
async function runWithRetry(job) {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) for (let i = failures.length - 1; i >= 0; i--) if (failures[i].job === job) failures.splice(i, 1);
    await runOnce(job);
    if (!failures.some((f) => f.job === job && /request failed|ERR_/.test(String(f)))) break;
  }
}
const queue = [...jobs];
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await runWithRetry(queue.shift()); }));
await browser.close();

writeFileSync(join(HERE, DIRS.length === 3 ? "report.json" : `report-${DIRS.join("-")}${ONLY ? "-" + ONLY.join("-") : ""}.json`), JSON.stringify({ base: BASE, dirs: DIRS, jobs: jobs.length, failures: failures.map(String), results }, null, 2));
const byDir = Object.fromEntries(DIRS.map((d) => [d, failures.filter((f) => String(f).startsWith(d + "/")).length]));
console.log(`QA jobs: ${jobs.length} · failures by direction: ${JSON.stringify(byDir)}`);
for (const f of failures.slice(0, 60)) console.log("  ✗ " + String(f).replace(/\s+/g, " "));
if (failures.length > 60) console.log(`  … ${failures.length - 60} more in qa/report.json`);
console.log(failures.length ? "QA: FAIL" : "QA: PASS");
process.exit(failures.length ? 1 : 0);
