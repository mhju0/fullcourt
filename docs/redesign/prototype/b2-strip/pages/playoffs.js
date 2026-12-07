/* b2-strip page: playoffs (history only; no series picks) */
(function () {
  "use strict";
  const { S, E, esc, num, of100, href, shell, explainer, ofBars } = B2;
  const D = window.B2DATA, X = window.B2S;

  function pagePlayoffs() {
    document.title = "Playoff rest · FullCourt";
    const F = D.playoffsFacts, g = F.grindMatrix, x = F.exogenous, base = X.playoffBase(), b = F.entryRestBuckets;
    const long = g.ownLowOppHigh, early = g.ownLowOppLow, bp = of100(base.pct);
    // Differences are taken from the rounded figures printed beside them, so the numbers always subtract.
    const r0 = (v) => Math.round(Number(of100(v))), up = r0(long.winPct) - r0(base.pct), down = r0(base.pct) - r0(early.winPct);
    const cell = (c) => `<div class="mc"><b>${of100(c.winPct)} of 100</b><span>${c.n} series</span><span class="mini" aria-hidden="true"><i style="width:${c.winPct}%"></i><u style="left:${base.pct}%"></u></span></div>`;
    const entry = ofBars(b.map((r) => ({ label: r.label.charAt(0).toUpperCase() + r.label.slice(1), pct: r.winPct, nText: `${r.n} series`, cls: r.label.startsWith("2 or more days rested") ? "" : "base" })), base.pct, `All home-court teams in these rounds: ${bp} of 100 (${base.n} series)`);
    const lg = g.ownHighOppHigh, lgo = g.ownHighOppLow;
    const hero = X.pairBars([{ label: `Opponent off a long series \u00b7 ${long.n} series`, v: long.winPct, text: of100(long.winPct), cls: "f-ink" }, { label: `Opponent finished early \u00b7 ${early.n} series`, v: early.winPct, text: of100(early.winPct), cls: "f-grey" }],
      { scale: 100, max: 420, W: 420, barW: 340, ref: { v: base.pct, label: `${bp} all series` }, aria: `Home-court teams that had finished early won ${of100(long.winPct)} of 100 series against an opponent off a long series (${long.n} series) and ${of100(early.winPct)} of 100 against one that finished early (${early.n} series). All series: ${bp}.` });
    shell(`<div class="lede"><h1>Rested home-court teams won more often against an opponent off a long series.</h1>
        <p class="sub">Round 2 on, ${num(base.n)} series. History only: it does not say rest caused it, and it picks no one.</p></div>${S.firstVisit ? explainer() : ""}
      <div class="hero"><p class="big">${of100(long.winPct)} <small>of 100 vs ${of100(early.winPct)}</small></p>${hero}
        <p class="n">Home-court teams that had finished early themselves, by how long the opponent's last series ran. Tick = ${bp}, all ${base.n} series.</p></div>
      <section aria-labelledby="po-1" style="margin-top:1.75rem"><h2 id="po-1">All four combinations, against the baseline</h2>
        <p>When the home-court team had also gone long, it reversed: ${of100(lg.winPct)} of 100 against a long-series opponent (${lg.n} series) and ${of100(lgo.winPct)} against an early finisher (${lgo.n}). The tick in each cell is the ${bp} baseline.</p>
        <div class="mx" role="group" aria-label="Home-court series wins by how long each team's last series was. Baseline ${bp} of 100 across ${base.n} series.">
          <span class="corner"></span><span class="ch">Opponent finished early</span><span class="ch">Opponent came off a long series</span>
          <span class="rh">Home-court team finished early</span>${cell(g.ownLowOppLow)}${cell(g.ownLowOppHigh)}
          <span class="rh">Home-court team also went long</span>${cell(g.ownHighOppLow)}${cell(g.ownHighOppHigh)}</div>
        <p class="xnote">Zero-based bars out of 100 series. Tick = ${bp} of 100, the all-groups baseline.</p>
        <details class="dd"><summary>What "early" and "long" mean</summary><div><p>A sweep is the fewest games a series can take. A series that finished early took 0 or 1 games beyond a sweep. A long series took 2 or 3 games beyond one, so 6 or 7 games in a best-of-seven. First-round series are not counted here, because there is no earlier round to have been long.</p></div></details></section>
      <section aria-labelledby="po-2"><h2 id="po-2">It depends on both teams' last rounds</h2>
        <p>Top row: ${up} more in 100 than the baseline against a long-series opponent, ${down} fewer against an early finisher. Bottom row: the order flipped. The gap runs ${Math.abs(x.mirrorDeltaPts).toFixed(1)} points the other way. So the difference between the two teams' last rounds went with the result, not a long series on its own.</p></section>
      <section aria-labelledby="po-3"><h2 id="po-3">The same question, by days off before Game 1</h2>
        <p>Compared with its opponent, a home-court team with 2 or more extra days off won ${of100(b[2].winPct)} of 100 series. One within a day either way won ${of100(b[1].winPct)}, the lowest, so this is not a straight line from less rest to more wins. Rest can only differ before Game 1: from Game 2 on, both teams had equal rest in all ${num(F.equalRest.laterGames)} games, and in Game 1 in ${F.equalRest.game1Equal} of ${F.equalRest.game1Games}.</p>
        ${entry}</section>
      <section aria-labelledby="po-4"><h2 id="po-4">What this can't tell you</h2>
        <p class="caveat" style="margin-top:0.5rem">It doesn't separate tiredness from team strength. The home-court teams that faced a long-series opponent also had slightly better regular-season records: ${(x.oppWentLong.meanWinPctDiff * 100).toFixed(1)} win-rate points ahead on average, against ${(x.oppClosedEarly.meanWinPctDiff * 100).toFixed(1)} for the early finishers.</p>
        <p style="margin-top:0.75rem;max-width:62ch">A fairer look uses only teams within eight points of each other in regular-season win rate. Those home-court teams won ${of100(x.closeMatchupOppWentLong.winPct)} of 100 against a long-series opponent (${x.closeMatchupOppWentLong.n} series) and ${of100(x.closeMatchupOppClosedEarly.winPct)} of 100 against an early finisher (${x.closeMatchupOppClosedEarly.n} series). The gap is smaller than the headline gap, and it is still there.</p>
        <p class="note" style="margin-top:0.75rem">${E.caveat} Play-in games are not counted. FullCourt shows the history here and does not pick series.</p></section>
      <p class="link-row"><a class="textlink" href="${href("studies.html")}">Back to all studies</a><a class="textlink" href="${href("evidence.html")}">Does rest matter in the regular season?</a></p>`);
  }
  B2.pages.playoffs = pagePlayoffs;
})();
