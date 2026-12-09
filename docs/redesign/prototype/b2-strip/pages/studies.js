/* b2-strip page: studies (hub of five) */
(function () {
  "use strict";
  const { S, num, of100, href, shell, explainer } = B2;
  const D = window.B2DATA, X = window.B2S;
  // The sample shot map is shared with the Shot value page; written during parsing so it runs before boot.js.
  document.write('<script src="data/shot-value.js"><\/script>');
  const arrow = `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M2 8h11M9 4l4 4-4 4"/></svg>`;

  // One tile per study: the question, one big number, one small picture, the count line. The whole tile is the link.
  const tile = (c) => `<li><a class="tile ${c.cls}" data-study="${c.key}" href="${href(c.page)}"><span class="go" aria-hidden="true">${arrow}</span>
      <h2 class="q">${c.q}</h2><p class="big">${c.big}</p>${c.pic}${c.k ? `<p class="k">${c.k}</p>` : ""}${c.one ? `<p class="one">${c.one}</p>` : ""}<p class="n">${c.n}</p></a></li>`;
  const kk = (cls, t) => `<span><i class="${cls}"></i>${t}</span>`;

  // 1. Shooting: 263 players as 263 squares, for the last measured season.
  function shootingCard() {
    const L = D.shootingLeague.seasons, l = L[L.length - 1], cur = D.shootingCurrent, thin = !S.shooting.qualified;
    return { key: "shooting", page: "shooting.html", cls: "t1", q: "Do players shoot better with rest?", big: "Both ways",
      pic: X.waffle([{ n: l.better, cls: "w-rest" }, { n: l.same, cls: "w-grey" }, { n: l.worse, cls: "w-tired" }], { cols: 44, size: 6.5, gap: 1,
        aria: `${l.n} players in ${l.season}: ${l.better} shot better with rest, ${l.worse} worse, ${l.same} about the same.` }),
      k: kk("w-rest", `${l.better} better`) + kk("w-tired", `${l.worse} worse`) + kk("w-grey", `${l.same} the same`),
      n: `${l.season} · ${l.n} players with 50+ shots in both groups${thin ? ` · ${cur.season} not measured yet` : ""}` };
  }
  // 2. Playoffs: the two ends of the 2x2, against the all-series tick.
  function playoffCard() {
    const g = D.playoffsFacts.grindMatrix, base = X.playoffBase(), a = g.ownLowOppHigh, b = g.ownLowOppLow;
    return { key: "playoffs", page: "playoffs.html", cls: "t2", q: "Does the opponent's long series go with winning?",
      big: `${of100(a.winPct)} <small>of 100 vs</small> ${of100(b.winPct)}`,
      pic: X.pairBars([{ label: `Opponent off a long series · ${a.n} series`, v: a.winPct, text: of100(a.winPct), cls: "f-ink" }, { label: `Opponent finished early · ${b.n} series`, v: b.winPct, text: of100(b.winPct), cls: "f-grey" }],
        { scale: 100, ref: { v: base.pct, label: `${of100(base.pct)} all series` }, aria: `Home-court teams that finished early won ${of100(a.winPct)} of 100 series against an opponent off a long series (${a.n} series) and ${of100(b.winPct)} of 100 against one that finished early (${b.n} series). All series: ${of100(base.pct)}.` }),
      one: "Rested home-court teams, by how long the opponent's last series ran.", n: `${base.n} series, round 2 on · tick = ${of100(base.pct)}, all series` };
  }
  // 3. Absences: a missing star next to home court and a back-to-back, on one scale.
  function absencesCard() {
    const A = D.absencesFacts, e = A.effectsInPoints, s = A.sample;
    return { key: "absences", page: "absences.html", cls: "t3", q: "How big is a missing star?", big: `−${X.f1(e.bestPlayerOut.points)} <small>points</small>`,
      pic: X.cmpBars([{ label: "Best player out", v: e.bestPlayerOut.points, text: X.f1(e.bestPlayerOut.points) + " pts", cls: "f-ink" }, { label: "Home court", v: e.homeCourt.points, text: X.f1(e.homeCourt.points) + " pts", cls: "f-grey" }, { label: "Back-to-back", v: e.backToBack.points, text: X.f1(e.backToBack.points) + " pts", cls: "f-grey" }],
        { scale: 3.2, aria: `Points of margin: best player out ${X.f1(e.bestPlayerOut.points)}, home court ${X.f1(e.homeCourt.points)}, back-to-back ${X.f1(e.backToBack.points)}. Bars start at 0.` }),
      n: `${num(s.games)} games, ${s.firstSeason} to ${s.lastSeason}` };
  }
  // 4. Shot value: sample court. The mini court comes from the Shot value page's module when it is loaded; without it, a plain prompt.
  const WHERE = { rim: "at the rim", paint: "in the paint", mid: "mid-range", corner: "corner three", arc: "three above the break" };
  function shotValueCard() {
    const sv = S.shotValue, F = D.shotValueFns, ctx = { latest: sv.season, hasModels: sv.modelReady };
    const cells = F.cells(sv.season, ctx), total = cells.reduce((a, c) => a + c.fga, 0), ready = cells.some((c) => c.zoneEfg != null);
    const zones = X.ZONES.map((z) => { const zc = cells.filter((c) => c.zone === z.key), w = zc.reduce((a, c) => a + c.fga, 0); return { key: z.key, pts: ready && w ? (2 * zc.reduce((a, c) => a + c.fga * c.zoneEfg, 0)) / w : null }; });
    const top = zones.slice().sort((p, q) => q.pts - p.pts)[0];
    const court = typeof D.svMiniCourt === "function" ? D.svMiniCourt({ width: 330 }) : "";
    return { key: "shot-value", page: "shot-value.html", cls: "t4", q: "Where are shots worth the most?",
      big: ready ? `${X.f1(top.pts)} <small>pts a shot, ${WHERE[top.key]}</small>` : "Not ready",
      pic: court || "", one: court ? "" : `Open the shot map.${ready ? "" : " What each spot is worth needs more games."}`,
      n: `Sample map · ${num(total)} shots · ${sv.season} · illustrative` };
  }
  // 5. Officiating: 100 errors as 100 squares, for the last full season.
  function officiatingCard() {
    const full = D.officiatingSeasons.seasons.filter((x) => x.games >= 50), h = full[full.length - 1], t = h.missed + h.wrong, m = Math.round((h.missed / t) * 100);
    return { key: "officiating", page: "officiating.html", cls: "t5", q: "What do the NBA's close-game reviews find?", big: `${m} <small>of 100 errors were missed calls</small>`,
      pic: X.waffle([{ n: m, cls: "w-ink" }, { n: 100 - m, cls: "w-hollow" }], { cols: 25, size: 9.6, gap: 2.4, max: 330, aria: `Of every 100 errors, ${m} were missed calls and ${100 - m} wrong whistles.` }),
      k: kk("w-ink", "missed call") + kk("w-hollow", "wrong whistle"), n: `${h.season} · ${t} errors in ${h.games} reviewed endings` };
  }

  function pageStudies() {
    document.title = "More studies · FullCourt";
    shell(`<div class="lede"><h1>Five things the record shows.</h1><p class="sub">What happened, not what caused it.</p></div>${S.firstVisit ? explainer() : ""}
      <ul class="tiles">${[shootingCard(), playoffCard(), absencesCard(), shotValueCard(), officiatingCard()].map(tile).join("")}</ul>`);
  }

  B2.pages.studies = pageStudies;
})();
