/* b2-strip page: shot-value (a half court, not a strip). Two models, their difference, two seasons.
   Model names and wording mirror src/components/shot-quality-content.tsx; every figure here is illustrative (data/shot-value.js). */
(function () {
  "use strict";
  const { S, esc, num, href, shell, explainer } = B2;
  const X = window.B2S;
  const V = window.B2DATA.shotValue, F = window.B2DATA.shotValueFns;

  const TOP = 34, C = window.B2DATA.shotCourt.court(TOP), sy = C.sy; // feet shown above the basket; geometry is shared with the hub's mini court
  const MODELS = [["zone", V.models.zone.label], ["location", V.models.location.label], ["diff", "Difference"]];
  const PHRASE = { rim: "shots at the rim", paint: "shots in the paint", mid: "mid-range shots", corner: "corner threes", arc: "threes above the break" };
  const PLACE = { rim: "at the rim", paint: "in the paint", mid: "in mid-range", corner: "in the corners", arc: "on threes above the break" };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const pct = (v) => (v * 100).toFixed(1) + "%";
  const pp = (v) => (Math.abs(v * 100) < 0.05 ? "0.0" : X.sgn(v * 100, 1)) + " pp";
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const quantile = (arr, p) => { if (!arr.length) return 0; const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))]; };
  const sum = (a, f) => a.reduce((t, c) => t + f(c), 0);

  function pageShotValue() {
    document.title = "Shot value · FullCourt";
    const sv = S.shotValue;
    const ctx = { latest: sv.season, hasModels: sv.modelReady };
    const Q = new URLSearchParams(location.search);
    const lastYear = 2026, years = [];
    for (let y = lastYear; y >= V.firstListed; y--) years.push(F.seasonLabel(y));
    const prev = (s) => { const y = F.startYear(s) - 1; return y >= V.firstListed ? F.seasonLabel(y) : null; };

    const st = { model: "zone", a: ctx.latest, b: null, show: "a", zone: null };
    const qm = Q.get("model");
    st.model = qm === "location" || qm === "gbm-v1" ? "location" : qm === "diff" ? "diff" : "zone";
    if (years.includes(Q.get("a"))) st.a = Q.get("a");
    st.b = years.includes(Q.get("b")) && Q.get("b") !== "none" ? Q.get("b") : null; // one map by default; "Compare with" opens the second
    if (st.b === st.a) st.b = null;

    // ── Numbers per season ─────────────────────────────────────────────────────────────────
    function season(label) {
      const status = F.status(label, ctx.latest, ctx.hasModels);
      const cells = status === "none" || status === "unpublished" ? [] : F.cells(label, ctx);
      const total = sum(cells, (c) => c.fga);
      const zones = {};
      for (const z of X.ZONES) {
        const zc = cells.filter((c) => c.zone === z.key), cov = zc.filter((c) => c.locEfg != null), w = sum(cov, (c) => c.fga), zw = sum(zc, (c) => c.fga);
        zones[z.key] = {
          fga: zw,
          zone: zc.length && zc[0].zoneEfg != null ? zc[0].zoneEfg : null,
          loc: w ? sum(cov, (c) => c.fga * c.locEfg) / w : null,
          diff: w ? sum(cov, (c) => c.fga * (c.locEfg - c.zoneEfg)) / w : null,
          partial: cov.length < zc.length && cov.length > 0,
        };
      }
      return { label, status, cells, total, zones, hasZone: status !== "attempts" && cells.length > 0, hasLoc: status === "full" || status === "partial" };
    }
    const dataFor = () => {
      const A = season(st.a), B = st.b ? season(st.b) : null;
      const shown = [A].concat(B ? [B] : []);
      const all = shown.flatMap((s) => s.cells);
      const vals = [];
      for (const c of all) { if (c.zoneEfg != null) vals.push(c.zoneEfg); if (c.locEfg != null) vals.push(c.locEfg); }
      const fgas = all.map((c) => c.fga), diffs = [], thr = Math.max(20, quantile(fgas, 0.4));
      for (const c of all) if (c.locEfg != null && c.zoneEfg != null && c.fga >= thr) diffs.push(Math.abs(c.locEfg - c.zoneEfg));
      const avg = (k) => { let w = 0, t = 0; for (const c of all) if (c[k] != null) { w += c.fga; t += c.fga * c[k]; } return w ? t / w : null; };
      const lo = quantile(vals, 0.05), hi = Math.max(quantile(vals, 0.95), lo + 1e-3);
      return { A, B, shown, avgZone: avg("zoneEfg"), avgLoc: avg("locEfg"), scaleFga: Math.max(1, quantile(fgas, 0.95)), lo, hi, divD: clamp(quantile(diffs, 0.7), 0.02, 0.15) };
    };

    // ── The court ──────────────────────────────────────────────────────────────────────────
    const LINES = `<g class="ct-lines">${C.lines}</g>`;
    const VB = `-25.4 -0.3 50.8 ${(C.base + C.strip + 0.6).toFixed(2)}`;
    const pts1 = (v) => (v * 2).toFixed(1);
    // One label per zone mark: value above name. Inside the court only where a zone is wide enough (mid-range wings, above the break);
    // the narrow zones (rim, paint, corners) hang below the baseline on a leader line to a dot in the zone.
    function labels(s, mode) {
      const zv = (k) => { const z = s.zones[k]; if (!s.hasZone) return null; const v = mode === "zone" ? z.zone : mode === "location" ? z.loc : z.diff; return v == null ? undefined : v; };
      const text = (k) => { const v = zv(k); return v === null ? "" : v === undefined ? "—" : mode === "diff" ? (Math.abs(v * 100) < 0.05 ? "0.0" : X.sgn(v * 100, 1)) : pts1(v); };
      let top = null, topV = -1;
      for (const z of X.ZONES) { const v = zv(z.key); if (v != null) { const m = mode === "diff" ? Math.abs(v) : v; if (m > topV) { topV = m; top = z.key; } } }
      const stripV = C.base + 4.4, stripN = C.base + 6.6;
      const lab = (k, name, x, vy, anchor) => {
        const t = text(k), hi = k === top && t !== "";
        const w = Math.max(3.4, t.length * 1.5 + 1.4), px = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w + 0.7 : x - 0.7;
        return `<g class="ct-lab${hi ? " hi" : ""}" data-zone="${k}">${hi ? `<rect class="pill" x="${px.toFixed(2)}" y="${(vy - 1.95).toFixed(2)}" width="${w.toFixed(2)}" height="2.6" rx="0.7"/>` : ""}${t ? `<text class="ct-v" x="${x}" y="${vy.toFixed(2)}" text-anchor="${anchor}">${t}</text>` : ""}<text class="ct-n" x="${x}" y="${(t ? vy + 2.3 : vy + 1.1).toFixed(2)}" text-anchor="${anchor}">${name}</text></g>`;
      };
      const lead = (x, y) => `<path class="ct-ld" d="M${x} ${y.toFixed(2)}V${(C.base + 2.2).toFixed(2)}"/><circle class="ct-dot2" cx="${x}" cy="${y.toFixed(2)}" r="0.55"/>`;
      const midY = sy(5.2) - 0.25, arcY = sy(29) - 0.25;
      return lab("mid", "Mid-range", -15, midY, "middle") + lab("mid", "Mid-range", 15, midY, "middle") + lab("arc", "Threes above the break", 0, arcY, "middle")
        + lead(-23.5, sy(3)) + lab("corner", "Corner 3", -24.6, stripV, "start")
        + lead(23.5, sy(3)) + lab("corner", "Corner 3", 24.6, stripV, "end")
        + lead(-6.2, sy(6.5)) + lab("paint", "Paint", -6.2, stripV, "middle")
        + lead(3.5, sy(0.5)) + lab("rim", "At the rim", 5.5, stripV, "middle");
    }
    function courtSvg(s, d, mode) {
      let g = "";
      for (const c of s.cells) {
        const side = 0.62 + 0.38 * Math.sqrt(Math.min(1, c.fga / d.scaleFga));
        let cls, op;
        const val = mode === "zone" ? c.zoneEfg : mode === "location" ? c.locEfg : (c.locEfg != null && c.zoneEfg != null ? c.locEfg - c.zoneEfg : null);
        if (!s.hasZone) { cls = "sv-g"; op = 0.55; }
        else if (val == null) { cls = "sv-m"; op = 1; }
        else if (mode === "diff") {
          const u = clamp(val / d.divD, -1, 1);
          if (Math.abs(u) < 0.03) { cls = "sv-g"; op = 0.45; } else { cls = u > 0 ? "sv-t" : "sv-r"; op = 0.62 + 0.38 * Math.abs(u); }
        } else { cls = "sv-r"; op = 0.14 + 0.86 * clamp((val - d.lo) / (d.hi - d.lo), 0, 1); }
        g += `<rect class="ct-cell ${cls}" data-zone="${c.zone}" x="${(c.x - side / 2).toFixed(2)}" y="${(sy(c.y) - side / 2).toFixed(2)}" width="${side.toFixed(2)}" height="${side.toFixed(2)}"${cls === "sv-m" ? "" : ` style="fill-opacity:${op.toFixed(2)}"`}/>`;
      }
      return `<svg viewBox="${VB}" aria-hidden="true" focusable="false">${g}${LINES}${labels(s, mode)}</svg>`;
    }
    const unitNote = (s, mode) => !s.hasZone ? "Labels name the zones. There are no model values to show for this season."
      : mode === "zone" ? "Labels are the zone average, in points a shot." : mode === "location" ? "Labels are the location model's average for each zone, in points a shot."
      : "Labels are location model minus zone average, in percentage points of eFG%.";
    const zoneLine = (s, z) => {
      const x = s.zones[z.key];
      return `${s.label}: ${num(x.fga)} attempts. ${s.hasZone ? `Zone average ${pct(x.zone)}.` : "No model estimate yet."}${s.hasLoc && x.loc != null ? ` Location model ${pct(x.loc)}, a difference of ${pp(x.diff)}.` : s.hasZone ? " Location model: no estimate." : ""}`;
    };
    const summaryOf = (s, mode) => {
      if (!s.cells.length) return `Half-court map for ${s.label}, sample data. No map to show.`;
      const what = !s.hasZone ? "shot attempts only, no model estimates" : mode === "zone" ? "zone average" : mode === "location" ? "location model" : "difference between the models";
      return `Half-court map for ${s.label}, sample data, ${what}. ${num(s.total)} attempts in ${num(s.cells.length)} one-foot squares. ` +
        X.ZONES.map((z) => `${z.label}: ${num(s.zones[z.key].fga)} attempts${mode === "zone" && s.zones[z.key].zone != null ? `, ${pct(s.zones[z.key].zone)}` : mode === "location" && s.zones[z.key].loc != null ? `, ${pct(s.zones[z.key].loc)}` : mode === "diff" && s.zones[z.key].diff != null ? `, ${pp(s.zones[z.key].diff)}` : ""}`).join(". ") + ". The same figures are in the table below the map.";
    };
    function card(title, body, extra) { return `<div class="sv-card" role="group" aria-label="${esc(title)}"><p class="sv-card-t">${title}</p><p>${body}</p>${extra || ""}</div>`; }
    const latestBtn = (label) => `<button type="button" class="btn" data-set-a="${label}">View latest published season, ${label}</button>`;

    // What the map area of one season shows right now.
    function figBody(s, d, mode) {
      if (s.status === "none") return card(`No shot map for ${s.label}`, `Shot-location coordinates begin in ${F.seasonLabel(V.firstCoordinates)}, so there is nothing to draw for this season. —`, latestBtn(ctx.latest));
      if (s.status === "unpublished") return card(`${s.label} is not published yet`, `The ${s.label} shot map has not been published, so there are no attempts or model values to show. —`, latestBtn(ctx.latest));
      if (mode === "diff" && s.status === "partial") return card("Model comparison incomplete", `A difference needs both models at every square. In ${s.label} the location model has no estimate for the squares with the fewest attempts, so those differences read — (not measured). Choose ${V.models.location.label} to see the squares it does cover.`);
      return `<div class="court" data-zone="${st.zone || ""}" role="img" aria-label="${esc(summaryOf(s, mode))}">${courtSvg(s, d, mode)}</div>
        <p class="court-ends"><span>${unitNote(s, mode)}</span><span>Baseline at the bottom; the map stops ${TOP} feet from the basket.</span></p>`;
    }
    function figNote(s, mode) {
      if (s.status === "attempts") return `<p class="sv-flag">${s.label === ctx.latest ? `No model has been published for ${s.label}.` : `No model covers ${s.label} in this sample (models start in ${F.seasonLabel(V.firstPartialModels)}).`} The squares show only where shots were taken; every value is — (not measured).</p>`;
      if (s.status === "partial" && mode === "location") return `<p class="sv-flag">Outlined squares have no location-model estimate in ${s.label}: —.</p>`;
      return "";
    }

    // ── Legend ─────────────────────────────────────────────────────────────────────────────
    function legend(d, mode, anyModel, anyAttemptsOnly, anyOutline) {
      const size = `<p class="lg-size"><span class="sz s1"></span>few attempts <span class="sz s2"></span>many attempts</p>`;
      const grey = anyAttemptsOnly ? `<p class="lg-size"><span class="sz s2 g"></span>Grey: shots only, no model estimate</p>` : "";
      const out = anyOutline ? `<p class="lg-size"><span class="sz s2 m"></span>Outlined: no estimate for this square</p>` : "";
      if (!anyModel) return `<div class="lg">${size}${grey}</div>`;
      if (mode === "diff") {
        const t = (d.divD * 100).toFixed(1);
        return `<div class="lg"><p class="lg-cap">Difference in expected eFG%, location model minus zone average (percentage points)</p>
          <div class="lg-bar diverge" role="img" aria-label="Color scale from minus ${t} percentage points or lower, location model lower, through 0, models agree, to plus ${t} percentage points or higher, location model higher"></div>
          <div class="lg-ends three"><span>${X.sgn(-d.divD * 100, 1)} pp or lower<br><small>location model lower</small></span><span class="mid">0<br><small>models agree</small></span><span>${X.sgn(d.divD * 100, 1)} pp or higher<br><small>location model higher</small></span></div>${size}${grey}${out}</div>`;
      }
      const avg = mode === "zone" ? d.avgZone : d.avgLoc, at = avg == null ? null : clamp((avg - d.lo) / (d.hi - d.lo), 0, 1) * 100, p1 = (v) => (v * 2).toFixed(2);
      return `<div class="lg"><p class="lg-cap">Expected points a shot: what a league-average shooter would score from that spot. It is twice the expected eFG% in the table.</p>
        <div class="lg-bar seq" role="img" aria-label="Color scale from ${p1(d.lo)} points a shot, low value, to ${p1(d.hi)} points a shot, high value${avg == null ? "" : `. Tick at ${p1(avg)}, the average over all mapped shots`}">${at == null ? "" : `<i class="lg-tick" style="left:${at.toFixed(1)}%"></i>`}</div>
        <div class="lg-ends"><span>${p1(d.lo)}<br><small>low value</small></span><span>${p1(d.hi)}<br><small>high value</small></span></div>${avg == null ? "" : `<p class="lg-size"><span class="tk"></span>Tick: ${p1(avg)}, the average over all mapped shots</p>`}${size}${grey}${out}</div>`;
    }

    // ── Text that changes with the controls ────────────────────────────────────────────────
    function words(d) {
      const A = d.A, a = A.label, mode = st.model;
      if (A.status === "none") return [`There is no shot map for ${a}. Shot locations begin in ${F.seasonLabel(V.firstCoordinates)}.`, `Pick a season from ${F.seasonLabel(V.firstCoordinates)} on. This page is sample data, so the maps are illustrative.`];
      if (A.status === "unpublished") return [`The ${a} shot map has not been published yet.`, `Pick an earlier season to see a sample map. This page is sample data, so the maps are illustrative.`];
      if (A.status === "attempts" && a === ctx.latest) return [`In this sample map, shot locations for ${a} are in, but what each spot is worth is not ready yet.`, `${num(A.total)} attempts are mapped. Model values show as — until a model is published for this season.`];
      if (A.status === "attempts") return [`In this sample map, ${a} shows where shots were taken, but no model puts a value on each spot.`, `${num(A.total)} attempts are mapped. The sample's models start in ${F.seasonLabel(V.firstPartialModels)}, so every value for ${a} shows as — (not measured).`];
      const ranked = X.ZONES.slice().sort((p, q) => A.zones[q.key].zone - A.zones[p.key].zone), top = ranked[0], low = ranked[ranked.length - 1];
      const n = `A sample of ${num(A.total)} attempts from ${a}, in one-foot squares.`;
      const ppsh = (v) => (v * 2).toFixed(1);
      if (mode === "zone") return [`In this sample map, ${PHRASE[top.key]} are worth the most: about ${ppsh(A.zones[top.key].zone)} points a shot.`, `${cap(PHRASE[low.key])} are worth the least, about ${ppsh(A.zones[low.key].zone)}. ${n}`];
      if (mode === "location") {
        const rim = A.cells.filter((c) => c.zone === "rim" && c.locEfg != null);
        if (!rim.length) return [`In this sample map, the location model has no estimate at the rim for ${a}.`, n];
        const lo = Math.min.apply(null, rim.map((c) => c.locEfg)), hi = Math.max.apply(null, rim.map((c) => c.locEfg));
        return [`In this sample map, the location model rates squares at the rim from ${ppsh(lo)} to ${ppsh(hi)} points a shot, where the zone model gives one figure, ${ppsh(A.zones.rim.zone)}.`, `${n}${A.status === "partial" ? " It has no estimate for the squares with the fewest attempts." : ""}`];
      }
      if (A.status === "partial") return [`In this sample map, the two models cannot be fully compared for ${a}.`, `The location model has no estimate for the squares with the fewest attempts, so a full difference is — (not measured). ${n}`];
      let best = null;
      for (const c of A.cells) if (c.fga >= 20) { const dd = c.locEfg - c.zoneEfg; if (!best || Math.abs(dd) > Math.abs(best.dd)) best = { dd, zone: c.zone }; }
      return [`In this sample map, the two models differ most ${PLACE[best.zone]}, by up to ${Math.abs(best.dd * 100).toFixed(1)} percentage points.`, `There the location model rates a square ${best.dd > 0 ? "higher" : "lower"} than the zone average. A difference alone does not say which model is better. ${n}`];
    }
    function mapIntro(d) {
      const mode = st.model, anyZone = d.shown.some((s) => s.hasZone), cmp = d.B ? " Both seasons use the same color scale, so the same shade means the same value in each." : "";
      if (!d.shown.some((s) => s.cells.length)) return "There is no map to draw for the season you picked.";
      const base = "Each square is one foot across, with the basket near the bottom; a bigger square means more shots from that spot.";
      if (!anyZone) return `${base} The sample has no model values for this season, so the squares are grey.${cmp}`;
      if (mode === "zone") return `${base} Color is the zone average: every square in a zone gets that zone's one value.${cmp}`;
      if (mode === "location") return `${base} Color is the location model's estimate for that exact spot, so squares inside one zone can differ.${cmp}`;
      return `${base} Color shows where the two models disagree: pink where the location model rates a spot higher, blue where it rates it lower, pale where they agree.${cmp}`;
    }
    function compareLine(d) {
      const A = d.A, B = d.B;
      if (!B) return "";
      if (!A.cells.length || !B.cells.length) return `Season A is ${A.label} and season B is ${B.label}. ${A.cells.length ? B.label : A.label} has no map, so there is nothing to compare — (not measured).`;
      const three = (s) => (s.zones.corner.fga + s.zones.arc.fga) / s.total, mean = (s) => s.hasZone ? sum(s.cells, (c) => c.fga * c.zoneEfg) / s.total : null;
      const t = `${Math.round(three(A) * 100)}% of attempts in ${A.label} were threes, against ${Math.round(three(B) * 100)}% in ${B.label}`;
      const mA = mean(A), mB = mean(B);
      return mA == null || mB == null ? `${t}. At least one of the two has no model yet, so values are — (not measured).` : `${t}. The zone average across all attempts is ${pct(mA)} against ${pct(mB)}, ${mA === mB ? "the same" : mA > mB ? "higher in " + A.label : "higher in " + B.label}.`;
    }
    const tableIntro = (d) => {
      const A = d.A;
      if (!A.hasZone) return "Attempts by zone. Model values stay blank where no model covers the season, so a missing value never reads as zero.";
      const ranked = X.ZONES.slice().sort((p, q) => A.zones[q.key].zone - A.zones[p.key].zone);
      return `The same maps, zone by zone, for anyone using a screen reader or a keyboard. In ${A.label}, ${PHRASE[ranked[0].key]} come first at ${pct(A.zones[ranked[0].key].zone)} and ${PHRASE[ranked[4].key]} come last at ${pct(A.zones[ranked[4].key].zone)}, on the zone average.`;
    };

    // ── Tables ─────────────────────────────────────────────────────────────────────────────
    const val = (v, f) => (v == null ? `<span class="dash"><span aria-hidden="true">—</span><span class="vh">Not measured</span></span>` : f(v));
    function table(s) {
      if (!s.cells.length) return `<div class="sv-card" role="group" aria-label="${esc(s.label)} table"><p class="sv-card-t">${s.label}</p><p>${s.status === "none" ? `No shot map before ${F.seasonLabel(V.firstCoordinates)}.` : "Not published yet."} —</p></div>`;
      const row = (name, where, x) => `<tr><th scope="row" class="l">${name}${where ? `<br><small>${where}</small>` : ""}</th><td>${num(x.fga)}</td><td>${val(x.diff, pp)}</td><td>${val(x.zone, pct)}</td><td>${val(x.loc, pct)}</td></tr>`;
      const all = { fga: s.total, zone: null, loc: null, diff: null };
      const w = (k) => { const cs = s.cells.filter((c) => c[k] != null); const t = sum(cs, (c) => c.fga); return t ? sum(cs, (c) => c.fga * c[k]) / t : null; };
      if (s.hasZone) { all.zone = w("zoneEfg"); const both = s.cells.filter((c) => c.locEfg != null); const t = sum(both, (c) => c.fga); if (both.length) { all.loc = sum(both, (c) => c.fga * c.locEfg) / t; all.diff = sum(both, (c) => c.fga * (c.locEfg - c.zoneEfg)) / t; } }
      return `<div class="stbl" tabindex="0" role="group" aria-label="${esc(s.label)} zone table, scrolls sideways"><table>
        <caption>${s.label}, sample data. n = ${num(s.total)} attempts in ${num(s.cells.length)} squares.${s.status === "partial" ? " Location figures use only the squares that have an estimate." : ""}</caption>
        <thead><tr><th scope="col">Zone</th><th scope="col">Attempts</th><th scope="col">Difference</th><th scope="col">${V.models.zone.label}, eFG%</th><th scope="col">${V.models.location.label}, eFG%</th></tr></thead>
        <tbody>${X.ZONES.map((z) => row(z.label, z.where, s.zones[z.key])).join("")}${row("All mapped attempts", "", all)}</tbody></table></div>`;
    }

    // ── Page ───────────────────────────────────────────────────────────────────────────────
    const opt = (list, sel, extra) => (extra || "") + list.map((y) => `<option value="${y}"${y === sel ? " selected" : ""}>${y}</option>`).join("");
    const initial = dataFor(), w0 = words(initial);
    shell(`<div class="lede"><h1 id="sv-h1">${w0[0]}</h1><p class="sub" id="sv-sub">${w0[1]}</p></div>${S.firstVisit ? explainer() : ""}
      <section aria-labelledby="sv-c" class="sv-ctl-wrap"><h2 id="sv-c" class="vh">Choose what the map shows</h2>
        <div class="sv-ctl">
          <div class="ctl"><span class="ctl-l" id="sv-model-l">Model</span><div class="sv-seg" role="group" aria-labelledby="sv-model-l" id="sv-model">${MODELS.map(([k, l]) => `<button type="button" data-model="${k}" aria-pressed="${st.model === k}">${l}</button>`).join("")}</div></div>
          <div class="ctl"><label class="ctl-l" for="sv-a">Season</label><select id="sv-a">${opt(years, st.a)}</select></div>
          <div class="ctl"><label class="ctl-l" for="sv-b">Compare with</label><select id="sv-b">${opt(years.filter((y) => y !== st.a), st.b, `<option value="none"${st.b ? "" : " selected"}>None</option>`)}</select></div>
        </div></section>
      <section aria-labelledby="sv-h" style="margin-top:1.25rem"><h2 id="sv-h">The floor, square by square</h2>
        <p id="sv-intro"></p><p id="sv-cmp" class="sv-cmp"></p>
        <div id="sv-out"></div>
        <p class="xnote">Sample data. Illustrative values, not real figures from either model.</p></section>
      <section aria-labelledby="sv-t"><h2 id="sv-t">The same maps as a table</h2>
        <p id="sv-tintro"></p><div id="sv-tables"></div>
        <details class="dd"><summary>What the two models are</summary><div>
          <p>Both models give a spot's expected eFG%: the share of shots expected to go in, with a made three counted as one and a half makes. Both use the same shot locations.</p>
          <p>The ${V.models.zone.label.toLowerCase()} gives every square in a zone that zone's average. The ${V.models.location.label.toLowerCase()} uses court coordinates to estimate differences within a zone, so squares near a zone's border can differ from its average.</p>
          <p>The difference is the location model minus the zone average, in percentage points (pp). A difference alone does not establish which estimate is better.</p></div></details>
        <p class="caveat">This is where shots came from and what the models expect them to be worth. It does not say who should take them. This shows what happened, not what caused it.</p></section>
      <p class="link-row"><a class="textlink" href="${href("studies.html")}">Back to all studies</a></p>`);

    const out = document.getElementById("sv-out");
    const chips = X.ZONES.map((z) => `<button type="button" class="chip" data-zone="${z.key}" aria-pressed="false">${z.label}</button>`).join("");

    function urlParams() { return { model: st.model, a: st.a, b: st.b || "none" }; }
    function paint(push) {
      const d = dataFor(), mode = st.model, w = words(d);
      document.getElementById("sv-h1").textContent = w[0].replace(/<[^>]+>/g, "");
      document.getElementById("sv-h1").innerHTML = w[0];
      document.getElementById("sv-sub").innerHTML = w[1];
      document.getElementById("sv-intro").textContent = mapIntro(d).replace(/<[^>]+>/g, "");
      document.querySelectorAll("#sv-model button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.model === mode)));
      const anyModel = d.shown.some((s) => s.hasZone && (mode !== "diff" || s.status === "full") && (mode !== "location" || s.hasLoc));
      const anyAttemptsOnly = d.shown.some((s) => s.cells.length && !s.hasZone);
      const anyOutline = mode === "location" && d.shown.some((s) => s.status === "partial");
      const cmp = !!d.B;
      const toggle = cmp ? `<div class="sv-seg cmp-toggle" role="group" aria-label="Which season to show"><button type="button" data-show="a" aria-pressed="${st.show === "a"}">A · ${d.A.label}</button><button type="button" data-show="b" aria-pressed="${st.show === "b"}">B · ${d.B.label}</button></div>` : "";
      const fig = (s, side) => `<figure class="fig sv-fig" data-side="${side}"><figcaption><strong>${cmp ? `${side.toUpperCase()} · ` : ""}${s.label}</strong><span class="n">${s.cells.length ? `n = ${num(s.total)} attempts, ${num(s.cells.length)} squares` : `n = —`}</span></figcaption>${figBody(s, d, mode)}${figNote(s, mode)}</figure>`;
      const readoutText = st.zone ? (() => { const z = X.ZONES.find((x) => x.key === st.zone); return `${z.label} (${z.where}). ` + d.shown.filter((s) => s.cells.length).map((s) => zoneLine(s, z)).join(" "); })() : "Pick a zone to see its attempts and what each model says about it.";
      out.innerHTML = `${toggle}<div class="sv-main ${cmp ? "compare" : "single"}"><div class="sv-figs" data-show="${st.show}">${fig(d.A, "a")}${cmp ? fig(d.B, "b") : ""}</div>
        <div class="sv-aside">${legend(d, mode, anyModel, anyAttemptsOnly, anyOutline)}
          <p class="figcap">Look closer at one part of the floor:</p><div class="chips" role="group" aria-label="Zone">${chips.replace(`data-zone="${st.zone}" aria-pressed="false"`, `data-zone="${st.zone}" aria-pressed="true"`)}</div>
          <p class="readout" id="readout" role="status" aria-live="polite">${esc(readoutText)}</p></div></div>`;
      document.getElementById("sv-cmp").textContent = compareLine(d);
      document.getElementById("sv-tintro").textContent = tableIntro(d).replace(/<[^>]+>/g, "");
      document.getElementById("sv-tables").innerHTML = d.shown.map(table).join("");
      document.getElementById("sv-tintro").innerHTML = tableIntro(d);
      if (push) history.replaceState(null, "", href("shot-value.html", urlParams()));
    }

    document.getElementById("sv-model").addEventListener("click", (e) => { const b = e.target.closest("button[data-model]"); if (b) { st.model = b.dataset.model; paint(true); } });
    const selB = document.getElementById("sv-b"), selA = document.getElementById("sv-a");
    function setSeasons(a, b) {
      st.a = a; st.b = b === st.a ? null : b;
      selA.value = st.a;
      selB.innerHTML = opt(years.filter((y) => y !== st.a), st.b, `<option value="none"${st.b ? "" : " selected"}>None</option>`);
      if (!st.b) st.show = "a";
      paint(true);
    }
    selA.addEventListener("change", () => setSeasons(selA.value, selB.value === "none" || selB.value === selA.value ? null : selB.value));
    selB.addEventListener("change", () => setSeasons(st.a, selB.value === "none" ? null : selB.value));
    out.addEventListener("click", (e) => {
      const z = e.target.closest(".chip[data-zone]"), sh = e.target.closest("button[data-show]"), seta = e.target.closest("[data-set-a]");
      if (z) { st.zone = st.zone === z.dataset.zone ? null : z.dataset.zone; paint(false); document.querySelector(`.chip[data-zone="${z.dataset.zone}"]`).focus(); }
      else if (sh) { st.show = sh.dataset.show; paint(false); document.querySelector(`button[data-show="${st.show}"]`).focus(); }
      else if (seta) { setSeasons(seta.dataset.setA, null); }
    });
    paint(false);
  }
  B2.pages["shot-value"] = pageShotValue;
})();
