/* b2-strip page: absences (static history; not a live injury feed) */
(function () {
  "use strict";
  const { S, E, num, of100, href, shell, explainer } = B2;
  const D = window.B2DATA, X = window.B2S;
  const ZERO = { max: 3.5, ticks: [0, 1, 2, 3] };

  function pageAbsences() {
    document.title = "Absences · FullCourt";
    const A = D.absencesFacts, e = A.effectsInPoints, f = A.frequency, smp = A.sample;
    const rows = [
      { label: "Best player out", v: e.bestPlayerOut.points, cls: "ink" },
      { label: "Home court, for the home team", v: e.homeCourt.points, cls: "dim" },
      { label: "On a back-to-back", v: e.backToBack.points, cls: "dim" },
      { label: "Visiting altitude", v: e.visitingAltitude.points, cls: "dim" },
      { label: "Off an overtime game", v: e.priorOvertime.points, cls: "dim" },
    ].map((r) => Object.assign(r, { text: `${r.v.toFixed(2)} pts` }));
    const bars = X.hbars(rows, { max: ZERO.max, ticks: ZERO.ticks, ref: e.homeCourt.points, refLabel: `Home court: ${e.homeCourt.points.toFixed(1)} points. It goes the other way: home teams finished ahead.`,
      aria: rows.map((r) => `${r.label}: ${r.text}`).join(". ") + ". Axis starts at 0 points." });
    const items = X.absenceItems(), seasonRows = A.seasonBestOutRate;
    const hi = seasonRows[seasonRows.length - 1], first = seasonRows.find((r) => r.teamGames >= 500);
    const blank = items.filter((i) => i.kind === "none" && i.label !== "2026-27").map((i) => i.label);
    const strip = X.seasonStrip(items, { min: 0, max: 25, ticks: [0, 10, 20], fmt: (t) => t + "%", now: items.length - 1,
      aria: `Share of team-games with the best player out, one mark per season from ${items[0].label} to 2026-27. From ${of100(first.rate * 100)} of 100 in ${first.season} to ${of100(hi.rate * 100)} of 100 in ${hi.season}. Seasons ${blank[0]} to ${blank[blank.length - 1]} and 2026-27 are not measured.` });
    const keyRow = `<ul class="skey" aria-label="Key">
      <li><svg viewBox="0 0 16 16" aria-hidden="true"><circle class="k-solid" cx="8" cy="8" r="3.5"/></svg>Share of team-games, one season</li>
      <li><svg viewBox="0 0 16 16" aria-hidden="true"><circle class="k-thin" cx="8" cy="8" r="4"/></svg>Small sample (under 500 team-games)</li>
      <li><svg viewBox="0 0 16 16" aria-hidden="true"><path class="k-none" d="M8 3v10"/></svg>Not measured</li>
      <li><svg viewBox="0 0 16 16" aria-hidden="true"><circle class="k-ring" cx="8" cy="8" r="6"/></svg>This season</li></ul>`;
    const shifts = [["On a back-to-back", A.scheduleHoldsUp.backToBack], ["Visiting altitude", A.scheduleHoldsUp.visitingAltitude], ["Off an overtime game", A.scheduleHoldsUp.priorOvertime], ["Schedule density", A.scheduleHoldsUp.scheduleDensity]];
    const worst = Math.max.apply(null, shifts.map((s) => s[1].shiftPct));
    const hero = X.cmpBars([{ label: "Best player out", v: e.bestPlayerOut.points, text: X.f1(e.bestPlayerOut.points) + " pts", cls: "f-ink" }, { label: "Home court", v: e.homeCourt.points, text: X.f1(e.homeCourt.points) + " pts", cls: "f-grey" }, { label: "Back-to-back", v: e.backToBack.points, text: X.f1(e.backToBack.points) + " pts", cls: "f-grey" }],
      { scale: 3.2, W: 420, labelW: 112, barW: 230, max: 420, aria: `Points of margin on one scale starting at 0: best player out ${X.f1(e.bestPlayerOut.points)}, home court ${X.f1(e.homeCourt.points)}, back-to-back ${X.f1(e.backToBack.points)}.` });
    shell(`<div class="lede"><h1>A team without its best player finished about ${Math.round(e.bestPlayerOut.points)} points worse.</h1>
        <p class="sub">About the size of home court. ${num(smp.games)} games, ${smp.firstSeason} to ${smp.lastSeason}. Not a live injury feed.</p></div>${S.firstVisit ? explainer() : ""}
      <div class="hero"><p class="big">\u2212${X.f1(e.bestPlayerOut.points)} <small>points of final margin</small></p>${hero}
        <p class="n">Average margin with the condition, after accounting for both teams' earlier records. Bars start at 0.</p></div>
      <section aria-labelledby="ab-1" style="margin-top:1.75rem"><h2 id="ab-1">Next to home court and the schedule</h2>
        <p>Every bar comes from the same ${num(smp.games)} games (${num(smp.teamGames)} team-games).</p>
        ${bars}
        <p class="note" style="margin-top:0.5rem">${e.bestPlayerOut.points.toFixed(2)} points is the average over all those games, not a forecast for any one team.</p></section>
      <section aria-labelledby="ab-2"><h2 id="ab-2">How often it happens</h2>
        <p>A best player missing is common enough that the number above matters.</p>
        <div class="facts">
          <div><b>${of100(f.teamGamesMissingBestPlayer * 100)} of 100</b><span>team-games with the best player out</span></div>
          <div><b>${of100(f.gamesEitherSideMissingBest * 100)} of 100</b><span>games where one side was missing its best player</span></div>
          <div><b>${of100(f.teamGamesMissingNobody * 100)} of 100</b><span>team-games with nobody out of the rotation</span></div>
          <div><b>${(Math.round(f.meanRotationSize * 10) / 10).toFixed(1)}</b><span>players in a typical rotation</span></div></div>
        <details class="dd"><summary>What counts as the rotation</summary><div><p>A rotation player averaged 15 or more minutes over the team's last 5 games and appeared in at least 2 of them. Only completed regular-season games are used.</p></div></details></section>
      <section aria-labelledby="ab-3"><h2 id="ab-3">Season by season</h2>
        <p>The best player was out in ${of100(first.rate * 100)} of 100 team-games in ${first.season} and ${of100(hi.rate * 100)} of 100 in ${hi.season}. Source coverage varies by season, so this is a hint and not a proven trend.</p>
        ${strip}${keyRow}
        <p class="xnote">Seasons ${blank[0]} to ${blank[blank.length - 1]} have no eligible sample. 2026-27 is not in this file yet. 0% is the line at the bottom.</p></section>
      <section aria-labelledby="ab-4"><h2 id="ab-4">Schedule effects hold up</h2>
        <p>Counting who was missing moved every schedule estimate by under ${Math.ceil(worst)}%. A back-to-back goes with ${A.scheduleHoldsUp.backToBack.scheduleOnly.toFixed(2)} points worse on its own and ${A.scheduleHoldsUp.backToBack.absenceControlled.toFixed(2)} once absences are counted.</p>
        <div class="stbl" tabindex="0" role="group" aria-label="Schedule effects with and without absences, scrolls sideways"><table>
          <thead><tr><th scope="col">Schedule effect</th><th scope="col">Schedule only</th><th scope="col">After counting absences</th><th scope="col">Smaller by</th></tr></thead><tbody>
          ${shifts.map(([l, v]) => `<tr><th scope="row" class="l">${l}</th><td>${v.scheduleOnly.toFixed(2)}</td><td>${v.absenceControlled.toFixed(2)}</td><td>${v.shiftPct.toFixed(1)}%</td></tr>`).join("")}</tbody></table></div>
        <p class="caveat">${E.caveat} Absences the data could not see, and changes in minutes, can still matter. It is not a live injury feed: it ends with ${smp.lastSeason}.</p></section>
      <p class="link-row"><a class="textlink" href="${href("studies.html")}">Back to all studies</a><a class="textlink" href="${href("evidence.html")}">Does rest matter?</a></p>`);
  }
  B2.pages.absences = pageAbsences;
})();
