/* b2-strip page: evidence ("Does rest matter?") */
(function () {
  "use strict";
  const { S, E, esc, num, of100, href, shell, explainer, howBtn, tri, ofBars } = B2;
  const R = B2DATA.restSplit;

  // 95% Wilson interval for wins out of n, as proportions.
  function wilson(w, n) {
    const z = 1.96, p = w / n, d = 1 + (z * z) / n;
    const c = (p + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
    return [c - h, c + h];
  }
  // Wins per 100 above a fixed baseline (pct): estimate and interval.
  function lift(w, n, basePct) {
    const p = w / n, [lo, hi] = wilson(w, n), b = basePct / 100;
    return { est: (p - b) * 100, lo: (lo - b) * 100, hi: (hi - b) * 100, loPct: lo * 100, hiPct: hi * 100 };
  }
  const sg = (v) => (Math.abs(v) < 0.05 ? "0.0" : (v > 0 ? "+" : "\u2212") + Math.abs(v).toFixed(1));
  // One plain-words line per row: same as baseline, about N more wins per 100, or too few games.
  function verdict(L, games, who) {
    if (games < 500) return "Too few games to say";
    if (L.lo <= 0 && L.hi >= 0) return `About the same as any ${who} team`;
    const k = Math.round(L.est);
    return L.est > 0 ? `Clearly more than any ${who} team, about ${k} more wins per 100` : `Clearly fewer than any ${who} team, about ${Math.abs(k)} fewer wins per 100`;
  }
  // The scale is fitted to the figures drawn (every ladder shares it), in steps of 2 or 4, and always holds 0.
  let MIN = -2, MAX = 8, TICKS = [-2, 0, 2, 4, 6, 8];
  const at = (v) => Math.max(0, Math.min(100, ((v - MIN) / (MAX - MIN)) * 100));
  function fitScale(whisk) {
    const Ls = homeRows().concat(roadRows(), eraRowsData()).map((r) => r.lift);
    const vals = Ls.flatMap((L) => (whisk ? [L.est, L.lo, L.hi] : [L.est]));
    const step = Math.max(...vals) - Math.min(0, ...vals) > 12 ? 4 : 2;
    MIN = Math.min(0, Math.floor(Math.min(...vals) / step) * step); MAX = Math.max(step * 2, Math.ceil(Math.max(...vals) / step) * step);
    TICKS = []; for (let t = MIN; t <= MAX; t += step) TICKS.push(t);
  }

  // ── 1. The 100-dot picture ──────────────────────────────────────────────────────
  function dots(wins, extraFrom, label) {
    let o = `<svg viewBox="0 0 100 100" role="img" aria-label="${esc(label)}" focusable="false">`;
    for (let i = 0; i < 100; i++) {
      const cx = 5 + (i % 10) * 10, cy = 5 + Math.floor(i / 10) * 10;
      if (i >= wins) o += `<circle class="d-loss" cx="${cx}" cy="${cy}" r="3.3"/>`;
      else if (extraFrom != null && i >= extraFrom) o += `<circle class="d-extra-ring" cx="${cx}" cy="${cy}" r="4.7"/><circle class="d-extra" cx="${cx}" cy="${cy}" r="3.6"/>`;
      else o += `<circle class="d-win" cx="${cx}" cy="${cy}" r="3.6"/>`;
    }
    return o + "</svg>";
  }
  function dotFigure() {
    const big = R.home[2], base = of100(R.baseline.homeWinPct), w = of100(big.winPct);
    const clear = wilson(big.wins, big.games)[0] * 100 > R.baseline.homeWinPct;
    return `<div class="dotfig">
      <figure class="dotcol">${dots(base, null, `Any home team: ${base} wins in 100 games, shown as ${base} filled dots`)}
        <figcaption><b>${base} of 100</b>Any home team<span>${num(R.baseline.games)} games</span></figcaption></figure>
      <figure class="dotcol">${dots(w, base, `Home team much more rested: ${w} wins in 100 games. ${w - base} more than any home team, shown in teal`)}
        <figcaption><b>${w} of 100</b>Home team much more rested<span>${num(big.games)} games</span></figcaption></figure>
    </div>
    <p class="dotkey" aria-hidden="true"><span><svg viewBox="0 0 10 10"><circle class="d-win" cx="5" cy="5" r="3.6"/></svg>A win</span><span><svg viewBox="0 0 10 10"><circle class="d-loss" cx="5" cy="5" r="3.3"/></svg>A loss</span><span><svg viewBox="0 0 10 10"><circle class="d-extra-ring" cx="5" cy="5" r="4.7"/><circle class="d-extra" cx="5" cy="5" r="3.2"/></svg>The ${w - base} extra wins</span></p>
    <p class="note">${num(big.games)} games. ${clear ? `Clearly more than any home team: enough games to say so.` : `Too few games to say.`}</p>`;
  }

  // ── 2. The ladder ───────────────────────────────────────────────────────────────
  function axisRow() {
    return `<div class="lrow lax" aria-hidden="true"><span class="lab"></span><span class="lt">${TICKS.map((t) => `<span style="left:${at(t)}%">${t > 0 ? "+" + t : t < 0 ? "−" + Math.abs(t) : "0"}</span>`).join("")}</span><span class="lv"></span></div>`;
  }
  function ladderRow(r, whisk) {
    const L = r.lift, vis = r.visitor;
    const lo = at(L.lo), hi = at(L.hi), clipHi = L.hi > MAX, clipLo = L.lo < MIN;
    const grid = TICKS.map((t) => `<i class="gl" style="left:${at(t)}%"></i>`).join("");
    return `<li class="lrow${vis ? " vis" : ""}${r.thin ? " thin" : ""}">
      <span class="lab"><span class="lname">${vis ? tri("up", true) : tri("up", false)}${r.label}</span><span class="lsub">${r.sub}</span><span class="lverd">${r.verdict}</span></span>
      <span class="lt" aria-hidden="true">${grid}<i class="zl"></i>${whisk ? `<i class="ci" style="left:${lo}%;width:${Math.max(0.5, hi - lo)}%"></i>${clipHi ? `<i class="clip" style="left:calc(${hi}% - 0.25rem)"></i>` : ""}` : ""}<i class="pt" style="left:${at(L.est)}%"></i></span>
      <span class="lv"><b>${sg(L.est)}</b>${whisk ? `<span>${sg(L.lo)} to ${sg(L.hi)}</span>` : ""}</span>
    </li>`;
  }
  function homeRows() {
    return R.home.map((r) => { const L = lift(r.wins, r.games, R.baseline.homeWinPct); return { label: r.label, lift: L, verdict: verdict(L, r.games, "home"),
      sub: `${of100(r.winPct)} of 100 won, ${num(r.games)} games` }; });
  }
  function roadRows() {
    return R.road.map((r) => { const L = lift(r.wins, r.games, R.baseline.roadWinPct); return { label: r.label, visitor: true, thin: r.games < 500, lift: L, verdict: verdict(L, r.games, "visiting"),
      sub: `${of100(r.winPct)} of 100 won, ${num(r.games)} games${r.games < 500 ? ", few games" : ""}` }; });
  }
  function ladder(whisk) {
    fitScale(whisk);
    const homeR = homeRows().map((r) => ladderRow(r, whisk)).join("");
    const roadRs = roadRows().map((r) => ladderRow(Object.assign(r, { visitor: true }), whisk)).join("");
    return `<div class="ladder">
      <h3 class="lg-h">Rested team at home</h3>
      <p class="lg-note">Read against any home team, which wins ${of100(R.baseline.homeWinPct)} of 100.</p>
      ${axisRow()}<ul class="lrows">${homeR}</ul>
      <p class="laxis">Wins per 100 above what any home team wins (${of100(R.baseline.homeWinPct)}). The line at 0 is that baseline.</p>
      <div class="quiet-group">
        <h3 class="lg-h">Rested team visiting</h3>
        <p class="lg-note">A separate group, read against what any visitor wins (${of100(R.baseline.roadWinPct)} of 100). FullCourt does not call games for rested visitors, because they still lose most of them.</p>
        ${axisRow()}<ul class="lrows">${roadRs}</ul>
        <p class="laxis">Wins per 100 above what any visitor wins (${of100(R.baseline.roadWinPct)}). Same scale as above.</p>
      </div></div>`;
  }

  // ── 3. Visitors by era ──────────────────────────────────────────────────────────
  function eraRowsData() {
    return R.eras.map((e) => { const L = lift(e.wins, e.games, e.baselinePct); return { label: e.label, visitor: true, thin: false, lift: L, verdict: verdict(L, e.games, "visiting"),
      sub: `${of100(e.winPct)} of 100 won, any visitor ${of100(e.baselinePct)}, ${num(e.games)} games` }; });
  }
  function eraRows(whisk) { return eraRowsData().map((r) => ladderRow(r, whisk)).join(""); }
  // The much-more-rested visitor counts by era: shown with their own n, never read as a result.
  function eraTiny() {
    const rows = R.eras.slice(1).map((e) => { const r = e.ranges[2]; return `<li><b>${e.label}</b>: much more rested visitors won ${r.wins} of ${r.games} games (${of100(r.winPct)} of 100). <span>Too few games to say how much.</span></li>`; }).join("");
    return `<ul class="tiny">${rows}</ul>`;
  }

  // ── 4. Home court in the two seasons we have ────────────────────────────────────
  // Only 1987-88 and 2023-24 have a figure here, so only those two are drawn: zero-based bars and the all-seasons line.
  function seasonStrip() {
    const real = B2DATA.homeCourt.seasons.filter((x) => x.real), avg = R.baseline.homeWinPct;
    return ofBars(real.map((x) => ({ label: x.season, pct: x.homeWinPct, nText: "one season" })), avg, `All ${E.sample.seasons} seasons together: ${of100(avg)} of 100`);
  }

  // ── 5. The exact figures ────────────────────────────────────────────────────────
  function table(cap, head, rows) {
    rows = rows.map((r) => { let i = 0; return r.replace(/<td>/g, () => `<td data-l="${esc(head[++i])}">`); });
    return `<div class="tbl-wrap stack"><table><caption>${cap}</caption>
      <thead><tr>${head.map((h, i) => `<th scope="col"${i ? "" : ' class="l"'}>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
  }
  const row = (cells) => `<tr><th scope="row" class="l">${cells[0]}</th>${cells.slice(1).map((c) => `<td>${c}</td>`).join("")}</tr>`;
  // The main tables show the figure and its own count. The 95% intervals sit in a details below.
  function figures() {
    const H = (r, ci) => { const L = lift(r.wins, r.games, R.baseline.homeWinPct); return [r.label, num(r.games), num(r.wins), r.winPct.toFixed(1) + "%", sg(L.est)].concat(ci ? [`${sg(L.lo)} to ${sg(L.hi)}`] : []); };
    const V = (r, ci) => { const L = lift(r.wins, r.games, R.baseline.roadWinPct); return [r.label, num(r.games), num(r.wins), r.winPct.toFixed(1) + "%", sg(L.est)].concat(ci ? [`${sg(L.lo)} to ${sg(L.hi)}`] : []); };
    const homeTable = (ci) => {
      const hd = ["Gap", "Games", "Won", "Win rate", "Over baseline"].concat(ci ? ["95% interval"] : []);
      const rs = R.home.map((r) => row(H(r, ci)));
      const allH = lift(R.homeAll.wins, R.homeAll.games, R.baseline.homeWinPct);
      rs.push(row(["Any rested home team", num(R.homeAll.games), num(R.homeAll.wins), R.homeAll.winPct.toFixed(1) + "%", sg(allH.est)].concat(ci ? [`${sg(allH.lo)} to ${sg(allH.hi)}`] : [])));
      rs.push(row(["Any home team (baseline)", num(R.baseline.games), num(R.baseline.homeWins), R.baseline.homeWinPct.toFixed(1) + "%", "0"].concat(ci ? ["Baseline"] : [])));
      return table("Rested team at home, by gap size", hd, rs);
    };
    const roadTable = (ci) => {
      const hd = ["Gap", "Games", "Won", "Win rate", "Over baseline"].concat(ci ? ["95% interval"] : []);
      const rs = R.road.map((r) => row(V(r, ci)));
      const allV = lift(R.roadAll.wins, R.roadAll.games, R.baseline.roadWinPct);
      rs.push(row(["Any rested visitor", num(R.roadAll.games), num(R.roadAll.wins), R.roadAll.winPct.toFixed(1) + "%", sg(allV.est)].concat(ci ? [`${sg(allV.lo)} to ${sg(allV.hi)}`] : [])));
      rs.push(row(["Any visitor (baseline)", num(R.baseline.games), num(R.baseline.games - R.baseline.homeWins), R.baseline.roadWinPct.toFixed(1) + "%", "0"].concat(ci ? ["Baseline"] : [])));
      return table("Rested team visiting, by gap size", hd, rs);
    };
    const eraTable = (ci) => table("Rested visitors by era, each against its own visitor baseline", ["Seasons", "Games", "Won", "Win rate", "Visitor baseline", "Over baseline"].concat(ci ? ["95% interval"] : []),
      R.eras.map((e) => { const L = lift(e.wins, e.games, e.baselinePct); return row([`${e.label} (${e.seasons})`, num(e.games), num(e.wins), e.winPct.toFixed(1) + "%", e.baselinePct.toFixed(1) + "%", sg(L.est)].concat(ci ? [`${sg(L.lo)} to ${sg(L.hi)}`] : [])); }));
    const eraGap = []; R.eras.forEach((e) => e.ranges.forEach((r) => eraGap.push(row([`${e.label}, ${r.key === "small" ? "a bit" : r.key === "medium" ? "clearly" : "much"} more rested`, num(r.games), num(r.wins), r.winPct.toFixed(1) + "%", r.games < 500 ? "Too few games to say" : "Enough games to read"]))));
    const hc = B2DATA.homeCourt.seasons.filter((s) => s.real).map((s) => row([s.season, s.homeWinPct.toFixed(1) + "%"]));
    return `<h3 class="tbl-h">Rested team at home</h3>${homeTable(false)}
      <h3 class="tbl-h">Rested team visiting</h3>${roadTable(false)}
      <h3 class="tbl-h">Rested visitors by era</h3>${eraTable(false)}
      ${table("Rested visitors by era and gap size", ["Era and gap", "Games", "Won", "Win rate", "Verdict"], eraGap)}
      <h3 class="tbl-h">Home court, the two seasons with a figure</h3>${table("Home win rate, the two seasons with a figure", ["Season", "Home win rate"], hc)}
      <h3 class="tbl-h">Checks on the home edge</h3>${table("Home win rate in other groups of games", ["Games", "Count", "Home win rate"], B2DATA.confound.rows.map((r) => row([r.label, num(r.games), r.homeWinPct.toFixed(1) + "%"])))}
      <details class="more-d ci-d"><summary>Show the likely ranges</summary><div style="max-width:none;color:var(--ink)">
        <p>The same tables with a 95% interval: the range of figures the games played could plausibly come from. If the range stays clear of 0, the row is clearly different from its baseline. If it crosses 0, it is about the same.</p>
        <h3 class="tbl-h">Rested team at home</h3>${homeTable(true)}
        <h3 class="tbl-h">Rested team visiting</h3>${roadTable(true)}
        <h3 class="tbl-h">Rested visitors by era</h3>${eraTable(true)}
        <p class="note">Intervals are 95% Wilson intervals from the wins and games in these tables. Baselines are treated as fixed, since each rests on far more games.</p></div></details>
      <p class="note">Source: ml/rest_split_facts.json and ml/home_rest_confound_facts.json.</p>`;
  }

  function pageEvidence() {
    document.title = "Does rest matter? · FullCourt";
    const big = R.home[2], base = of100(R.baseline.homeWinPct);
    shell(`<div class="lede"><h1>Rest has shown up most reliably at home, when the gap is big.</h1>
        <p class="sub">Much more rested home teams won ${of100(big.winPct)} of 100. Any home team wins ${base}.</p></div>
      <div class="metarow"><span>${num(E.sample.scoredGames)} games, ${E.sample.firstSeason} to ${E.sample.lastSeason}</span>${howBtn}</div>${S.firstVisit ? explainer() : ""}
      <div class="evpair"><section aria-labelledby="ev1" style="margin-top:1.25rem"><h2 id="ev1">Out of 100 home games with a big rest gap</h2>
        <p>Home teams that were much more rested won ${of100(big.winPct)} of 100 (${num(big.games)} games). Any home team wins ${base}. The ${of100(big.winPct) - base} extra wins are in teal.</p>
        ${dotFigure()}</section>
      <section aria-labelledby="ev2"><h2 id="ev2">Gap by gap, against home court</h2>
        <p>Each row is how many more wins per 100 a group had than the matching baseline, with its number of games and a plain verdict. The line at 0 is the baseline. Rows with too few games say so instead of guessing.</p>
        ${ladder()}
        <p class="honest"><b>Read the visitor rows with care.</b> Rested visitors won ${of100(R.roadAll.winPct)} of 100 against ${of100(R.baseline.roadWinPct)} for other visitors, but still lost most of those games, so we read them against other visitors and never call them. Much more rested visitors won ${of100(R.road[2].winPct)} of 100, but that is only ${num(R.road[2].games)} games. That is too few games to say much. ${E.caveat}</p></section></div>
      <section aria-labelledby="ev3"><h2 id="ev3">Rested visitors, era by era</h2>
        <p>Visitors have won more often in recent seasons, rested or not. So each era is read against its own visitor baseline: ${of100(R.eras[0].baselinePct)} of 100 over all seasons, ${of100(R.eras[1].baselinePct)} over the last 10, ${of100(R.eras[2].baselinePct)} over the last 5.</p>
        <div class="ladder quiet-group solo">${axisRow()}<ul class="lrows">${eraRows(false)}</ul>
        <p class="laxis">Wins per 100 above what any visitor won in the same seasons. Same scale as above.</p>
        <p class="lg-note" style="margin-top:0.75rem">Splitting each era by gap leaves very small groups:</p>${eraTiny()}</div></section>
      <section aria-labelledby="ev4"><h2 id="ev4">Two seasons of home court, compared: 68 of 100 home wins in 1987-88, 54 in 2023-24</h2>
        <p>Home teams won ${of100(B2DATA.homeCourt.seasons[2].homeWinPct)} of 100 in ${B2DATA.homeCourt.seasons[2].season} and ${of100(B2DATA.homeCourt.seasons[38].homeWinPct)} of 100 in ${B2DATA.homeCourt.seasons[38].season}. Those are the only two seasons this prototype has figures for, so this compares two seasons and does not show a trend. The line is all ${E.sample.seasons} seasons together, ${of100(R.baseline.homeWinPct)} of 100. The live site draws every season. A rested home team is always compared with home teams, never with a coin flip.</p>
        ${seasonStrip()}</section>
      <section aria-labelledby="ev5"><h2 id="ev5">The exact figures</h2>
        <p>Every number behind the charts above, with its own count of games. The likely ranges are one tap further down.</p>
        <details class="more-d sure-d"><summary>How sure is each row?</summary><div style="max-width:none;color:var(--ink)">
          <p>A win rate from a few games can be luck. For each row, the bar shows the range of figures that the games played could plausibly come from, a 95% interval. If the bar stays clear of 0, the row is clearly different from the baseline. If it crosses 0, it is about the same. The verdicts above come from these bars.</p>
          ${ladder(true)}
          <div class="ladder quiet-group solo"><h3 class="lg-h">Rested visitors by era</h3>${axisRow()}<ul class="lrows">${eraRows(true)}</ul>
          <p class="laxis">Wins per 100 above what any visitor won in the same seasons.</p></div></div></details>
        ${figures()}</section>
      <section aria-labelledby="ev6"><h2 id="ev6">What this can't tell you</h2>
        <p>${E.caveat} Rested teams are not picked at random, and good teams can have easy weeks. We report the record and make no picks.</p>
        <p><a class="textlink" href="${href("methods.html")}">How the rest reading is built</a></p>
        <p><a class="textlink" href="${href("studies.html")}">More studies: shooting, playoffs, absences</a></p></section>`);
  }

  B2.pages.evidence = pageEvidence;
})();
