// Self-test: every synthesised strip must agree with its FatigueInfo, in both directions.
const fs = require("fs"), path = require("path"), vm = require("vm");
const { synth, derive } = require("../synth.js");
const src = fs.readFileSync(path.join(__dirname, "../../data.js"), "utf8");
let bad = 0, n = 0, inexact = 0;
for (const state of ["rich", "thin", "empty", "first"]) {
  const win = {}; const ctx = { window: win, location: { search: "?state=" + state }, URLSearchParams };
  vm.runInNewContext(src, ctx);
  const S = win.FC.state();
  for (const g of S.slate.concat(S.lastNight)) for (const side of ["home", "away"]) {
    const f = g[side + "Fatigue"], s = synth(f, g.id + side);
    if (!f) { if (s !== null) { bad++; console.log("null fatigue drew a strip", g.id); } continue; }
    n++;
    if (f.daysRest == null) { if (!s.opener || s.days.length) { bad++; console.log("opener has dots", g.id); } continue; }
    if (!s.exact) inexact++;
    const mask = s.days.reduce((m, d) => m | (1 << (d - 1)), 0), v = derive(mask);
    const want = { games: f.gamesInLast7Days, daysRest: f.daysRest, isBackToBack: f.isBackToBack, is3In4: f.is3In4, is4In6: f.is4In6 };
    for (const k of Object.keys(want)) if (v[k] !== want[k]) { bad++; console.log(state, g.id, side, k, "want", want[k], "drew", v[k], s.days); }
    if (s.days.some((d) => d < 1 || d > 7)) { bad++; console.log("day outside window"); }
  }
}
console.log(`synth: ${n} strips, ${inexact} inexact, ${bad} contradictions`);
process.exit(bad ? 1 : 0);
