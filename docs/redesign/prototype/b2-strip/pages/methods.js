/* b2-strip page: methods ("How it's measured") */
(function () {
  "use strict";
  const { S, E, esc, num, of100, href, shell, KEY, tri } = B2;
  const R = B2DATA.restSplit, M = B2DATA.marketCheck, RF = B2DATA.refArchive;
  const g = (inner) => `<svg class="mg" viewBox="0 0 28 14" aria-hidden="true" focusable="false">${inner}</svg>`;
  const hollow = (x) => `<circle class="s-dot" cx="${x}" cy="7" r="4" style="fill:var(--surface);stroke:var(--ink);stroke-width:1.5"/>`;
  const GLYPH = {
    month: g(`<line class="s-base" x1="0" y1="7" x2="28" y2="7"/>${[3, 8, 13, 18, 23].map((x, i) => `<circle class="s-dot" cx="${x}" cy="7" r="3.2" style="opacity:${[0.3, 0.45, 0.6, 0.8, 1][i]}"/>`).join("")}`),
    miles: KEY.arc, b2b: KEY.b2b,
    run: g(`<line class="s-base" x1="0" y1="7" x2="28" y2="7"/><circle class="s-dot" cx="4" cy="7" r="3.6"/>${hollow(11).replace('r="4"', 'r="3.6"')}<circle class="s-dot" cx="18" cy="7" r="3.6"/><circle class="s-dot" cx="25" cy="7" r="3.6"/>`),
    alt: KEY.alt, road: KEY.road, tz: KEY.tz, ot: KEY.ot,
    blow: g(`<line class="s-base" x1="0" y1="7" x2="28" y2="7"/><circle class="s-dot" cx="14" cy="7" r="2.4"/><circle cx="14" cy="7" r="6" fill="none" stroke="var(--rule-strong)" stroke-dasharray="2 2"/>`),
    fresh: g(`<line class="s-base" x1="0" y1="7" x2="28" y2="7"/>${[4, 9, 14].map((x) => `<line class="s-tick" x1="${x}" y1="9" x2="${x}" y2="12"/>`).join("")}<circle class="s-ring" cx="23" cy="7" r="4.5"/><circle class="s-core" cx="23" cy="7" r="2"/>`),
  };
  const FACTORS = [
    ["month", "Games in the last 30 days", "adds", "Each game in the last 30 days adds load that fades quickly, so last night counts far more than last week."],
    ["miles", "Distance between arenas, last 7 days", "adds", "Straight-line miles between the arenas a team played in. Each extra mile adds a little less than the one before. These are distances, not recorded flights."],
    ["b2b", "A back-to-back", "adds", "Playing on consecutive nights adds load. The shorter the time between the two tip-offs, the more it adds."],
    ["run", "A crowded stretch", "adds", "Playing more games than a normal pace over the last 6 to 30 days adds load, up to a third more in total."],
    ["alt", "Altitude", "adds", "A visitor in Denver or Utah carries extra load. At a neutral site at altitude, both teams do."],
    ["road", "Road trip length", "adds", "Each road game in a row past the first 2 adds a little more."],
    ["tz", "Time zones", "adds", "A road game at least 2 hours from home on the clock adds a charge, more going east than west. It fades with each game already played in that time zone."],
    ["ot", "Overtime in the last game", "adds", "Coming off an overtime game adds load."],
    ["blow", "A blowout discount", "takes off", "Any game in the last 30 days that ended lopsided counts for less, down to three quarters at a margin of 35 or more, because starters usually sit late."],
    ["fresh", "A freshness bonus", "takes off", "After more than 3 days off, load comes off, a little more with each extra day."],
  ];

  const ZONES = [
    ["About even", "under 0.5", 0.5, 0], ["A bit more rested", "0.5 to 3", 2.5, 1],
    ["Clearly more rested", "3 to 5", 2, 2], ["Much more rested", "5 or more", 2, 3],
  ];
  // All ten timing checks from src/data/referee-timing.json (homeAway, byQuarter, lateWindow), none left out.
  const CHECKS = [["Home and away shooting fouls", 7], ["Home and away personal fouls", 7], ["Home and away loose-ball fouls", 6], ["Home and away offensive fouls", 7], ["Home and away technical fouls", 1], ["First-quarter whistle volume", 10], ["Second-quarter whistle volume", 2], ["Third-quarter whistle volume", 5], ["Fourth-quarter whistle volume", 8], ["Last two minutes", 2]].map(([label, observed]) => ({ label, observed }));
  const HUB = [
    ["Rest and schedule", [["rest-advantage", "Rest advantage", "How is a team’s fatigue score built, and how do its results compare with home court?"], ["schedule-edge", "Schedule edge", "How are schedules compared across a season, and what is an edge worth in wins?"], ["time-zones", "Time zones", "Does playing far east of home on short rest help explain results?"]]],
    ["Studies", [["player-shooting", "Player shooting by rest", "How are rest splits and uncertainty measured?"], ["shot-value", "Shot value", "What is a shot from each place on the floor worth?"], ["availability", "Availability and absences", "How is a missing player’s contribution estimated?"], ["playoffs", "Playoff rest", "How are playoff series compared by how long each team’s last round ran?"], ["officiating", "Officiating", "What counts as an error in the NBA’s close-game reports?"]]],
    ["Archive", [["referees", "Referees", "How were foul patterns compared across officials’ games?"]]],
    ["Sources", [["data-and-limits", "Data and limits", "Where does the data come from, how far back does it go, and what is left out?"]]],
  ];
  const TOC = [["articles", "The topic articles"], ["factors", "What goes into a team's load"], ["gap", "From load to gap"], ["never", "What we never do"], ["measured", "Measured and projected"], ["limits", "Limits"], ["market", "The win-total check"], ["referees", "The referee archive"]];

  // One scale: the gap between two teams' loads, cut into the four words used everywhere.
  function gapScale() {
    const X = (v) => 8 + (Math.min(v, 6) / 6) * 304;
    const seg = [[0, 0.5, "About even", "0\u20130.5", 0.1], [0.5, 3, "A bit", "0.5\u20133", 0.35], [3, 5, "Clearly", "3\u20135", 0.65], [5, 6, "Much", "5+", 1]];
    return `<figure class="gapscale"><svg viewBox="0 0 320 78" role="img" aria-label="The rest gap scale. Under 0.5 is about even, 0.5 to 3 is a bit more rested, 3 to 5 is clearly more rested, 5 or more is much more rested.">
      ${seg.map(([a, b, w, r, o]) => `<rect x="${X(a)}" y="22" width="${X(b) - X(a) - 1}" height="16" fill="var(--rest)" opacity="${o}"/><text x="${a === 0 ? X(a) : (X(a) + X(b)) / 2}" y="14" text-anchor="${a === 0 ? "start" : "middle"}" class="gw">${w}</text><text x="${a === 0 ? X(a) : (X(a) + X(b)) / 2}" y="54" text-anchor="${a === 0 ? "start" : "middle"}" class="gr">${r}</text>`).join("")}
      <line x1="8" y1="40" x2="312" y2="40" class="ga"/><text x="8" y="72" class="gr">Rest gap, in load points (0 = equal)</text></svg>
      <figcaption class="note">The gap between two teams' schedule loads. Same four words on every screen.</figcaption></figure>`;
  }
  function pageMethods() {
    document.title = "How it's measured · FullCourt";
    const big = R.home[2], base = of100(R.baseline.homeWinPct);
    const note = (t) => `<p class="note">${t}</p>`;
    shell(`<div class="lede"><h1>How the rest reading is built.</h1>
        <p class="sub">Each team's schedule becomes one load number. The gap between two loads is what we call more rested. It describes the schedule and never predicts a winner.</p></div>
      ${gapScale()}
      <div class="metarow"><span>From the schedule alone, for every game since ${E.sample.firstSeason}</span></div>
      <div class="mlayout">
      <nav class="toc" aria-label="On this page"><details${matchMedia("(min-width: 62rem)").matches ? " open" : ""}><summary>On this page</summary><ol>${TOC.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join("")}</ol></details></nav>
      <div class="mbody">
      <section id="articles" aria-labelledby="a-h" style="margin-top:1.5rem"><h2 id="a-h">The topic articles</h2>
        <p>Each article answers one question in full: the formulas, the samples, the limits. The short version of the whole method follows the list.</p>
        ${HUB.map(([grp, items], gi) => `<h3 class="tbl-h"${gi ? "" : ' style="margin-top:0.75rem"'}>${grp}</h3><ul class="studies" style="margin-top:0.25rem">${items.map(([k, t, q]) => `<li><a class="textlink" style="display:inline-flex;min-height:2.75rem;font-weight:650;font-size:1.0625rem" href="${href("method.html", { topic: k })}">${t}</a><p style="margin-top:0">${q}</p></li>`).join("")}</ul>`).join("")}</section>
      <section id="factors" aria-labelledby="f-h" style="margin-top:1.5rem"><h2 id="f-h">What goes into a team's load</h2>
        <p>The load is built only from the schedule: who played when, where, and how far the team travelled. Ten things feed it. Eight add load and two take some off. The scale itself is arbitrary, so only comparing two teams means anything.</p>
        <ol class="factors-list">${FACTORS.map(([k, t, dir, d], i) => `<li><span class="fglyph">${GLYPH[k]}</span><div><h3>${t}<span class="fdir ${dir === "adds" ? "add" : "off"}">${dir === "adds" ? "Adds load" : "Takes load off"}</span></h3><p>${d}</p></div></li>`).join("")}</ol>
        ${note("The small pictures use the same marks as the strips: a dot is a game, a pair is a back-to-back, an arc is a trip between arenas.")}</section>
      <section id="gap" aria-labelledby="g-h"><h2 id="g-h">From load to gap</h2>
        <p>The gap is one team's load minus the other's. The team with the lighter load is the more rested one, and the size of the gap picks the words.</p>
        <div class="scale" aria-hidden="true">${ZONES.map(([w, r, wd, st]) => `<span class="z z${st}" style="flex:${wd || 0.6}"><i class="pips">${[1, 2, 3].map((n) => `<i class="${n <= st ? "on" : ""}"></i>`).join("")}</i></span>`).join("")}</div>
        <dl class="gapdl">${ZONES.map(([w, r, , st]) => `<div><dt>${w}</dt><dd>${r}</dd></div>`).join("")}</dl>
        <p>A team is only called the more rested one, with history beside it, when it is playing <b>at home</b>. When the rested team is visiting, we say so and leave it at that.</p></section>
      <section id="never" aria-labelledby="n-h"><h2 id="n-h">What we never do</h2>
        <ul class="never">
          <li><b>No win chance.</b> The gap is a schedule reading, not a forecast of who wins.</li>
          <li><b>No calls on rested visitors.</b> They won ${of100(R.roadAll.winPct)} of 100, against ${of100(R.baseline.roadWinPct)} for visitors overall. They are described, never singled out.</li>
          <li><b>No 50-50 yardstick.</b> Every rate is read against what the home team wins anyway, not against an even split: any home team wins ${base} of 100, and ${of100(big.winPct)} of 100 when much more rested.</li>
          <li><b>No zero for missing.</b> When a game has no reading, it shows ${B2.dashOnly} and "Not measured". That is different from about even.</li>
          <li><b>No cause.</b> ${E.caveat}</li></ul></section>
      <section id="measured" aria-labelledby="m-h"><h2 id="m-h">Measured and projected</h2>
        <p>A game already played uses the real schedule that led up to it. A game still to come uses the published schedule, so the reading is marked as projected and can change. Some readings wait: gaps from Dec 5 to Jan 9 need the NBA Cup schedule first. A team's first game of the season has no days of rest to count, so it reads "First game of the season".</p></section>
      <section id="limits" aria-labelledby="l-h"><h2 id="l-h">Limits</h2>
        <ul class="never plain">
          <li>The load uses the schedule only. Injuries and who actually played are not in it.</li>
          <li>Rest and team quality are tangled. Good teams can have easy weeks, and rested teams are not picked at random.</li>
          <li>The ${of100(big.winPct)} of 100 for a big gap rests on ${num(big.games)} games. The figure is firm. The reason behind it is not.</li>
          <li>Older seasons have less complete inputs, and many older games have no tip time, so the back-to-back uses a flat value. 2019-20 cannot be ranked for schedule edge.</li></ul></section>
      <section id="market" aria-labelledby="mk-h"><h2 id="mk-h">The win-total check</h2>
        <p>It asks one question: did the teams with the friendliest schedules finish over their posted season win totals more often? Over ${M.seasons} seasons (${M.firstSeason} to ${M.lastSeason}) the answer in this archive is no. There is no link: the correlation between schedule edge and beating the total is r = +${M.r.toFixed(4)}, essentially zero (0 means no link at all). It covers ${M.teamSeasons} team-seasons, each one team in one season. That does not make the ranking a way to beat anything.</p>
        <p class="note">Source: the sportsoddshistory.com archive of win totals, ${M.firstSeason} to ${M.lastSeason}.</p>
        <div class="tbl-wrap" tabindex="0" role="group" aria-label="Win-total check by net schedule edge, scrolls sideways"><table><caption>Finishes over the posted season win total, by net schedule edge (games)</caption>
          <thead><tr><th scope="col" class="l">Net schedule edge</th><th scope="col">Team-seasons</th><th scope="col">Finished over</th><th scope="col">Share</th></tr></thead>
          <tbody>${M.buckets.map((b) => `<tr><th scope="row" class="l">${b.label}</th><td>${num(b.n)}</td><td>${num(b.overs)}</td><td>${Math.round((b.overs / b.n) * 100)} of 100</td></tr>`).join("")}
          <tr><th scope="row" class="l">All teams</th><td>${num(M.overall.n)}</td><td>${num(M.overall.overs)}</td><td>${Math.round((M.overall.overs / M.overall.n) * 100)} of 100</td></tr></tbody></table></div></section>
      <section id="referees" aria-labelledby="r-h"><h2 id="r-h">The referee archive</h2>
        <p>Archived, no longer updated. It looked at whether any referee's whistle pattern stood out over ${RF.firstSeason} to ${RF.lastSeason} (${num(RF.gamesCovered)} games). Some officials did stand out, but with ${RF.eligibleOfficials} officials and several checks, chance alone would put about ${RF.expectedByChance} in each. So every count below sits beside that chance figure, and no official is named here.</p>
        <div class="tbl-wrap" tabindex="0" role="group" aria-label="Referee archive checks, scrolls sideways"><table><caption>Officials who stood out in each check, out of ${RF.eligibleOfficials}</caption>
          <thead><tr><th scope="col" class="l">Check</th><th scope="col">Stood out</th><th scope="col">Chance alone</th></tr></thead>
          <tbody>${CHECKS.map((c) => `<tr><th scope="row" class="l">${c.label}</th><td>${c.observed}</td><td>about ${RF.expectedByChance}</td></tr>`).join("")}
          <tr><th scope="row" class="l">Career versus recent form (${RF.drift.officialsTested} officials, ${RF.drift.cells} cells)</th><td>${RF.drift.sharePct}% (${RF.drift.beyond} cells)</td><td>${RF.drift.chancePct}% (about ${Math.round((RF.drift.cells * RF.drift.chancePct) / 100)} cells)</td></tr></tbody></table></div>
        ${note("All 10 checks are shown, not a selection. Source: the archived referee timing and career-drift studies. Standing out is not the same as bias.")}
        <p><a class="textlink" href="${href("officiating.html")}">Close-game officiating reviews</a></p></section>
      </div></div>`);
  }
  B2.pages["methods"] = pageMethods;
})();
