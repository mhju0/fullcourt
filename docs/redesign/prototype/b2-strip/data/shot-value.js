/* b2-strip data for the Shot value page. Illustrative only: every figure is drawn by the functions below from a fixed
   formula and a fixed hash, so the same season gives the same map on every load. Nothing here is random and nothing is real.
   Names mirror the real page (src/components/shot-quality-content.tsx): "Zone average" is model baseline-zone-v1, "Location model" is gbm-v1. */
window.B2DATA = Object.assign(window.B2DATA || {}, {
  shotValue: {
    source: "illustrative",
    firstListed: 1985,       // the season picker starts here, as the real one does (NBA_SEASONS)
    firstCoordinates: 1996,  // shot coordinates begin in 1996-97 (real: "Shot-location coordinates begin in 1996-97.")
    firstPartialModels: 2014, // 2014-15 to 2017-18: the location model misses sparse squares (comparison incomplete)
    firstFullModels: 2018,    // 2018-19 on: both models cover every square
    models: {
      zone: { id: "baseline-zone-v1", label: "Zone average" },
      location: { id: "gbm-v1", label: "Location model" },
    },
  },
});

(function () {
  "use strict";
  const SV = window.B2DATA.shotValue;

  // ── The half court: one source of truth for every court on the site. Feet, x across (basket at 0), y toward half court (basket at 0).
  // Real NBA geometry: 50 ft wide, 47 ft from baseline to half court, hoop centre 5.25 ft from the baseline, backboard 4 ft from it.
  const G = { width: 50, depth: 47, hoopFromBaseline: 5.25, backboardFromBaseline: 4, backboardWidth: 6, rimRadius: 0.75,
    threeRadius: 23.75, cornerX: 22, laneWidth: 16, laneLength: 19, ftRadius: 6, raRadius: 4 };
  G.baseY = -G.hoopFromBaseline;                                      // -5.25
  G.boardY = -(G.hoopFromBaseline - G.backboardFromBaseline);         // -1.25
  G.ftY = G.laneLength - G.hoopFromBaseline;                          // 13.75
  G.breakY = Math.sqrt(G.threeRadius * G.threeRadius - G.cornerX * G.cornerX); // 8.95: where the corner line meets the arc
  const f = (n) => (Math.round(n * 1000) / 1000).toString();
  // Court lines and zone regions as SVG path strings. `top` is how many feet above the basket the picture reaches (the top edge is open).
  // Baseline is at the bottom; svg y = top - court y.
  function court(top) {
    const sy = (y) => top - y, hw = G.width / 2, lw = G.laneWidth / 2, ra = G.raRadius, R = G.threeRadius, cx = G.cornerX;
    const base = sy(G.baseY), ft = sy(G.ftY), bk = sy(G.boardY), br = sy(G.breakY), h = sy(0);
    const raOpen = `M${-ra} ${f(bk)}V${f(h)}A${ra} ${ra} 0 0 1 ${ra} ${f(h)}V${f(bk)}`;
    const insideArc = `M${-cx} ${f(base)}V${f(br)}A${R} ${R} 0 0 1 ${cx} ${f(br)}V${f(base)}Z`;
    const lane = `M${-lw} ${f(base)}V${f(ft)}H${lw}V${f(base)}Z`;
    return {
      top, sy, base, hoop: h, hw, strip: 7.4, // strip: feet of room under the baseline for leader labels
      lines: `<path d="M${-hw} 0V${f(base)}H${hw}V0"/><path d="${lane.replace("Z", "")}"/>`
        + `<path d="M${-G.ftRadius} ${f(ft)}A${G.ftRadius} ${G.ftRadius} 0 0 1 ${G.ftRadius} ${f(ft)}"/><path class="dash" d="M${-G.ftRadius} ${f(ft)}A${G.ftRadius} ${G.ftRadius} 0 0 0 ${G.ftRadius} ${f(ft)}"/>`
        + `<path d="${raOpen}"/><path d="M${-G.backboardWidth / 2} ${f(bk)}H${G.backboardWidth / 2}M0 ${f(bk)}V${f(h + G.rimRadius)}"/><circle cx="0" cy="${f(h)}" r="${G.rimRadius}"/>`
        + `<path d="M${-cx} ${f(base)}V${f(br)}A${R} ${R} 0 0 1 ${cx} ${f(br)}V${f(base)}"/>`,
      regions: {
        rim: raOpen + "Z",
        paint: lane + raOpen + "Z",                       // draw with fill-rule evenodd: lane minus the restricted area
        mid: insideArc + lane,                            // evenodd: inside the arc, outside the lane
        above: `M${-hw} 0H${hw}V${f(br)}H${cx}A${R} ${R} 0 0 0 ${-cx} ${f(br)}H${-hw}Z`,
        cornerL: `M${-hw} ${f(br)}H${-cx}V${f(base)}H${-hw}Z`,
        cornerR: `M${cx} ${f(br)}H${hw}V${f(base)}H${cx}Z`,
      },
    };
  }
  const startYear = (season) => parseInt(season.slice(0, 4), 10);
  const seasonLabel = (y) => y + "-" + String(y + 1).slice(2);

  // Deterministic hash to [0, 1): integer mixing, no Math.random.
  function hash(a, b, c) {
    let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = h ^ (h >>> 16);
    return (h >>> 0) / 4294967296;
  }

  // Five zones, the same ones the Shot value page already names. Coordinates are the centre of a one-foot square, in feet from the basket.
  function zoneOf(x, y) {
    const r = Math.hypot(x, y);
    if (r < 4) return "rim";
    if (Math.abs(x) >= 22 && y < 9) return "corner";
    if (r > 23.75) return "arc";
    if (Math.abs(x) <= 8 && y <= 13.75) return "paint";
    return "mid";
  }

  // How much of this season's shot map exists, and which models cover it. Pass the latest published season and whether its models are ready.
  function status(season, latest, latestHasModels) {
    const y = startYear(season);
    if (y < SV.firstCoordinates) return "none";
    if (season > latest) return "unpublished";
    if (season === latest && !latestHasModels) return "attempts";
    if (y >= SV.firstFullModels) return "full";
    if (y >= SV.firstPartialModels) return "partial";
    return "attempts";
  }

  // The shot value surface: expected effective field goal rate at a spot, from court coordinates. Rim is highest, long twos lowest, corner threes high.
  function surface(x, y, t) {
    const r = Math.hypot(x, y);
    let v;
    if (Math.abs(x) >= 22 && y < 9) v = 0.575;
    else if (r > 23.75) v = 0.535 - 0.0045 * (r - 23.75) + 0.012 * Math.cos(Math.atan2(x, y) * 2);
    else v = 0.405 + 0.255 * Math.exp(-r / 3.3) + (Math.abs(x) <= 8 && y <= 13.75 ? 0.03 : 0) - 0.003 * Math.max(0, r - 10) + 0.014 * Math.cos(Math.atan2(x, y) * 3);
    return Math.min(0.78, Math.max(0.25, v + 0.05 * t));
  }

  function density(x, y, t) {
    const r = Math.hypot(x, y), z = zoneOf(x, y), ang = Math.atan2(x, y);
    if (z === "rim") return 34 * Math.exp(-r / 2.4);
    if (z === "corner") return (2.2 + 4 * t) * (1 + 0.15 * Math.cos(ang * 4));
    if (z === "arc") return (0.6 + 3.2 * t) * Math.exp(-Math.pow(r - 25, 2) / 9) * (0.55 + 0.45 * Math.abs(Math.cos(ang * 2.2)));
    // Paint and mid-range: shrinking share as the league moves outward.
    return (2.6 - 1.2 * t) * Math.exp(-Math.pow(r - 8, 2) / 70) * (z === "paint" ? 1.15 : 0.85) + 0.35 * Math.exp(-r / 14);
  }

  const cache = {};
  // Cells for one season: { cellX, cellY, x, y, zone, fga, zoneEfg, locEfg }. zoneEfg/locEfg are null where that model has no estimate.
  function cells(season, ctx) {
    const key = season + "|" + ctx.latest + "|" + ctx.hasModels;
    if (cache[key]) return cache[key];
    const y0 = startYear(season), t = (y0 - 1996) / 30, out = [];
    const raw = [];
    for (let cy = -4; cy <= 29; cy++) for (let cx = -25; cx <= 24; cx++) {
      const x = cx + 0.5, y = cy + 0.5;
      if (Math.hypot(x, y) > 33 || y > 29.5) continue;
      if (Math.abs(x) < G.backboardWidth / 2 && y < G.boardY) continue; // nobody shoots from behind the backboard
      const d = density(x, y, t) * (0.78 + 0.44 * hash(cx, cy, y0));
      raw.push({ cellX: cx, cellY: cy, x, y, zone: zoneOf(x, y), d });
    }
    const sum = raw.reduce((a, c) => a + c.d, 0);
    const season_total = (170000 + 45000 * t) * (season === "2019-20" ? 0.84 : season === "2020-21" ? 0.92 : 1) * (season === ctx.latest && !ctx.hasModels ? 0.27 : 1);
    for (const c of raw) {
      const fga = Math.round((c.d / sum) * season_total);
      if (fga < 1) continue;
      out.push({ cellX: c.cellX, cellY: c.cellY, x: c.x, y: c.y, zone: c.zone, fga, loc: surface(c.x, c.y, t) });
    }
    // Zone average: the attempt-weighted mean of the surface inside each zone, nudged by a fixed per-season, per-zone offset.
    const acc = {};
    for (const c of out) { const a = acc[c.zone] || (acc[c.zone] = { w: 0, s: 0 }); a.w += c.fga; a.s += c.fga * c.loc; }
    const zoneVal = {};
    for (const k in acc) zoneVal[k] = acc[k].s / acc[k].w + (hash(y0, k.length * 7 + k.charCodeAt(0), 3) - 0.5) * 0.012;
    const st = status(season, ctx.latest, ctx.hasModels);
    for (const c of out) {
      c.zoneEfg = st === "attempts" ? null : zoneVal[c.zone];
      c.locEfg = st === "attempts" ? null : st === "partial" && c.fga < 4 ? null : c.loc;
      delete c.loc;
    }
    return (cache[key] = out);
  }

  window.B2DATA.shotValueFns = { source: "illustrative", seasonLabel, startYear, zoneOf, status, cells };
  window.B2DATA.shotCourt = { source: "illustrative", geometry: G, court };

  // Points a shot by zone (2 x the zone-average eFG%) for one season, or null before a model exists.
  function zonePts(season, ctx) {
    const cs = cells(season, ctx), acc = {};
    for (const c of cs) { if (c.zoneEfg == null) return null; const a = acc[c.zone] || (acc[c.zone] = { w: 0, s: 0 }); a.w += c.fga; a.s += c.fga * c.zoneEfg * 2; }
    const out = {}; for (const k in acc) out[k] = acc[k].s / acc[k].w;
    return out;
  }
  // Small half court for the studies hub tile. Returns an SVG string; shades the five zones, labels the corner three and mid-range
  // with their sample values (points a shot, zone average). Self-contained: its own colours and type, light and dark.
  function svMiniCourt(opts) {
    const width = Math.round((opts && opts.width) || 330), season = (opts && opts.season) || null;
    const B = window.B2, sv = (B && B.S && B.S.shotValue) || { season: "2025-26", modelReady: true };
    const ctx = { latest: sv.season, hasModels: sv.modelReady }, label = season || sv.season;
    const pts = zonePts(label, ctx), C = court(27), sy = C.sy, ZN = { rim: "the rim", paint: "the paint", mid: "mid-range", corner: "corner threes", arc: "threes above the break" };
    const vw = 50.8, vh = C.base + C.strip + 0.3, ratio = vh / vw;
    const vals = pts ? Object.values(pts) : [], lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    const op = (k) => (pts ? 0.14 + 0.86 * ((pts[k] - lo) / Math.max(1e-6, hi - lo)) : 0.1).toFixed(2);
    const R = C.regions, fills = [["above", "arc"], ["cornerL", "corner"], ["cornerR", "corner"], ["mid", "mid"], ["paint", "paint"], ["rim", "rim"]];
    const eo = { mid: 1, paint: 1 };
    const shade = fills.map(([r, k]) => `<path d="${R[r]}" fill-rule="${eo[r] ? "evenodd" : "nonzero"}" fill-opacity="${op(k)}" class="a"/>`).join("");
    const v1 = (k) => (pts ? pts[k].toFixed(1) : "—");
    const midY = sy(5.2) - 0.25, cornerX = -23.5, stripY = C.base + 4.4;
    const text = `<text class="v" x="15" y="${f(midY)}" text-anchor="middle">${v1("mid")}</text><text class="n" x="15" y="${f(midY + 2.3)}" text-anchor="middle">Mid-range</text>`
      + `<path class="ld" d="M${cornerX} ${f(sy(3))}V${f(C.base + 2.2)}"/><circle class="dot" cx="${cornerX}" cy="${f(sy(3))}" r="0.55"/>`
      + `<text class="v" x="-24.6" y="${f(stripY)}">${v1("corner")}</text><text class="n" x="-24.6" y="${f(stripY + 2.3)}">Corner 3</text>`
      + `<text class="n" x="24.6" y="${f(stripY)}" text-anchor="end">points a shot,</text><text class="n" x="24.6" y="${f(stripY + 2.3)}" text-anchor="end">zone average</text>`;
    const aria = pts ? `Half-court sample map, ${label}, shaded by points a shot, zone average. Corner threes ${v1("corner")}, mid-range ${v1("mid")}, at the rim ${v1("rim")}, in the paint ${v1("paint")}, threes above the break ${v1("arc")}. Illustrative sample data.`
      : `Half-court sample map, ${label}. Shot locations only; no value yet. Illustrative sample data.`;
    const css = `.svm{display:block;max-width:100%;height:auto;--m-a:#3657c9}:root[data-theme="dark"] .svm{--m-a:#8ea3ff}`
      + `.svm .a{fill:var(--m-a);stroke:none}.svm .l{fill:none;stroke:var(--rule-strong,#77837b);stroke-width:1}.svm .l .dash{stroke-dasharray:3 3}`
      + `.svm path,.svm line,.svm circle{vector-effect:non-scaling-stroke}.svm .ld{fill:none;stroke:var(--ink,#121815);stroke-width:1}.svm .dot{fill:var(--ink,#121815);stroke:none}`
      + `.svm text{fill:var(--ink,#121815);paint-order:stroke;stroke:var(--surface,#fff);stroke-width:.7px;stroke-linejoin:round}`
      + `.svm .v{font:700 2.4px var(--mono,ui-monospace,Menlo,monospace)}.svm .n{font:500 1.9px var(--sans,system-ui,Arial,sans-serif)}.svm .n{fill:var(--ink-2,#4a554f)}`;
    return `<svg class="svm" xmlns="http://www.w3.org/2000/svg" viewBox="-25.4 -0.3 ${vw} ${f(vh)}" width="${width}" height="${Math.round(width * ratio)}" style="width:${width}px" role="img" aria-label="${aria.replace(/"/g, "&quot;")}" focusable="false"><style>${css}</style>`
      + `${shade}<g class="l">${C.lines}</g>${text}</svg>`;
  }
  Object.assign(window.B2DATA, { svMiniCourt });
})();
