/* b2-strip page: game */
(function () {
  "use strict";

  // Keep a tip time and its ET together.
  function glueET(root) {
    const w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) if (/\d (AM|PM) ET\b/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/(\d) (AM|PM) ET\b/g, "$1\u00a0$2\u00a0ET");
  }
  const NT = window.B2DATA.nights;
  const validDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "") && new Date(d + "T12:00:00Z").toISOString().slice(0, 10) === d;
  const { S, Q, E, esc, num, lower, join, missing, dashOnly, fmtDate, href, city, full, teamLink, answer, history, whenText, matchup, strip, strips, headline, shell, howBtn, explainer, sampleNote, ofBars } = B2;
  // ── Game ────────────────────────────────────────────────────────────────────────
  function factorTable(away, af, home, hf) {
    const yes = (b) => (b ? "Yes" : "No");
    const rowsOf = (f) => [
      f.daysRest == null ? "First game of the season" : f.daysRest === 0 ? "None, played the night before" : String(f.daysRest),
      String(f.gamesInLast7Days), String(f.gamesInLast30Days), num(f.travelDistanceMiles), yes(f.isBackToBack),
      f.is4In6 ? "4th game in 6 nights" : f.is3In4 ? "3rd game in 4 nights" : "No",
      f.altitudePenalty ? esc(f.altitudeArenaLabel || "Yes") : "No", yes(f.hasTimeZoneDisplacement), yes(f.isOvertimePenalty), String(f.roadTripConsecutiveAway),
    ];
    const names = ["Days off before this game", "Games in the last 7 days", "Games in the last 30 days", "Miles flown, last 7 days", "Back-to-back", "Crowded stretch", "Altitude", "Crossed 2 or more time zones", "Last game went to overtime", "Road games in a row"];
    const A = rowsOf(af), H = rowsOf(hf);
    return `<div class="tbl-wrap"><table class="cmp"><caption class="vh">Each team's week before this game</caption>
      <thead><tr><td></td><th scope="col">${teamLink(away)}</th><th scope="col">${teamLink(home)}</th></tr></thead>
      <tbody>${names.map((n, i) => `<tr><th scope="row" class="l">${n}</th><td>${A[i]}</td><td>${H[i]}</td></tr>`).join("")}</tbody></table></div>`;
  }
  // The same finals the team's calendar lists, before this game.
  function last5(t, date) {
    const r = S.recent(t.abbreviation, date);
    const w = r.filter((x) => x.won).length;
    if (!r.length) return `<div><h3>${city(t)}: no games played yet</h3></div>`;
    return `<div><h3>${city(t)}: ${w} ${w === 1 ? "win" : "wins"} in the last ${r.length}</h3><p class="last5">${r.map((x) => `<span><b>${x.won ? "W" : "L"}</b> ${x.teamScore}-${x.opponentScore} ${x.isHome ? "vs" : "at"} ${x.opponentAbbreviation}</span>`).join("")}</p></div>`;
  }
  function pageGame() {
    const idRaw = Q.get("id");
    const dq = validDate(Q.get("date")) ? Q.get("date") : null;
    // No id: the first game in Tonight's rank order for that night.
    let g;
    if (idRaw) g = NT.byId(S, idRaw) || NT.fromTeamSeason(S, Q.get("team"), idRaw);
    else {
      let nt = NT.night(S, dq || S.today);
      // A night with no games opens the most recent night that had some.
      if (!nt.games.length) { const prev = NT.nextWithGames(S, dq || S.today, -1); if (prev) nt = NT.night(S, prev); }
      g = nt.games.slice().sort((a, b) => B2.rank(a) - B2.rank(b))[0];
    }
    const up = idRaw ? S.upcomingLarge.find((u) => String(u.gameId) === idRaw) : null;
    if (!g && up) return pageUpcoming(up);
    if (!g) {
      document.title = "Game not found · FullCourt";
      return shell(`<div class="lede"><h1>We can't find that game.</h1><p class="sub">It may be from another night. Tonight's games are one tap away.</p></div>
        <p style="margin-top:1rem"><a class="btn" href="${href("index.html")}">See tonight's games</a></p>`);
    }
    const ans = answer(g), past = g.status === "final";
    const h = ans.size ? history(ans.size.key, ans.kind, g.neutralCity) : null;
    document.title = `${matchup(g)} · FullCourt`;
    let result = "";
    if (past) {
      const homeWon = g.homeScore > g.awayScore, win = homeWon ? g.homeTeam : g.awayTeam;
      result = `<p class="sub"><strong>${city(win)} won ${Math.max(g.homeScore, g.awayScore)}-${Math.min(g.homeScore, g.awayScore)}${g.overtimePeriods ? " in overtime" : ""}.</strong></p>`;
    }
    const proj = g.projectedFatigue && ans.kind !== "cup" && ans.kind !== "missing";
    const backDate = dq || g.date;
    const tq = Q.get("team") && FC.team(Q.get("team").toUpperCase());
    const back = `<p class="backrow">${tq ? `<a class="btn" href="${href("team.html", { team: tq.abbreviation })}">Back to ${esc(city(tq))}'s season</a>` : ""}<a class="btn" href="${href("index.html", { date: backDate === S.today ? null : backDate })}">Back to ${backDate === S.today ? "tonight" : esc(fmtDate(backDate))}</a></p>`;
    let o = `${back}<div class="lede"><h1>${ans.kind === "missing" ? dashOnly + " " : ""}${headline(g, ans)}</h1>${result}</div>
      <div class="metarow"><span>${matchup(g)}${g.neutralCity ? `, in ${g.neutralCity}` : ""}</span><span>${past ? "Final, " + fmtDate(g.date) : fmtDate(g.date) + (g.tipOffEt ? ", " + g.tipOffEt : "")}</span>${proj ? `<span class="tag">Projected from the schedule</span>` : ""}${!past && FC.phase(g, S.now) !== "scheduled" ? `<span>${whenText(g)}</span>` : ""}${howBtn}</div>
      ${S.firstVisit ? explainer() : ""}
      <div class="two"><div>
        <div class="panel"><p class="answer" style="margin-top:0">${ans.body}</p>${strips(g, ans, true)}
          <p class="note" style="margin-top:0.5rem">${proj ? "Updates after each game. " : ""}Tap a strip to see that team's whole season.</p></div>
      </div><div>`;
    o += `<section id="history" aria-labelledby="hist-h" style="margin-top:0"><h2 id="hist-h">What history says</h2>`;
    if (h && h.pct != null) {
      o += `<p>${h.text}</p>${ofBars([{ label: `Home teams ${lower(ans.size.words)}`, pct: h.pct, n: h.n, cls: h.small ? "ink" : "" }, { label: "Any home team", pct: h.base, n: E.baseline.games, cls: "base" }])}
        <p class="note" style="margin-top:0.5rem">${E.sample.seasons} seasons, ${E.sample.firstSeason} to ${E.sample.lastSeason}. ${E.caveat}</p>
        <p><a class="textlink" href="${href("evidence.html")}">Does rest matter? See the full record</a></p>`;
    } else if (h && h.visitor) {
      o += `<p>${h.text}</p>${ofBars([{ label: "Rested visitors", pct: E.restedOnRoad.winPct, n: E.restedOnRoad.games, cls: "ink" }, { label: "Any visitor", pct: E.restedOnRoad.roadBaselinePct, n: E.baseline.games, cls: "base" }])}
        <p class="note" style="margin-top:0.5rem">${E.caveat}</p><p><a class="textlink" href="${href("evidence.html")}">Does rest matter? See the full record</a></p>`;
    } else if (h) {
      o += `<p>${h.text}</p><p><a class="textlink" href="${href("evidence.html")}">Does rest matter? See the full record</a></p>`;
    } else {
      const why = ans.kind === "even" ? "With no real rest gap, there is nothing for history to compare." : ans.kind === "cup" ? "History comes with the rest gap, once the Cup schedule is set." : "With no rest reading for this game, there is no history line.";
      o += `<p>${why}</p><p><a class="textlink" href="${href("evidence.html")}">Does rest matter? See the full record</a></p>`;
    }
    o += `</section></div></div>`;
    if (g.homeFatigue && g.awayFatigue) {
      o += `<section aria-labelledby="wk-h"><h2 id="wk-h">Each team's week, in full</h2><p>These are the schedule facts behind the answer.</p>
        ${factorTable(g.awayTeam, g.awayFatigue, g.homeTeam, g.homeFatigue)}
        <details class="more-d"><summary>The numbers behind it</summary><div>
          <p>We turn each team's recent schedule into one load score. Zero means fully rested, and about 15 means a very heavy stretch. The rest gap is the difference between the two scores.</p>
          <p style="margin-top:0.5rem;color:var(--ink)">${city(g.awayTeam)} ${g.awayFatigue.score.toFixed(2)}, ${city(g.homeTeam)} ${g.homeFatigue.score.toFixed(2)}. Gap: ${Math.abs(g.restAdvantage.differential).toFixed(2)}${ans.size ? ` (${lower(ans.size.words)})` : ""}.</p>
          <p style="margin-top:0.5rem">Under 0.5 is about even, 0.5 to 3 is a bit, 3 to 5 is clear, and 5 or more is a big gap. The gap is a difference in schedule load. It is not a chance of winning.</p></div></details></section>`;
    } else {
      o += `<section aria-labelledby="wk-h"><h2 id="wk-h">Each team's week</h2><p>${ans.kind === "cup" ? "Rest gap coming once the Cup schedule is set. The team pages still show each season so far." : `${dashOnly} Not measured for this game.`}</p>
        <p class="frowlinks">${teamLink(g.awayTeam, `${city(g.awayTeam)}'s season`)} &nbsp; ${teamLink(g.homeTeam, `${city(g.homeTeam)}'s season`)}</p></section>`;
    }
    if (S.recent(g.homeTeam.abbreviation, g.date).length || S.recent(g.awayTeam.abbreviation, g.date).length) {
      o += `<section aria-labelledby="l5-h"><h2 id="l5-h">Last 5 results</h2><p>Recent form, for context. It plays no part in the rest answer.</p>
        <div class="factors">${last5(g.awayTeam, g.date)}${last5(g.homeTeam, g.date)}</div>${sampleNote("These results are illustrative.")}</section>`;
    }
    shell(o);
    glueET();
    const st = document.querySelector(".strips"); if (st) st.insertAdjacentHTML("afterend", B2.legendInline());
    document.querySelectorAll(".frowlinks a, .factors h3 a, table.cmp thead a").forEach((a) => a.classList.add("textlink"));
  }
  function pageUpcoming(u) {
    const h = FC.team(u.home), a = FC.team(u.away);
    const size = FC.gapSize({ differential: u.gap });
    const hist = history(size.key, "home", null);
    document.title = `${city(a)} at ${city(h)} · FullCourt`;
    shell(`<div class="lede"><h1>${city(h)} is ${lower(size.words)}.</h1></div>
      <div class="metarow"><span>${city(a)} at ${city(h)}</span><span>${fmtDate(u.date)}</span></div>
      <p class="notice">Projected from the schedule. The day-by-day strips appear on game day.</p>
      <section id="history" aria-labelledby="hist-h"><h2 id="hist-h">What history says</h2><p>${hist.text}</p>
        ${ofBars([{ label: `Home teams ${lower(size.words)}`, pct: hist.pct, n: hist.n }, { label: "Any home team", pct: hist.base, n: E.baseline.games, cls: "base" }])}
        <p class="note" style="margin-top:0.5rem">${E.caveat}</p>
        <p><a class="textlink" href="${href("evidence.html")}">Does rest matter? See the full record</a></p></section>
      <section aria-labelledby="tm-h"><h2 id="tm-h">The teams</h2><ul class="rows"><li><a class="row" href="${href("team.html", { team: a.abbreviation })}"><span class="main">${full(a)}</span><span class="side">Season calendar</span></a></li>
        <li><a class="row" href="${href("team.html", { team: h.abbreviation })}"><span class="main">${full(h)}</span><span class="side">Season calendar</span></a></li></ul></section>`);
  }

  B2.pages.game = pageGame;
})();
