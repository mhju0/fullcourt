/* b2-strip page: data-status */
(function () {
  "use strict";
  const { S, esc, num, fmtDate, href, shell, tri } = B2;
  const D = B2DATA.dataset;
  const CHIP = {
    current: ["Current", `<circle cx="5" cy="5" r="3.6" fill="currentColor"/>`],
    building: ["Building", `<circle cx="5" cy="5" r="3.4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 1.6a3.4 3.4 0 0 1 0 6.8z" fill="currentColor"/>`],
    provisional: ["Provisional", `<circle cx="5" cy="5" r="3.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 1.6"/>`],
    waiting: ["Waiting", `<circle cx="5" cy="5" r="3.4" fill="none" stroke="currentColor" stroke-width="1.5"/>`],
    notready: ["Not ready", `<path d="M1.5 5h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`],
    static: ["Fixed record", `<rect x="1.8" y="1.8" width="6.4" height="6.4" rx="1" fill="currentColor"/>`],
    archived: ["Archived", `<rect x="1.8" y="1.8" width="6.4" height="6.4" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/>`],
  };
  const chip = (k) => `<span class="chip st-${k}"><svg viewBox="0 0 10 10" aria-hidden="true" focusable="false">${CHIP[k][1]}</svg>${CHIP[k][0]}</span>`;
  const samp = ' <span class="tagq">(sample date)</span>';

  // Strip of days around the sample clock: measured, waiting on the Cup, projected.
  function freshness(thin, today, lastFinal) {
    const T = Date.parse(today + "T12:00:00Z"), DAY = 864e5, BACK = 30, FWD = 14, N = BACK + FWD + 1;
    const [c0, c1] = D.cupWindow;
    let o = `<svg viewBox="0 0 ${N * 8} 40" aria-hidden="true" focusable="false"><rect class="s-now" x="${BACK * 8 - 2}" y="2" width="12" height="36" rx="3"/><line class="s-base" x1="2" y1="20" x2="${N * 8 - 2}" y2="20"/>`;
    let nm = 0, nw = 0, np = 0;
    for (let i = 0; i < N; i++) {
      const iso = new Date(T + (i - BACK) * DAY).toISOString().slice(0, 10), x = i * 8 + 4;
      if (i === BACK) { o += `<circle class="s-ring" cx="${x}" cy="20" r="5.5"/><circle class="s-core" cx="${x}" cy="20" r="2.2"/>`; }
      else if (thin && iso >= c0 && iso <= c1) { o += `<circle class="f-wait" cx="${x}" cy="20" r="3.2"/>`; nw++; }
      else if (iso <= lastFinal) { o += `<circle class="s-dot" cx="${x}" cy="20" r="3.4"/>`; nm++; }
      else { o += `<circle class="f-proj" cx="${x}" cy="20" r="1.5"/>`; np++; }
    }
    o += `</svg>`;
    const first = new Date(T - BACK * DAY).toISOString().slice(0, 10), last = new Date(T + FWD * DAY).toISOString().slice(0, 10);
    const label = `Rest readings by day, ${fmtDate(first)} to ${fmtDate(last)}. ${nm} days measured${nw ? `, ${nw} days waiting on the NBA Cup schedule` : ""}, ${np} days projected from the schedule. Sample clock.`;
    return `<figure class="fresh"><div class="lkey" aria-hidden="true"><span><i class="k-m"></i>Measured</span><span><i class="k-w"></i>Waiting on the Cup schedule</span><span><i class="k-p"></i>Projected from the schedule</span></div>
      <div role="img" aria-label="${esc(label)}">${o}</div>
      <div class="hc-ends" aria-hidden="true"><span>${esc(fmtDate(first))}</span><span>Ring: today on the sample clock</span><span>${esc(fmtDate(last))}</span></div></figure>`;
  }

  function pageData() {
    document.title = "Data status · FullCourt";
    const L = S.scheduleEdge, thin = S.key === "thin" || S.key === "first";
    const sh = S.shooting, oc = S.officiatingCurrent, sv = S.shotValue;
    const lastFinal = L.latestFinalDate;
    const rows = [
      { name: "Games and results", to: "index.html", st: "current", cov: "1985-86 to 2025-26, 47,094 scored games", through: `Last final game ${fmtDate(lastFinal)}${samp}`, note: "The base every other number rests on." },
      { name: "Rest gaps", to: "team.html", st: thin ? "waiting" : "current",
        cov: "Every game: measured once played, projected from the schedule before",
        through: `Measured through ${fmtDate(lastFinal)}${samp}`,
        wait: `rest gaps from ${fmtDate(D.cupWindow[0])} to ${fmtDate(D.cupWindow[1])} wait on the NBA Cup schedule`, note: thin ? `Gaps from ${fmtDate(D.cupWindow[0])} to ${fmtDate(D.cupWindow[1])} are waiting on the NBA Cup schedule. Those games show tip times and no rest answer yet.` : "Nothing is waiting on the Cup schedule right now." },
      { name: "Schedule edge", to: "league.html", st: L.provisional ? "provisional" : "current",
        cov: `${L.season}, ${num(L.scheduledGames)} games scheduled`, through: `Last final game ${fmtDate(lastFinal)}${samp}`,
        wait: "the schedule edge ranking is provisional while games are projected", note: `${L.missingFixtureGames ? `${L.missingFixtureGames} fixtures are missing. ` : ""}${num(L.league.projectedGames)} games are projected, so the ranking moves as games are played. 2019-20 cannot be ranked.` },
      { name: "Shooting by rest", to: "shooting.html", st: thin ? "building" : "current",
        cov: "1996-97 to 2025-26: 2,837 players, 14,493 player-seasons",
        through: thin ? "2026-27 file updated Oct 23, 2026" : `${sh.season}, full season`,
        wait: "2026-27 shooting has no full comparison yet", note: thin ? "2026-27: 330 players, and no player has shots in both rest groups yet, so every difference reads —. They appear as games add up." : `${sh.qualified} players have at least 50 shots in both groups.` },
      { name: "Close-game officiating", to: "officiating.html", st: thin ? "building" : "current",
        cov: "13 seasons, about 4,500 reviewed games",
        through: oc ? `${oc.season}: ${oc.games} games, file through ${fmtDate(oc.through, { weekday: undefined, year: "numeric" })}` : "No 2026-27 games reviewed yet",
        wait: "close-game reviews are still too few this season", note: thin ? "Only the close-game endings the NBA chose to review. With 2 games, no rate means anything yet." : "Only the close-game endings the NBA chose to review." },
      { name: "Shot value map", to: "shot-value.html", st: sv.modelReady ? "current" : "notready",
        cov: "1996-97 onward, by one-foot cell", through: sv.modelReady ? `${sv.season}, published` : "2026-27 not published",
        wait: "the shot value model is not ready", note: sv.modelReady ? "Shot locations and model estimates." : "Shot locations show. Model estimates wait for more games, so the map shows counts only." },
      { name: "Playoff rest", to: "playoffs.html", st: "static", cov: "Through 2025-26, 2019-20 left out", through: "Fixed record, refreshed after each postseason", note: "A historical finding, not a live feed." },
      { name: "Absences", to: "absences.html", st: "static", cov: "1997-98 to 2025-26", through: "Fixed record", note: "Not a live injury feed." },
      { name: "Referee archive", to: "methods.html#referees", st: "archived", cov: "2015-16 to 2025-26", through: "Archive built Oct 15, 2026", note: "Kept as a record. It is no longer updated." },
    ];
    const waits = rows.filter((r) => r.st === "waiting" || r.st === "building" || r.st === "notready" || r.st === "provisional").length;
    shell(`<div class="lede"><h1>${waits ? `${waits} of ${rows.length} datasets ${waits === 1 ? "is" : "are"} still filling in.` : "Every dataset is up to date."}</h1>
</div>
      <div class="metarow"><span>Sample clock: ${esc(fmtDate(S.today))}</span></div>
      <section aria-labelledby="fr-h" style="margin-top:0.75rem"><h2 id="fr-h">Rest readings, day by day</h2>
        <p>${thin ? `Each dot is one day. Filled dots are measured. Hollow rings are days waiting on the Cup schedule, from ${esc(fmtDate(D.cupWindow[0]))} to ${esc(fmtDate(D.cupWindow[1]))}. Small dots are projected from the schedule.` : "Each dot is one day. Filled dots are measured. Small dots are projected from the schedule, and they firm up after each game."}</p>
        ${freshness(thin, S.today, lastFinal)}
        ${waits ? `<p class="note why">Still filling in: ${rows.filter((r) => r.wait && ["waiting", "building", "notready", "provisional"].includes(r.st)).map((r) => r.wait).join("; ")}.</p>` : ""}
        <p class="chip-ill">Coverage ranges are real. The "through" dates follow the sample clock and are marked.</p></section>
      <section aria-labelledby="ds-h"><h2 id="ds-h">Each dataset</h2>
        <ul class="dsrows">${rows.map((r) => `<li class="ds"><div class="ds-top"><h3><a href="${href(r.to.split("#")[0], null, r.to.split("#")[1])}">${r.name}</a></h3>${chip(r.st)}</div>
          <dl><div><dt>Covers</dt><dd>${r.cov}</dd></div><div><dt>Through</dt><dd>${r.through}</dd></div></dl><p class="ds-note">${r.note}</p></li>`).join("")}</ul></section>`);
  }
  B2.pages["data-status"] = pageData;
})();
