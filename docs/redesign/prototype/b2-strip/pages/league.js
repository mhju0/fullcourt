/* b2-strip page: league */
(function () {
  "use strict";
  const { S, Q, E, DASH, full, fmtDate, esc, num, of100, lower, join, ordinal, missing, dashOnly, href, city, strip, shell, explainer, howBtn, sampleNote, ofBars, signed, teamGames, overviewSvg } = B2;
  const NT = B2DATA.nights;
  // ── League ──────────────────────────────────────────────────────────────────────
  // Each team's season as on Team: one mark per game, up when more rested, down when more tired.
  function leagueCells(row) {
    const games = teamGames(row.abbreviation);
    return overviewSvg(games, games.findIndex((g) => g.status !== "final"));
  }
  function provisional(L) {
    const thin = S.key === "thin" || S.key === "first";
    const bits = [];
    if (L.missingFixtureGames) bits.push(`${L.missingFixtureGames} fixtures are missing from the schedule`);
    if (thin && S.notice) bits.push(S.notice.replace(/\.$/, ""));
    bits.push(`${num(L.league.projectedGames)} of ${num(L.scheduledGames)} games are still to be played, so their rest gaps are projected`);
    return `<div class="notice" role="note"><b>Provisional.</b> ${bits.join(". ")}. The ranking can move as games are played and the Cup schedule is set.</div>`;
  }
  // League load by day: ILLUSTRATIVE (data/record.js). One tick per day of the season so far.
  function loadSection() {
    // Counted off the same generated nights as Tonight and Team: every night before today.
    const days = NT.totals(S).byDay, n = days.length;
    if (!n) return `<section aria-labelledby="ld-h"><h2 id="ld-h">League load, day by day</h2><p>No games have been played yet, so there is no load to show. It fills in a night at a time once the season starts.</p></section>`;
    const W = n * 4, BASEY = 40;
    const peak = days.reduce((a, d) => (d.b2b > a.b2b ? d : a), days[0]);
    let svg = `<svg viewBox="0 0 ${W} 56" preserveAspectRatio="none" aria-hidden="true" focusable="false"><line class="t-mid" x1="0" y1="${BASEY}" x2="${W}" y2="${BASEY}"/>`;
    days.forEach((d, i) => {
      const x = i * 4 + 0.5, up = d.b2b * 3.2, dn = d.games * 1.1;
      if (d.games === 0) { svg += `<rect class="l-off" x="${x + 0.5}" y="${BASEY - 1}" width="2" height="2"/>`; return; }
      if (up > 0) svg += `<rect class="${d === peak ? "l-peak" : "l-up"}" x="${x}" y="${BASEY - up}" width="3" height="${up}"/>`;
      svg += `<rect class="l-dn" x="${x}" y="${BASEY + 1}" width="3" height="${dn}"/>`;
    });
    svg += `</svg>`;
    const months = []; days.forEach((d, i) => { if (i === 0 || d.date.slice(8) === "01") months.push([i, fmtDate(d.date, { weekday: undefined, day: undefined, month: "short" })]); });
    const play = days.filter((d) => d.games > 0), avg = Math.round(play.reduce((a, d) => a + d.b2b, 0) / play.length);
    const top = days.slice().sort((a, b) => b.b2b - a.b2b || b.games - a.games).slice(0, 5);
    const first = days[0].date, last = days[n - 1].date;
    const label = `League load by day, ${fmtDate(first)} to ${fmtDate(last)}. A typical game day had ${avg} teams on a back-to-back. The busiest was ${fmtDate(peak.date)}, with ${peak.b2b} teams on a back-to-back across ${peak.games} games. Sample data.`;
    return `<section aria-labelledby="ld-h"><h2 id="ld-h">League load, day by day</h2>
      <p>On a typical game day this season, ${avg} teams played the second night of a back-to-back. The heaviest day was ${esc(fmtDate(peak.date))}, with ${peak.b2b} teams across ${peak.games} games.</p>
      <p class="chip-ill">Sample data, counted from the same nights as Tonight and Team.</p>
      <figure class="lstrip"><div class="lkey" aria-hidden="true"><span><i class="u"></i>Teams on a back-to-back</span><span><i class="d"></i>Games played</span><span><i class="o"></i>No games</span></div>
        <div class="lplot" role="img" aria-label="${esc(label)}">${svg}<span class="lring"></span></div>
        <div class="lmon" aria-hidden="true">${months.filter(([i]) => i / n < 0.78).map(([i, m]) => `<span style="left:${(i / n) * 100}%">${m}</span>`).join("")}<span class="lnow">${esc(fmtDate(last))}</span></div></figure>
      <details class="more-d"><summary>The five heaviest days</summary><div style="max-width:none;color:var(--ink)"><div class="tbl-wrap" tabindex="0" role="group" aria-label="Five heaviest days, scrolls sideways"><table>
        <thead><tr><th scope="col">Day</th><th scope="col">Games</th><th scope="col">Teams on a back-to-back</th></tr></thead>
        <tbody>${top.map((d) => `<tr><th scope="row" class="l">${esc(fmtDate(d.date))}</th><td>${d.games}</td><td>${d.b2b}</td></tr>`).join("")}</tbody></table></div></div></details></section>`;
  }

  // ── Travel, time zones, worth, and the rested-at-home record. Data: data/league-extra.js (illustrative). ──
  const LX = B2DATA.leagueExtra;
  const MINUS = "−";
  const signedDec = (n, d) => (n > 0.05 * Math.pow(10, 1 - d) ? "+" : n < -0.05 * Math.pow(10, 1 - d) ? MINUS : "") + Math.abs(n).toFixed(d);
  const signedInt = (n) => (n > 0 ? "+" + n : n < 0 ? MINUS + Math.abs(n) : "0");
  const SMALL_N = 20; // under this a rate swings too widely to read: the cell shows the count only
  const MIN_N = SMALL_N;
  const rateOf = (x) => (x.n >= MIN_N ? (x.wins / x.n) * 100 : null);
  const COLS = [
    { key: "team", label: "Team", dir: "asc" },
    { key: "travel", label: "Travel", unit: "mi", dir: "desc", get: (r) => r.miles },
    { key: "tz", label: "Time zones", unit: "road games", dir: "desc", get: (r) => r.tz },
    { key: "worth", label: "Worth", unit: "wins", dir: "desc", get: (r) => r.worth },
    { key: "rah", label: "Rested at home", unit: "won per 100", dir: "desc", get: (r) => rateOf(r.rah) },
    { key: "tor", label: "Tired on the road", unit: "won per 100", dir: "desc", get: (r) => rateOf(r.tor) },
  ];
  const colOf = (k) => COLS.find((c) => c.key === k) || COLS[0];
  function workloadRows() {
    const edge = Object.fromEntries(S.scheduleEdge.teams.map((t) => [t.abbreviation, t]));
    const data = LX.compute(S);
    // A team the ranking above lists as "not measured yet" is unmeasured here too.
    return { rows: data.list.map((r) => (edge[r.abbreviation] && edge[r.abbreviation].netEdgeGames == null ? Object.assign({}, r, { miles: null, tz: null, worth: null }) : r)), league: data.league };
  }
  const wlHref = (extra, hash) => href("league.html", Object.assign({ season: null }, extra), hash);
  const ratePct = (x) => Math.round((x.wins / x.n) * 100);
  function cellRate(x, base) {
    if (x.n < MIN_N) return `<span class="v few">Too few to read</span><span class="s">${x.n ? `${x.wins} of ${x.n}` : "No games"}</span>`;
    const d = ratePct(x) - Math.round(base);
    return `<span class="${x.n < SMALL_N ? "smalln" : ""}"><span class="v">${ratePct(x)}</span><span class="s">${x.wins} of ${x.n} · ${signedInt(d)}</span></span>`;
  }
  const worthHtml = (w) => w == null ? missing() : `<span class="wv">${Math.abs(w) < 0.05 ? B2.tri("up").replace("class=\"tri", "style=\"visibility:hidden\" class=\"tri wt") : B2.tri(w > 0 ? "up" : "down").replace("class=\"tri", "class=\"tri wt")}${signedDec(w, 1)}</span>`;
  function cell(c, r) {
    if (c.key === "travel") return r.miles == null ? missing() : `<span class="v">${num(r.miles)}</span>`;
    if (c.key === "tz") return r.tz == null ? missing() : `<span class="v">${r.tz}</span>`;
    if (c.key === "worth") return `<span class="v">${worthHtml(r.worth)}</span>`;
    return cellRate(c.key === "rah" ? r.rah : r.tor, c.key === "rah" ? LX.homeBasePct : LX.roadBasePct);
  }
  function sortRows(rows, key, dir) {
    const c = colOf(key), s = dir === "asc" ? 1 : -1;
    return rows.slice().sort((a, b) => {
      if (key === "team") return s * a.name.localeCompare(b.name);
      const x = c.get(a), y = c.get(b);
      if (x == null && y == null) return a.name.localeCompare(b.name);
      if (x == null) return 1;
      if (y == null) return -1;
      return (x - y) * s || a.name.localeCompare(b.name);
    });
  }
  function wlState() {
    const key = colOf(Q.get("sort") || "team").key, c = colOf(key);
    const dir = Q.get("dir") === "asc" || Q.get("dir") === "desc" ? Q.get("dir") : c.dir;
    return { key, dir };
  }
  function workloadTable(st) {
    const { rows } = workloadRows(), sorted = sortRows(rows, st.key, st.dir), sel = Q.get("team");
    const extra = (r) => ({ team: r.abbreviation, sort: st.key === "team" && st.dir === "asc" ? null : st.key, dir: st.key === "team" && st.dir === "asc" ? null : st.dir });
    const shown = st.key === "team" ? colOf("travel") : colOf(st.key);
    const aria = (c) => (c.key === st.key ? ` aria-sort="${st.dir === "asc" ? "ascending" : "descending"}"` : "");
    const head = COLS.map((c) => `<th scope="col"${c.key === "team" ? ' class="l"' : ""}${aria(c)}><button type="button" class="sortb" data-sort="${c.key}"><span>${c.label}</span>${c.unit ? `<small>${c.unit}</small>` : ""}<i class="arr" aria-hidden="true"></i></button></th>`).join("");
    const body = sorted.map((r) => `<tr${r.abbreviation === sel ? ' class="sel"' : ""}><th scope="row" class="l"><a href="${wlHref(extra(r), "#detail")}"${r.abbreviation === sel ? ' aria-current="true"' : ""}><span class="ab">${r.abbreviation}</span><span class="nm">${esc(r.name)}</span></a></th>${COLS.slice(1).map((c) => `<td>${cell(c, r)}</td>`).join("")}</tr>`).join("");
    const opts = COLS.flatMap((c) => c.key === "team" ? [["team:asc", "Team, A to Z"], ["team:desc", "Team, Z to A"]] : [[`${c.key}:desc`, `${c.label}, most first`], [`${c.key}:asc`, `${c.label}, least first`]]);
    const list = sorted.map((r) => `<li><a href="${wlHref(extra(r), "#detail")}"${r.abbreviation === sel ? ' aria-current="true"' : ""}><span class="ab">${r.abbreviation}</span><span class="nm">${esc(r.name)}</span><span class="val">${cell(shown, r)}</span></a></li>`).join("");
    return `<div class="lgbar"><label for="lg-sort">Sort by</label><select id="lg-sort" data-sortsel>${opts.map(([v, l]) => `<option value="${v}"${v === `${st.key}:${st.dir}` ? " selected" : ""}>${l}</option>`).join("")}</select></div>
      ${st.key === "rah" || st.key === "tor" ? `<p class="smallnote" role="note">Small samples swing widely, so a team with fewer than ${SMALL_N} games shows its count and "too few to read" instead of a rate. Teams with too few games sort to the bottom.</p>` : ""}
      <div class="lgt-wrap"><table class="lgt"><caption class="vh">Thirty teams, sample schedule. Sorted by ${esc(colOf(st.key).label)}, ${st.dir === "asc" ? "ascending" : "descending"}.</caption><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>
      <div class="lg-listhead" aria-hidden="true"><span>Team</span><span>${shown.label}${shown.unit ? `, ${shown.unit}` : ""}</span></div>
      <ol class="lg-list" aria-label="Thirty teams, sorted by ${esc(colOf(st.key).label)}">${list}</ol>`;
  }
  function coverage(league) {
    const unm = league.scheduled - league.measured, proj = league.scheduled - league.played;
    if (!league.played) return `No games have been played yet, so there are no win rates to show. Travel, time zones and worth cover the whole schedule as it stands, and all of it is projected.`;
    return `${num(league.measured)} of ${num(league.scheduled)} games are compared.${unm ? ` The other ${num(unm)} wait on the NBA Cup schedule and are left out of travel, time zones and worth.` : ""} ${num(proj)} of ${num(league.scheduled)} games are still to be played, so their rest gaps are projected, and the two win rates count played games only.`;
  }
  // Plain verdict from the same interval the bars draw.
  function verdictOf(ci, base, who) {
    if (!ci) return "Too few games to say";
    if (ci.lower > base) return `Clearly more than any ${who} team`;
    if (ci.upper < base) return `Clearly fewer than any ${who} team`;
    return `About the same as any ${who} team`;
  }
  function intervalBar(x, base, ci, label, visitor) {
    if (x.n < MIN_N || !ci) return `<p class="ivl-few">${label}: too few games to read a rate (n ${x.n}). It needs at least ${MIN_N}.</p>`;
    const p = (x.wins / x.n) * 100;
    return `<div class="ivl${visitor ? " vis" : ""}" role="img" aria-label="${esc(`${label}: ${Math.round(p)} of 100, likely range ${Math.round(ci.lower)} to ${Math.round(ci.upper)}. ${visitor ? "Visitors overall" : "Any home team"} win ${Math.round(base)}.`)}">
      <span class="ivl-base" style="left:${base}%"><b>${visitor ? "Any visitor" : "Any home team"} ${Math.round(base)}</b></span>
      <span class="ivl-ci" style="left:${ci.lower}%;width:${ci.upper - ci.lower}%"></span><span class="ivl-pt" style="left:${p}%"></span></div>
      <div class="ivl-ax" aria-hidden="true"><span>0</span><span>50</span><span>100</span></div>`;
  }
  const STATE_LABEL = { restedHome: "More rested, at home", neutralHome: "About even, at home", tiredHome: "More tired, at home", restedRoad: "More rested, on the road", neutralRoad: "About even, on the road", tiredRoad: "More tired, on the road" };
  function detail() {
    const abbr = (Q.get("team") || "").toUpperCase(), t = FC.team(abbr);
    if (!t) return `<p class="note" style="margin-top:0.75rem">Pick a team in the table to see how its worth adds up and its rested-at-home record.</p>`;
    const { rows } = workloadRows(), r = rows.find((x) => x.abbreviation === abbr), nm = city(t);
    const pct = (x) => Math.round((x.wins / x.n) * 100);
    const lead = r.worth == null
      ? `${esc(nm)}'s sample schedule is not measured yet, so travel, time zones and worth show ${DASH}.`
      : `${esc(nm)}'s sample schedule has ${num(r.miles)} estimated miles of travel, ${r.tz} road ${r.tz === 1 ? "game" : "games"} across 2 or more time zones, and rest edges that add up to ${signedDec(r.worth, 2)} in wins-equivalent.`;
    const worthTable = r.worth == null ? "" : `<div class="tbl-wrap stack"><table class="lgd-t"><caption>How the worth adds up, ${esc(nm)}. Each game adds its state's league-wide lift.</caption>
      <thead><tr><th scope="col">State</th><th scope="col">Games</th><th scope="col">Lift, pts per 100</th><th scope="col">Worth, wins</th></tr></thead>
      <tbody>${LX.STATES.map((k) => `<tr><th scope="row" class="l">${STATE_LABEL[k]}</th><td data-l="Games">${r.counts[k]}</td><td data-l="Lift, pts per 100">${signedDec(LX.lifts[k], 1)}</td><td data-l="Worth, wins">${signedDec((r.counts[k] * LX.lifts[k]) / 100, 2)}</td></tr>`).join("")}
      <tr class="tot"><th scope="row" class="l">All measured games</th><td data-l="Games">${r.measured}</td><td data-l="Lift, pts per 100">${DASH}</td><td data-l="Worth, wins">${signedDec(r.worth, 2)}</td></tr></tbody></table></div>`;
    const rahTxt = r.rah.n < MIN_N
      ? `As the more rested home team, ${esc(nm)} has played ${r.rah.n} ${r.rah.n === 1 ? "game" : "games"} so far${r.rah.n ? ` and won ${r.rah.wins}` : ""}. That is too few to read a rate.`
      : `As the more rested home team, ${esc(nm)} has won ${r.rah.wins} of ${r.rah.n} (${pct(r.rah)} of 100). Any home team has won ${Math.round(LX.homeBasePct)} of 100 over ${E.sample.seasons} seasons. ${verdictOf(r.rahCi, LX.homeBasePct, "home")}.`;
    const torTxt = r.tor.n < MIN_N
      ? `As the tired visitor against a rested home team, ${esc(nm)} has played ${r.tor.n} ${r.tor.n === 1 ? "game" : "games"} so far${r.tor.n ? ` and won ${r.tor.wins}` : ""}. That is too few to read a rate.`
      : `As the tired visitor against a rested home team, ${esc(nm)} has won ${r.tor.wins} of ${r.tor.n} (${pct(r.tor)} of 100). Visitors overall have won ${Math.round(LX.roadBasePct)} of 100. ${verdictOf(r.torCi, LX.roadBasePct, "visiting")}.`;
    return `<article class="lgd" id="detail" tabindex="-1" aria-labelledby="detail-h">
      <h3 id="detail-h">${esc(full(t))}</h3>
      <p>${lead}</p>
      ${r.measured < r.games ? `<p class="note">${r.measured} of ${r.games} games are measured. ${r.games - r.measured} wait on the NBA Cup schedule and are left out.</p>` : ""}
      <h4>What the rest edges were worth</h4>
      <p>Each game adds the league-wide lift for its state: more rested, about even or more tired, at home or on the road. The total is a property of the calendar, not of how good the team is.</p>
      ${worthTable}
      <p class="note">Worth describes schedule differences. It does not predict results. It converts historical rest-group rates into win equivalents, not wins a team actually gained, and it is not a causal estimate.</p>
      <h4>Rested at home, tired on the road</h4>
      <p>${rahTxt}</p>
      <p>${torTxt}</p>
      <h4>Likely range</h4>
      <p>A rate from a few games can be luck. The bar is the range the true rate likely sits in. The dashed line is what any home team or visitor wins. If the bar crosses it, the team is about the same.</p>
      ${intervalBar(r.rah, LX.homeBasePct, r.rahCi, "Rested at home", false)}
      ${intervalBar(r.tor, LX.roadBasePct, r.torCi, "Tired on the road", true)}
      <p class="note">${esc(E.caveat)} These games are played against different opponents and venues, so they do not isolate rest.</p>
      <p class="lgd-links"><a class="btn" href="${href("team.html", { team: abbr })}">Open ${esc(nm)}'s season</a><a class="btn quiet" href="${wlHref({ sort: Q.get("sort"), dir: Q.get("dir") }, "#lg-h")}">Close details</a></p>
    </article>`;
  }
  function workloadSection() {
    const { league } = workloadRows(), st = wlState();
    const share = Math.round((LX.restSpanPp / LX.homeCourtSpanPp) * 100);
    return `<section aria-labelledby="lg-h" id="lg"><h2 id="lg-h">Travel, time zones and schedule worth, team by team</h2>
      <p>Each row is one team's sample schedule: estimated miles flown, road games across 2 or more time zones, and what its rest edges were worth in wins. The last two columns are the team's record when it was the more rested home team and when it was the tired visitor, each read against what any home team or visitor wins.</p>
      <p class="chip-ill">Illustrative values, built from the sample schedule on Tonight and Team.</p>
      <p class="note" style="margin-top:0.5rem">${coverage(league)}</p>
      <div class="lgc" data-lgc>${workloadTable(st)}</div>
      <p class="note lgnote"><b>Reading the columns.</b> Travel is estimated from arena locations. Time zones counts road games played after crossing 2 or more time zones, a schedule measure, not a medical finding. Worth turns each game's rest edge into wins using what history shows: rested and tired home teams differ by ${LX.restSpanPp.toFixed(1)} points of win rate, and home teams beat visitors by ${LX.homeCourtSpanPp.toFixed(1)} points, so the rest difference is about ${share}% as big as playing at home. A rate needs at least ${MIN_N} games. Until then the cell shows the count, and after that the rate is read against what any home team (60 of 100) or any visitor (40 of 100) wins. ${DASH} means not measured.</p>
      <p class="note lgnote">This ranking describes schedule differences. It does not predict results. Worth converts historical rest-group rates into win equivalents, not wins a team actually gained and not a causal estimate. <a class="textlink" href="${href("league.html", { season: "2019-20" })}">Why 2019-20 is not ranked</a></p>
      ${detail()}</section>`;
  }
  function wireWorkload() {
    const box = document.querySelector("[data-lgc]");
    if (!box) return;
    const apply = (key, dir, focus) => {
      const u = new URL(location.href), c = colOf(key);
      if (key === "team" && dir === "asc") { u.searchParams.delete("sort"); u.searchParams.delete("dir"); } else { u.searchParams.set("sort", key); u.searchParams.set("dir", dir); }
      history.replaceState(null, "", u);
      Q.delete("sort"); Q.delete("dir"); if (u.searchParams.get("sort")) { Q.set("sort", key); Q.set("dir", dir); }
      box.innerHTML = workloadTable({ key: c.key, dir });
      const t = focus === "sel" ? box.querySelector("[data-sortsel]") : box.querySelector(`[data-sort="${key}"]`);
      if (t) t.focus();
    };
    box.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sort]");
      if (!b) return;
      const st = wlState(), key = b.dataset.sort;
      apply(key, key === st.key ? (st.dir === "asc" ? "desc" : "asc") : colOf(key).dir, "btn");
    });
    box.addEventListener("change", (e) => {
      if (!e.target.matches("[data-sortsel]")) return;
      const [k, d] = e.target.value.split(":");
      apply(k, d, "sel");
    });
  }
  function notRankable() {
    document.title = "League, 2019-20 · FullCourt";
    shell(`<div class="lede"><h1>2019-20 can't be ranked</h1>
        <p class="sub">The season was suspended on Mar 11, 2020, with teams having played 63 to 67 games. Schedules of different lengths can't be compared fairly, so this page doesn't rank them.</p></div>
      ${sampleNote("The 2019-20 season has no sample table here.")}
      <p style="margin-top:1rem"><a class="btn" href="${href("league.html")}">Back to 2026-27</a></p>`);
  }

  function pageLeague() {
    if (Q.get("season") === "2019-20") return notRankable();
    document.title = "League · FullCourt";
    const L = S.scheduleEdge, rows = L.teams, measured = rows.filter((r) => r.netEdgeGames != null);
    const top = measured[0], bottom = measured[measured.length - 1];
    const ss = S.seasonSoFar;
    const iv = ss.overall.interval, has = ss.overall.games >= SMALL_N && iv;
    const verdictSf = !has ? "" : iv.lower > ss.homeRate.winPct ? "Clearly more than any home team" : iv.upper < ss.homeRate.winPct ? "Clearly fewer than any home team" : "About the same as any home team";
    const inRange = has && iv.lower <= ss.homeRate.winPct && ss.homeRate.winPct <= iv.upper;
    shell(`<div class="lede"><h1>The friendliest schedule this season: ${esc(city(FC.team(top.abbreviation)))}. The toughest: ${esc(city(FC.team(bottom.abbreviation)))}.</h1>
        <p class="sub">${esc(city(FC.team(top.abbreviation)))}: ${top.favorableGames} games more rested, ${top.unfavorableGames} more tired. ${esc(city(FC.team(bottom.abbreviation)))}: ${bottom.favorableGames} and ${bottom.unfavorableGames}.</p></div>
      <div class="metarow"><span>${L.season} season${L.provisional ? ", still changing as games are played" : ""}</span>${howBtn}</div>
      ${S.firstVisit ? explainer() : ""}
      <section aria-labelledby="map-h" style="margin-top:1.25rem"><h2 id="map-h">All 30 schedules, friendliest first</h2>
        <p>Each row is a season, game by game. Marks above the line: more rest than the opponent. Below: less. Teal and orange only for the rested team at home with a gap of 3 or more, and its visitor.</p>
        <div class="terrain-head" aria-hidden="true"><span></span><span>Team</span><span>Opening night to the last game</span><span style="text-align:right">Net</span></div>
        <ol class="terrain">${rows.map((r, i) => {
          const t = FC.team(r.abbreviation);
          const lab = r.netEdgeGames == null ? `${r.name}. Not measured yet.` : `${ordinal(i + 1)}, ${r.name}. ${r.favorableGames} games more rested, ${r.unfavorableGames} more tired, net ${signed(r.netEdgeGames)}.`;
          return `<li><a data-zoom href="${href("team.html", { team: t.abbreviation, from: "strip" })}" aria-label="${esc(lab)} Open the season calendar.">
            <span class="rk">${r.netEdgeGames == null ? "" : i + 1}</span><span class="ab">${t.abbreviation}</span>
            ${r.netEdgeGames == null ? `<svg viewBox="0 0 328 32" preserveAspectRatio="none" aria-hidden="true"><line class="s-none" x1="0" y1="16" x2="328" y2="16"/></svg>` : leagueCells(r)}
            <span class="net">${r.netEdgeGames == null ? dashOnly : signed(r.netEdgeGames)}</span></a></li>`;
        }).join("")}</ol>
        <p class="note" style="margin-top:0.5rem">Net is games as the more rested team minus games as the more tired one.${rows.length - measured.length ? ` ${DASH} means not measured yet (${rows.length - measured.length} teams).` : ""}${L.missingFixtureGames ? ` ${L.missingFixtureGames} fixtures are still missing.` : ""} ${num(L.league.projectedGames)} of ${num(L.scheduledGames)} games are projected from the schedule.</p>
        ${provisional(L)}${sampleNote("These schedule figures are illustrative.")}
        <details class="more-d"><summary>Show this as a table</summary><div style="max-width:none;color:var(--ink)"><div class="tbl-wrap" tabindex="0" role="group" aria-label="Schedule table, scrolls sideways"><table>
          <thead><tr><th scope="col">Team</th><th scope="col">More rested</th><th scope="col">More tired</th><th scope="col">Net</th><th scope="col">Back-to-back edge</th></tr></thead>
          <tbody>${rows.map((r) => `<tr><th scope="row" class="l">${esc(r.name)}</th><td>${r.favorableGames == null ? DASH : r.favorableGames}</td><td>${r.unfavorableGames == null ? DASH : r.unfavorableGames}</td><td>${r.netEdgeGames == null ? DASH : signed(r.netEdgeGames)}</td><td>${signed(r.backToBackEdge)}</td></tr>`).join("")}</tbody></table></div>
          <p class="note" style="margin-top:0.5rem">Back-to-back edge: opponents' back-to-backs against this team, minus this team's own.</p></div></details>
      </section>
      ${workloadSection()}
      ${loadSection()}
      <section aria-labelledby="sf-h"><h2 id="sf-h">The season so far, against home court</h2>
        ${!ss.completedGames ? `<p>No games have been played yet, so there is nothing to compare with home court. This fills in once the season is under way.</p>`
        : `<p>In this sample season, ${num(ss.completedGames)} games have been played. Home teams with more rest have won ${of100(ss.overall.winPct)} of 100 (${ss.overall.restedTeamWins} of ${ss.overall.games}). Any home team has won ${of100(ss.homeRate.winPct)} of 100 (${num(ss.homeRate.homeWins)} of ${num(ss.homeRate.games)}).</p>
        ${ofBars([{ label: "Home teams with more rest", pct: ss.overall.winPct, n: ss.overall.games }, { label: "Any home team", pct: ss.homeRate.winPct, n: ss.homeRate.games, cls: "base" }])}
        <p class="note" style="margin-top:0.5rem">${ss.overall.games} games, played so far.${verdictSf ? ` ${verdictSf}.` : " Too few games to read yet."}${ss.missingFatigueGames ? ` ${ss.missingFatigueGames} games are not measured and are left out.` : ""} ${E.caveat}</p>
        ${has ? `<details class="more-d"><summary>Show the likely range</summary><div style="max-width:none;color:var(--ink)"><p>With ${ss.overall.games} games the rested rate could plausibly be anywhere from ${of100(iv.lower)} to ${of100(iv.upper)} of 100 (a 95% interval)${inRange ? ", which still includes the home-court rate" : ""}.</p></div></details>` : ""}`}
        <p><a class="textlink" href="${href("evidence.html")}">What ${E.sample.seasons} seasons say</a></p></section>`);
  }

  B2.pages.league = function () { pageLeague(); wireWorkload(); };
})();
