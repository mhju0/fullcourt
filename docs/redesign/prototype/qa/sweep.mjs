// The 320 px / 200% text sweep: every screen and state, phone and zoomed, checked for overflow and clipped text.
// Usage (from repo root, with qa/serve.py running): ~/.agents/bin/heavy browser -- node docs/redesign/prototype/qa/sweep.mjs
import { chromium } from "@playwright/test";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url));
import { readFileSync, mkdirSync } from "node:fs";
const B = `${process.env.QA_BASE || "http://127.0.0.1:8790"}/b2-strip/`;
const OUT = join(HERE, "shots", "sweep") + "/"; mkdirSync(OUT, { recursive: true });
const screens = JSON.parse(readFileSync(join(HERE, "..", "b2-strip", "screens.json"), "utf8"));
const urls = [];
for (const s of screens) for (const st of ["empty", "first"]) urls.push([`${s}.html?state=${st}`, "phone"]);
for (const st of ["thin", "rich"]) for (const extra of ["index.html?date=2027-01-10", "index.html?date=2027-01-20", "index.html?date=2026-12-10", "index.html?date=2026-12-24", "index.html?date=2027-06-01", "game.html?date=2027-01-10", "shooting.html?player=Jalen%20Brunson", "shooting.html?player=Nobody", "team.html?team=XXX", "game.html?id=999", "shot-value.html"])
  for (const dev of ["phone", "zoom"]) urls.push([`${extra}${extra.includes("?") ? "&" : "?"}state=${st}&theme=${dev === "zoom" ? "dark" : "light"}`, dev]);
for (const st of ["empty", "first", "thin", "rich"]) for (const extra of ["officiating.html?season=2026-27", "officiating.html?season=2014-15", "officiating.html?season=2017-18&game=0021701225", "officiating.html?game=nope", "officiating.html?season=2019-20&team=LAL", "league.html?sort=rah&dir=desc", "league.html?team=BOS#detail", "league.html?season=2019-20", "shot-value.html?model=diff&a=2015-16&b=2025-26", "shot-value.html?a=1990-91", "shooting.html?pos=C&vol=150&sort=gain", "shooting.html?q=zzzz", "shooting.html?player=Steven%20Smith%20(1996-97%20to%202004-05)"])
  urls.push([`${extra.replace("#detail", "")}${extra.includes("?") ? "&" : "?"}state=${st}`, st === "thin" ? "zoom" : "phone"]);
for (const t of ["rest-advantage", "schedule-edge", "time-zones", "player-shooting", "shot-value", "availability", "playoffs", "officiating", "referees", "data-and-limits", "nope", "playoff-predictions"]) for (const st of ["rich", "empty"]) urls.push([`method.html?topic=${t}&state=${st}`, st === "empty" ? "zoom" : "phone"]);
const b = await chromium.launch(); const bad = []; let n = 0;
for (const [u, dev] of urls) {
  const ctx = await b.newContext({ viewport: dev === "zoom" ? { width: 320, height: 700 } : { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 120))); p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 120)));
  await p.goto(B + u, { waitUntil: "networkidle" }); if (dev === "zoom") await p.addStyleTag({ content: "html{font-size:200% !important}" });
  await p.waitForTimeout(400);
  const r = await p.evaluate(() => ({ h1: document.querySelectorAll("h1").length, t: (document.querySelector("h1") || {}).innerText || "", ov: document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth, raw: (document.body.innerText.match(/\b(NaN|undefined)\b|: null\b/g) || []).length }));
  n++; if (errs.length || r.h1 !== 1 || r.ov > 1 || r.raw) bad.push(`${dev} ${u}: ${JSON.stringify(r)} ${errs.join(" | ")}`);
  if (/date=|player=|empty|first/.test(u) && n % 3 === 0) await p.screenshot({ path: OUT + u.replace(/[^a-z0-9]+/gi, "_") + "_" + dev + ".png" });
  console.log(dev.padEnd(5), u.padEnd(60), "→", r.t.slice(0, 90));
  await ctx.close();
}
console.log(`SWEEP ${n} views, ${bad.length} bad`); bad.forEach((x) => console.log("  ✗ " + x)); await b.close();
