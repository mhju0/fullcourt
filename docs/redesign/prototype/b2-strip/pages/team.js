/* b2-strip page: team */
(function () {
  "use strict";

  // Keep a tip time and its ET together.
  function glueET(root) {
    const w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) if (/\d (AM|PM) ET\b/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/(\d) (AM|PM) ET\b/g, "$1\u00a0$2\u00a0ET");
  }
  const { plural, S, Q, E, DASH, esc, num, of100, lower, join, ordinal, missing, dashOnly, fmtDate, href, city, full, history, historyLine, strip, rank, shell, explainer, howBtn, sampleNote, teamGames, gameWords, overviewSvg } = B2;
  // ── Team ────────────────────────────────────────────────────────────────────────
  function wirePick() {
    const sel = document.getElementById("tsel");
    if (sel) sel.addEventListener("change", () => sel.form.requestSubmit());
  }
  const gameHref = (t, g) => href("game.html", { id: g.id, date: g.date, team: t.abbreviation });
  function pageTeam() {
    const abbr = (Q.get("team") || "DEN").toUpperCase();
    const t = FC.team(abbr);
    const keepQ = ["theme", "state", "visit"].filter((k) => Q.get(k)).map((k) => `<input type="hidden" name="${k}" value="${esc(Q.get(k))}">`).join("");
    const teamSel = (cur) => `<form class="teampick" method="get" action="team.html"><label for="tsel">Team</label>
      <select id="tsel" name="team">${S.teams.slice().sort((a, b) => full(a).localeCompare(full(b))).map((x) => `<option value="${x.abbreviation}"${x.abbreviation === cur ? " selected" : ""}>${esc(full(x))}</option>`).join("")}</select>${keepQ}
      <button class="btn" type="submit">Go</button></form>`;
    const picker = (cur) => `<details class="picker"><summary>All 30 teams</summary><ul class="teams">${S.teams.map((x) => `<li><a href="${href("team.html", { team: x.abbreviation })}"${x.abbreviation === cur ? ' aria-current="true"' : ""} aria-label="${esc(full(x))}">${x.abbreviation}</a></li>`).join("")}</ul></details>`;
    if (!t) {
      document.title = "Team not found \u00b7 FullCourt";
      shell(`<div class="lede"><h1>We don't know that team.</h1><p class="sub">Pick one of the 30 below.</p></div>${teamSel("")}${picker("")}`);
      document.querySelector("details.picker").open = true; wirePick();
      return;
    }
    document.title = `${full(t)} \u00b7 FullCourt`;
    const games = teamGames(abbr);
    const ni = games.findIndex((g) => g.status !== "final");
    const next = ni >= 0 ? games[ni] : null;
    const tonight = next && next.date === S.today;
    const slateGame = next ? S.slate.find((g) => g.id === next.id) : null;
    let h1, hist = null, called = false;
    if (!next) h1 = `${city(t)}'s season is complete.`;
    else {
      const when = tonight ? "tonight" : `on ${fmtDate(next.date)}`;
      const where = next.neutralCity ? `plays ${city(next.opponent)} in ${next.neutralCity}` : `${next.isHome ? "hosts" : "visits"} ${city(next.opponent)}`;
      let gap;
      if (next.sign == null) gap = next.cupSchedulePending ? "Rest gap coming once the Cup schedule is set." : `${dashOnly} Not measured for this game.`;
      else if (next.sign === 0) gap = "It looks about even.";
      else {
        const restedHome = (next.sign > 0) === next.isHome;
        called = !!next.call;
        const who = next.sign > 0 ? city(t) : city(next.opponent);
        gap = `${called ? `<span class="called">${who}</span>` : who} is ${lower(next.size.words)}.`;
        hist = history(next.size.key, restedHome ? "home" : "away", next.neutralCity);
      }
      h1 = `${city(t)} ${where} ${when}. ${gap}`;
    }
    const t0 = Date.parse(games[0].date) - 2 * 864e5;
    const dayOf = (iso) => Math.round((Date.parse(iso) - t0) / 864e5);
    const total = dayOf(games[games.length - 1].date) + 3;
    const months = [];
    for (let d = new Date(t0); d.getTime() < t0 + total * 864e5; d = new Date(d.getTime() + 864e5)) {
      if (d.getUTCDate() === 1 || !months.length) months.push({ day: Math.round((d.getTime() - t0) / 864e5), label: d.toLocaleDateString("en-US", { timeZone: "UTC", month: "long" }) });
    }
    const cupIdx = games.map((g, i) => (g.cupSchedulePending && g.sign == null ? i : -1)).filter((i) => i >= 0);
    const cupA = cupIdx.length ? dayOf(games[cupIdx[0]].date) : 0, cupB = cupIdx.length ? dayOf(games[cupIdx[cupIdx.length - 1]].date) : 0;
    const cupBand = cupIdx.length ? `<span class="cupband" aria-hidden="true" style="left:calc(${cupA} * var(--day));width:calc(${cupB - cupA + 1} * var(--day))"><b>NBA Cup schedule pending</b></span>` : "";
    const td = dayOf(S.today);
    const todayLine = td >= 0 && td < total ? `<span class="todayline" aria-hidden="true" style="left:calc(${td} * var(--day) + var(--day) / 2)"><b>Today</b></span>` : "";
    let track = `${cupBand}<div class="months" aria-hidden="true">${months.map((m, i) => `<span class="mon" style="width:calc(${(i + 1 < months.length ? months[i + 1].day : total) - m.day} * var(--day))"><b>${m.label}</b></span>`).join("")}</div><span class="line" aria-hidden="true"></span>${todayLine}`;
    games.forEach((g, i) => {
      if (i && dayOf(g.date) - dayOf(games[i - 1].date) === 1) track += `<span class="b2b" aria-hidden="true" style="left:calc(${dayOf(games[i - 1].date)} * var(--day) + var(--day) / 2);width:var(--day)"></span>`;
    });
    const off = { small: 1.625, medium: 2.25, large: 3 };
    track += games.map((g, i) => {
      const played = g.status === "final";
      const s = g.size ? { small: "s1", medium: "s2", large: "s3" }[g.size.key] : "";
      const bar = g.sign > 0 ? `<span class="bar up ${s}${g.role === "rest" ? "" : " n"}"></span><span class="sign up${g.role === "rest" ? "" : " n"}" style="bottom:calc(50% + ${off[g.size.key]}rem)">+</span>`
        : g.sign < 0 ? `<span class="bar down ${s}${g.role === "tired" ? "" : " n"}"></span><span class="sign down${g.role === "tired" ? "" : " n"}" style="top:calc(50% + ${off[g.size.key]}rem)">\u2212</span>`
        : g.sign === 0 ? `<span class="sign eq">=</span>` : g.cupSchedulePending ? `<span class="sign cup">CUP</span>` : `<span class="sign eq">${DASH}</span>`;
      const res = i === ni ? `<span class="res next">NEXT</span>` : played ? `<span class="res">${g.teamScore > g.opponentScore ? "W" : "L"}</span>` : `<span class="res"></span>`;
      return `<button type="button" class="gm ${played ? "" : "todo"} ${i === ni ? "is-next" : ""}" data-i="${i}" aria-pressed="${i === ni}" tabindex="${i === (ni < 0 ? 0 : ni) ? 0 : -1}" style="left:calc(${dayOf(g.date)} * var(--day))" aria-label="${esc((i === ni ? "Next game. " : "") + gameWords(t, g))}">
        ${res}<span class="zone" aria-hidden="true">${bar}<span class="dot"></span></span><span class="opp" aria-hidden="true">${g.isHome ? "" : "@"}${g.opponent.abbreviation}</span><span class="dom" aria-hidden="true">${new Date(g.date + "T12:00:00Z").getUTCDate()}</span></button>`;
    }).join("");

    const played = games.filter((g) => g.status === "final");
    const rec = (list) => { const w = list.filter((g) => g.teamScore > g.opponentScore).length; return `${w}-${list.length - w}`; };
    const up = played.filter((g) => g.sign > 0), down = played.filter((g) => g.sign < 0), eq = played.filter((g) => g.sign === 0);
    const rankIdx = S.scheduleEdge.teams.findIndex((x) => x.abbreviation === abbr);
    const edge = S.scheduleEdge.teams[rankIdx];
    const edgeLine = edge.netEdgeGames == null
      ? `${dashOnly} ${city(t)}'s schedule is not measured yet.`
      : `${city(t)}'s schedule ranks ${ordinal(rankIdx + 1)} friendliest of 30: ${edge.favorableGames} games as the more rested team and ${edge.unfavorableGames} as the more tired one.`;
    const sel = ni < 0 ? 0 : ni;
    const cupLine = cupIdx.length ? `<p class="cupnote"><b>NBA Cup window.</b> ${plural(cupIdx.length, "game", "games")} from ${fmtDate(games[cupIdx[0]].date)} to ${fmtDate(games[cupIdx[cupIdx.length - 1]].date)} ${cupIdx.length === 1 ? "waits" : "wait"} on the Cup schedule. They show CUP in place of a gap and fill in once it is set.</p>` : "";
    const openLink = (g) => `<a class="textlink" href="${gameHref(t, g)}">Open this game</a>`;

    shell(`<div class="lede"><h1>${h1}</h1></div>
      <div class="metarow"><span>${full(t)}${next ? ", " + fmtDate(next.date) + (next.tipOffEt ? ", " + next.tipOffEt : "") : ""}</span>${next && next.projectedFatigue && next.sign != null ? `<span class="tagq">Projected from the schedule</span>` : ""}${howBtn}</div>
      ${S.firstVisit ? explainer() : ""}
      <section aria-labelledby="cal-h" style="margin-top:0.75rem"><h2 id="cal-h">The whole season</h2>
        <p>Marks above the line: more rest than the opponent. Below: less. Tap to jump.</p>
        <div class="season-wrap">
          <div class="ovcap" aria-hidden="true"><span>Opening night</span><span>${played.length} played \u00b7 ${games.length - played.length} to go</span><span>Game ${games.length}</span></div>
          <div class="overview">${overviewSvg(games, ni)}${ni >= 0 ? `<span class="nx" style="left:${((ni + 0.5) / games.length) * 100}%" aria-hidden="true">NEXT</span>` : ""}
            <span class="cursor" id="ovcur" style="left:${((sel + 0.5) / games.length) * 100}%"></span>
            <input type="range" id="ov" min="1" max="${games.length}" step="1" value="${sel + 1}" aria-label="Jump to a game, 1 to ${games.length}"></div>
          <div class="season" id="season" tabindex="0" role="group" aria-label="${esc(`${full(t)} season calendar, ${games.length} games. Scrolls sideways. Use the left and right arrow keys to move between games.`)}">
            <div class="season-track" style="width:calc(${total} * var(--day))">${track}</div></div>
          <div class="pick"><p id="pick" aria-live="polite">${next ? "<strong>Next game.</strong> " + esc(gameWords(t, next)) : ""}</p><span id="pickgo">${openLink(games[sel])}</span></div>
          <div class="season-tools"><span class="key" aria-hidden="true"><span><i class="mark up"></i>+ more rested team at home, gap of 3+</span><span><i class="mark down"></i>\u2212 its visitor</span><span><i class="mark up n"></i>+ <i class="mark down n"></i>\u2212 any other gap, in ink</span><span>= about even</span><span>striped: not played yet</span><span>longer bar: bigger gap</span><span><i class="tl"></i>today</span></span>
            <span class="tools-btns"><button class="btn" type="button" id="earlier">Earlier</button><button class="btn" type="button" id="later">Later</button>${next ? `<button class="btn" type="button" id="tonext">Jump to next game</button>` : ""}</span></div>
          ${historyLine(hist)}${next ? `<p><a class="textlink" href="${gameHref(t, next)}">${tonight ? "Tonight's game in full" : "The next game in full"}</a></p>` : ""}
          ${cupLine}
          ${sampleNote("This season is illustrative.")}
          ${teamSel(abbr)}
          ${picker(abbr)}
        </div></section>
      <section aria-labelledby="rec-h"><h2 id="rec-h">Record by rest, so far</h2><p>${played.length ? `How ${city(t)} has finished in its ${played.length} games played, split by venue and by who had more rest. Home and road are read apart, each against what any team wins there.` : `${city(t)} has not played yet. The split fills in as games are played.`}</p>
        ${played.length ? `<div class="tbl-wrap"><table class="rbr"><caption class="vh">${esc(city(t))}'s games played, by venue and rest</caption>
          <thead><tr><th scope="col" class="l">Who had more rest</th><th scope="col">At home<small>Any home team wins ${of100(E.baseline.homeWinPct)} of 100</small></th><th scope="col">On the road<small>Any visitor wins ${of100(E.baseline.roadWinPct)} of 100</small></th></tr></thead>
          <tbody>${[["More rested", up, "up"], ["About even", eq, "eq"], ["More tired", down, "down"]].map(([lab, list, k]) => `<tr><th scope="row" class="l"><i class="mark ${k === "eq" ? "eq" : k + " n"}" aria-hidden="true"></i>${lab}</th>${[true, false].map((home) => { const l = list.filter((g) => g.isHome === home), w = l.filter((g) => g.teamScore > g.opponentScore).length; return `<td data-l="${home ? "At home" : "On the road"}">${l.length ? `${w} of ${l.length} won` : missing()}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>
        <p class="note" style="margin-top:0.5rem">Samples this small swing widely: a few games can move a record a lot. Wins and losses also follow who the opponent was. ${E.caveat}</p>` : ""}</section>
      <section aria-labelledby="edge-h"><h2 id="edge-h">Schedule rank</h2><p>${edgeLine}</p><p><a class="textlink" href="${href("league.html")}">See all 30 schedules</a></p></section>`);

    const sc = document.getElementById("season"), pick = document.getElementById("pick"), ov = document.getElementById("ov"), cur = document.getElementById("ovcur");
    const all = [...sc.querySelectorAll(".gm")];
    const center = (b, frac) => { sc.scrollLeft = Math.max(0, b.offsetLeft + b.offsetWidth / 2 - sc.clientWidth * frac); };
    function select(i, scroll) {
      all.forEach((n, k) => { n.setAttribute("aria-pressed", String(k === i)); n.tabIndex = k === i ? 0 : -1; });
      pick.innerHTML = (i === ni ? "<strong>Next game.</strong> " : "") + esc(gameWords(t, games[i]));
      document.getElementById("pickgo").innerHTML = openLink(games[i]);
      ov.value = String(i + 1); ov.setAttribute("aria-valuetext", gameWords(t, games[i]));
      cur.style.left = `${((i + 0.5) / games.length) * 100}%`;
      if (scroll) center(all[i], 0.5);
    }
    const prev = sc.style.scrollBehavior; sc.style.scrollBehavior = "auto"; if (all[sel]) center(all[sel], 0.68); sc.style.scrollBehavior = prev;
    ov.setAttribute("aria-valuetext", gameWords(t, games[sel]));
    wirePick(); glueET();
    const step = (dir) => sc.scrollBy({ left: dir * sc.clientWidth * 0.8 });
    document.getElementById("earlier").addEventListener("click", () => step(-1));
    document.getElementById("later").addEventListener("click", () => step(1));
    const nb = document.getElementById("tonext"); if (nb) nb.addEventListener("click", () => select(ni, true));
    ov.addEventListener("input", () => select(Number(ov.value) - 1, true));
    sc.addEventListener("keydown", (e) => {
      const b = e.target.closest(".gm"); if (!b) return;
      const i = all.indexOf(b);
      const j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : -1;
      if (j < 0 || j >= all.length) return;
      e.preventDefault(); select(j, false); all[j].focus();
    });
    sc.addEventListener("click", (e) => { const b = e.target.closest(".gm"); if (b) select(all.indexOf(b), false); });
    const crossDoc = "CSSViewTransitionRule" in window;
    if (Q.get("from") === "strip" && !crossDoc) sc.classList.add("zoom-fallback");
  }

  B2.pages.team = pageTeam;
})();
