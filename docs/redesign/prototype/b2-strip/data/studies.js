/* b2-strip data for the studies pages. Each block carries its source; nothing here is random.
   Real figures are copied from files in the repo; the one derived block says how it was computed. */
window.B2DATA = Object.assign(window.B2DATA || {}, {
  shootingPlayers: {"source":"real:public/data/player-rest.json","note":"Per-season rows for the eight players on the Shooting page. eFG% in percent; null where a rest arm has no shots.","players":{"Jaylen Brown":[{"season":"2016-17","team":"BOS","games":76,"fga":422,"noRestFga":87,"noRestEfg":52.3,"restedFga":74,"restedEfg":43.92},{"season":"2017-18","team":"BOS","games":70,"fga":803,"noRestFga":111,"noRestEfg":47.75,"restedFga":196,"restedEfg":56.38},{"season":"2018-19","team":"BOS","games":74,"fga":792,"noRestFga":111,"noRestEfg":38.74,"restedFga":201,"restedEfg":52.99},{"season":"2019-20","team":"BOS","games":50,"fga":772,"noRestFga":92,"noRestEfg":46.74,"restedFga":207,"restedEfg":58.21},{"season":"2020-21","team":"BOS","games":58,"fga":1111,"noRestFga":255,"noRestEfg":53.14,"restedFga":200,"restedEfg":55.75},{"season":"2021-22","team":"BOS","games":66,"fga":1217,"noRestFga":164,"noRestEfg":54.57,"restedFga":324,"restedEfg":52.62},{"season":"2022-23","team":"BOS","games":67,"fga":1383,"noRestFga":142,"noRestEfg":47.18,"restedFga":398,"restedEfg":52.64},{"season":"2023-24","team":"BOS","games":70,"fga":1256,"noRestFga":144,"noRestEfg":54.86,"restedFga":381,"restedEfg":61.94},{"season":"2024-25","team":"BOS","games":63,"fga":1118,"noRestFga":90,"noRestEfg":51.11,"restedFga":363,"restedEfg":48.35},{"season":"2025-26","team":"BOS","games":71,"fga":1543,"noRestFga":108,"noRestEfg":48.61,"restedFga":476,"restedEfg":50.32}],"Tyrese Maxey":[{"season":"2020-21","team":"PHI","games":58,"fga":429,"noRestFga":84,"noRestEfg":47.02,"restedFga":79,"restedEfg":47.47},{"season":"2021-22","team":"PHI","games":75,"fga":995,"noRestFga":137,"noRestEfg":58.39,"restedFga":144,"restedEfg":52.78},{"season":"2022-23","team":"PHI","games":60,"fga":913,"noRestFga":136,"noRestEfg":60.29,"restedFga":140,"restedEfg":47.86},{"season":"2023-24","team":"PHI","games":70,"fga":1419,"noRestFga":228,"noRestEfg":49.34,"restedFga":366,"restedEfg":55.05},{"season":"2024-25","team":"PHI","games":52,"fga":1091,"noRestFga":156,"noRestEfg":50.64,"restedFga":338,"restedEfg":50.15},{"season":"2025-26","team":"PHI","games":70,"fga":1501,"noRestFga":310,"noRestEfg":51.94,"restedFga":360,"restedEfg":50.97}],"Jalen Brunson":[{"season":"2018-19","team":"DAL","games":68,"fga":565,"noRestFga":112,"noRestEfg":49.11,"restedFga":138,"restedEfg":52.9},{"season":"2019-20","team":"DAL","games":57,"fga":388,"noRestFga":69,"noRestEfg":57.25,"restedFga":57,"restedEfg":50.88},{"season":"2020-21","team":"DAL","games":68,"fga":627,"noRestFga":145,"noRestEfg":55.17,"restedFga":82,"restedEfg":56.71},{"season":"2021-22","team":"DAL","games":79,"fga":1008,"noRestFga":147,"noRestEfg":51.7,"restedFga":189,"restedEfg":52.12},{"season":"2022-23","team":"NYK","games":68,"fga":1195,"noRestFga":182,"noRestEfg":48.63,"restedFga":277,"restedEfg":53.43},{"season":"2023-24","team":"NYK","games":77,"fga":1648,"noRestFga":260,"noRestEfg":50.19,"restedFga":319,"restedEfg":52.98},{"season":"2024-25","team":"NYK","games":65,"fga":1200,"noRestFga":204,"noRestEfg":58.82,"restedFga":261,"restedEfg":49.43},{"season":"2025-26","team":"NYK","games":74,"fga":1475,"noRestFga":223,"noRestEfg":49.33,"restedFga":339,"restedEfg":56.64}],"Luka Dončić":[{"season":"2018-19","team":"DAL","games":72,"fga":1186,"noRestFga":150,"noRestEfg":44.33,"restedFga":372,"restedEfg":51.75},{"season":"2019-20","team":"DAL","games":54,"fga":1111,"noRestFga":146,"noRestEfg":45.21,"restedFga":273,"restedEfg":53.11},{"season":"2020-21","team":"DAL","games":66,"fga":1351,"noRestFga":265,"noRestEfg":56.42,"restedFga":231,"restedEfg":56.06},{"season":"2021-22","team":"DAL","games":65,"fga":1403,"noRestFga":201,"noRestEfg":53.23,"restedFga":406,"restedEfg":51.23},{"season":"2022-23","team":"DAL","games":66,"fga":1449,"noRestFga":136,"noRestEfg":51.47,"restedFga":513,"restedEfg":56.34},{"season":"2023-24","team":"DAL","games":70,"fga":1652,"noRestFga":199,"noRestEfg":51.01,"restedFga":494,"restedEfg":56.17},{"season":"2024-25","team":"LAL/DAL","games":50,"fga":1025,"noRestFga":164,"noRestEfg":48.17,"restedFga":258,"restedEfg":57.75},{"season":"2025-26","team":"LAL","games":64,"fga":1457,"noRestFga":158,"noRestEfg":65.51,"restedFga":416,"restedEfg":54.45}],"Donovan Mitchell":[{"season":"2017-18","team":"UTA","games":79,"fga":1362,"noRestFga":259,"noRestEfg":49.23,"restedFga":359,"restedEfg":55.29},{"season":"2018-19","team":"UTA","games":77,"fga":1530,"noRestFga":223,"noRestEfg":51.12,"restedFga":435,"restedEfg":46.55},{"season":"2019-20","team":"UTA","games":63,"fga":1235,"noRestFga":142,"noRestEfg":52.11,"restedFga":254,"restedEfg":49.02},{"season":"2020-21","team":"UTA","games":53,"fga":1091,"noRestFga":184,"noRestEfg":59.24,"restedFga":208,"restedEfg":45.91},{"season":"2021-22","team":"UTA","games":67,"fga":1376,"noRestFga":204,"noRestEfg":47.06,"restedFga":375,"restedEfg":59.73},{"season":"2022-23","team":"CLE","games":68,"fga":1402,"noRestFga":149,"noRestEfg":55.37,"restedFga":401,"restedEfg":53.87},{"season":"2023-24","team":"CLE","games":55,"fga":1089,"noRestFga":111,"noRestEfg":54.05,"restedFga":357,"restedEfg":49.02},{"season":"2024-25","team":"CLE","games":71,"fga":1320,"noRestFga":233,"noRestEfg":56.44,"restedFga":375,"restedEfg":54.27},{"season":"2025-26","team":"CLE","games":70,"fga":1403,"noRestFga":226,"noRestEfg":55.97,"restedFga":380,"restedEfg":61.84}],"Kevin Durant":[{"season":"2007-08","team":"SEA","games":80,"fga":1366,"noRestFga":253,"noRestEfg":39.92,"restedFga":242,"restedEfg":46.9},{"season":"2008-09","team":"OKC","games":74,"fga":1390,"noRestFga":276,"noRestEfg":48.01,"restedFga":337,"restedEfg":51.93},{"season":"2009-10","team":"OKC","games":82,"fga":1668,"noRestFga":353,"noRestEfg":55.24,"restedFga":368,"restedEfg":47.42},{"season":"2010-11","team":"OKC","games":78,"fga":1538,"noRestFga":305,"noRestEfg":49.84,"restedFga":358,"restedEfg":53.07},{"season":"2011-12","team":"OKC","games":66,"fga":1297,"noRestFga":389,"noRestEfg":56.04,"restedFga":140,"restedEfg":60.0},{"season":"2012-13","team":"OKC","games":81,"fga":1433,"noRestFga":278,"noRestEfg":54.32,"restedFga":191,"restedEfg":55.5},{"season":"2013-14","team":"OKC","games":81,"fga":1688,"noRestFga":296,"noRestEfg":52.2,"restedFga":332,"restedEfg":55.72},{"season":"2014-15","team":"OKC","games":27,"fga":467,"noRestFga":68,"noRestEfg":72.79,"restedFga":118,"restedEfg":45.34},{"season":"2015-16","team":"OKC","games":72,"fga":1381,"noRestFga":221,"noRestEfg":55.2,"restedFga":345,"restedEfg":56.09},{"season":"2016-17","team":"GSW","games":62,"fga":1026,"noRestFga":209,"noRestEfg":57.42,"restedFga":246,"restedEfg":56.5},{"season":"2017-18","team":"GSW","games":68,"fga":1222,"noRestFga":171,"noRestEfg":59.94,"restedFga":357,"restedEfg":59.1},{"season":"2018-19","team":"GSW","games":78,"fga":1383,"noRestFga":193,"noRestEfg":54.92,"restedFga":384,"restedEfg":57.29},{"season":"2020-21","team":"BKN","games":35,"fga":603,"noRestFga":38,"noRestEfg":63.16,"restedFga":278,"restedEfg":60.25},{"season":"2021-22","team":"BKN","games":55,"fga":1115,"noRestFga":168,"noRestEfg":52.68,"restedFga":312,"restedEfg":54.65},{"season":"2022-23","team":"BKN/PHX","games":47,"fga":862,"noRestFga":107,"noRestEfg":64.49,"restedFga":192,"restedEfg":62.5},{"season":"2023-24","team":"PHX","games":75,"fga":1436,"noRestFga":220,"noRestEfg":55.45,"restedFga":324,"restedEfg":56.33},{"season":"2024-25","team":"PHX","games":62,"fga":1124,"noRestFga":201,"noRestEfg":56.22,"restedFga":222,"restedEfg":64.64},{"season":"2025-26","team":"HOU","games":78,"fga":1376,"noRestFga":266,"noRestEfg":58.08,"restedFga":258,"restedEfg":57.75}],"Jamal Murray":[{"season":"2016-17","team":"DEN","games":81,"fga":730,"noRestFga":185,"noRestEfg":48.38,"restedFga":104,"restedEfg":37.98},{"season":"2017-18","team":"DEN","games":81,"fga":1062,"noRestFga":165,"noRestEfg":51.52,"restedFga":237,"restedEfg":54.22},{"season":"2018-19","team":"DEN","games":75,"fga":1173,"noRestFga":172,"noRestEfg":51.45,"restedFga":258,"restedEfg":45.74},{"season":"2019-20","team":"DEN","games":55,"fga":846,"noRestFga":108,"noRestEfg":50.93,"restedFga":236,"restedEfg":56.14},{"season":"2020-21","team":"DEN","games":48,"fga":792,"noRestFga":103,"noRestEfg":54.37,"restedFga":163,"restedEfg":44.17},{"season":"2022-23","team":"DEN","games":65,"fga":1041,"noRestFga":72,"noRestEfg":55.56,"restedFga":354,"restedEfg":56.21},{"season":"2023-24","team":"DEN","games":59,"fga":986,"noRestFga":108,"noRestEfg":46.3,"restedFga":293,"restedEfg":62.63},{"season":"2024-25","team":"DEN","games":67,"fga":1121,"noRestFga":194,"noRestEfg":57.47,"restedFga":268,"restedEfg":54.29},{"season":"2025-26","team":"DEN","games":75,"fga":1360,"noRestFga":255,"noRestEfg":62.94,"restedFga":327,"restedEfg":56.42}],"Shai Gilgeous-Alexander":[{"season":"2018-19","team":"LAC","games":82,"fga":716,"noRestFga":105,"noRestEfg":56.67,"restedFga":176,"restedEfg":47.73},{"season":"2019-20","team":"OKC","games":63,"fga":935,"noRestFga":169,"noRestEfg":49.11,"restedFga":181,"restedEfg":52.21},{"season":"2020-21","team":"OKC","games":35,"fga":565,"noRestFga":79,"noRestEfg":67.09,"restedFga":159,"restedEfg":54.4},{"season":"2021-22","team":"OKC","games":56,"fga":1052,"noRestFga":145,"noRestEfg":48.97,"restedFga":314,"restedEfg":51.43},{"season":"2022-23","team":"OKC","games":68,"fga":1381,"noRestFga":100,"noRestEfg":52.5,"restedFga":432,"restedEfg":52.08},{"season":"2023-24","team":"OKC","games":75,"fga":1487,"noRestFga":221,"noRestEfg":58.6,"restedFga":350,"restedEfg":58.14},{"season":"2024-25","team":"OKC","games":76,"fga":1656,"noRestFga":311,"noRestEfg":52.57,"restedFga":373,"restedEfg":58.85},{"season":"2025-26","team":"OKC","games":68,"fga":1321,"noRestFga":208,"noRestEfg":57.45,"restedFga":356,"restedEfg":61.38}]}},
  shootingLeague: {"source":"real:public/data/player-rest.json (computed here: players with 50+ shots in both rest groups, difference = rested minus no rest, in eFG points)","seasons":[{"season":"1996-97","n":254,"mean":0.06,"better":116,"worse":125,"same":13},{"season":"1997-98","n":256,"mean":0.73,"better":128,"worse":110,"same":18},{"season":"1998-99","n":117,"mean":0.66,"better":62,"worse":47,"same":8},{"season":"1999-00","n":264,"mean":0.61,"better":134,"worse":116,"same":14},{"season":"2000-01","n":256,"mean":0.68,"better":127,"worse":103,"same":26},{"season":"2001-02","n":267,"mean":0.46,"better":125,"worse":127,"same":15},{"season":"2002-03","n":257,"mean":0.31,"better":123,"worse":121,"same":13},{"season":"2003-04","n":265,"mean":0.67,"better":122,"worse":124,"same":19},{"season":"2004-05","n":277,"mean":0.4,"better":140,"worse":116,"same":21},{"season":"2005-06","n":263,"mean":1.21,"better":146,"worse":101,"same":16},{"season":"2006-07","n":278,"mean":0.59,"better":139,"worse":126,"same":13},{"season":"2007-08","n":273,"mean":-0.03,"better":130,"worse":131,"same":12},{"season":"2008-09","n":267,"mean":0.56,"better":138,"worse":107,"same":22},{"season":"2009-10","n":283,"mean":0.36,"better":146,"worse":112,"same":25},{"season":"2010-11","n":272,"mean":0.08,"better":120,"worse":135,"same":17},{"season":"2011-12","n":212,"mean":1.51,"better":109,"worse":86,"same":17},{"season":"2012-13","n":278,"mean":0.16,"better":133,"worse":126,"same":19},{"season":"2013-14","n":275,"mean":1.45,"better":151,"worse":105,"same":19},{"season":"2014-15","n":297,"mean":0.15,"better":144,"worse":134,"same":19},{"season":"2015-16","n":286,"mean":0.24,"better":135,"worse":137,"same":14},{"season":"2016-17","n":269,"mean":1.19,"better":147,"worse":107,"same":15},{"season":"2017-18","n":260,"mean":1.01,"better":139,"worse":108,"same":13},{"season":"2018-19","n":257,"mean":0.59,"better":126,"worse":116,"same":15},{"season":"2019-20","n":196,"mean":-0.02,"better":95,"worse":93,"same":8},{"season":"2020-21","n":237,"mean":0.4,"better":117,"worse":109,"same":11},{"season":"2021-22","n":260,"mean":0.4,"better":138,"worse":113,"same":9},{"season":"2022-23","n":251,"mean":0.58,"better":124,"worse":115,"same":12},{"season":"2023-24","n":254,"mean":0.79,"better":134,"worse":112,"same":8},{"season":"2024-25","n":262,"mean":0.82,"better":146,"worse":99,"same":17},{"season":"2025-26","n":263,"mean":-0.25,"better":116,"worse":129,"same":18}]},
  playoffsFacts: {"source":"real:ml/playoff_rest_facts.json","equalRest":{"game1Games":600,"game1Equal":277,"laterGames":2545,"laterEqual":2545},"grindMatrix":{"ownLowOppLow":{"winPct":68.9,"n":74},"ownLowOppHigh":{"winPct":85.6,"n":90},"ownHighOppLow":{"winPct":65.9,"n":44},"ownHighOppHigh":{"winPct":59.7,"n":72}},"exogenous":{"oppClosedEarly":{"winPct":68.9,"n":74,"meanWinPctDiff":0.0892},"oppWentLong":{"winPct":85.6,"n":90,"meanWinPctDiff":0.1103},"closeMatchupOppClosedEarly":{"winPct":53.2,"n":62},"closeMatchupOppWentLong":{"winPct":67.9,"n":78},"mirrorDeltaPts":-6.2},"entryRestBuckets":[{"label":"2 or more days short","n":67,"winPct":65.7},{"label":"within a day either way","n":92,"winPct":59.8},{"label":"2 or more days rested","n":121,"winPct":83.5}],"round1TotalSeries":320},
  absencesFacts: {"source":"real:ml/availability_facts.json","effectsInPoints":{"bestPlayerOut":{"points":3.027,"t":16.4},"homeCourt":{"points":2.697,"t":33.7},"backToBack":{"points":1.856,"t":11.7},"visitingAltitude":{"points":1.734,"t":5.4},"priorOvertime":{"points":0.538,"t":2.8},"missValuePerPoint":{"points":0.277,"t":20.6}},"frequency":{"teamGamesMissingBestPlayer":0.1074,"teamGamesMissingNobody":0.4366,"gamesEitherSideMissingBest":0.1851,"meanRotationSize":8.65},"scheduleHoldsUp":{"backToBack":{"scheduleOnly":1.856,"absenceControlled":1.692,"shiftPct":8.8},"visitingAltitude":{"scheduleOnly":1.734,"absenceControlled":1.663,"shiftPct":4.1},"priorOvertime":{"scheduleOnly":0.538,"absenceControlled":0.503,"shiftPct":6.4},"scheduleDensity":{"scheduleOnly":0.283,"absenceControlled":0.262,"shiftPct":7.4}},"sample":{"games":25435,"teamGames":51662,"firstSeason":"1997-98","lastSeason":"2025-26"},"seasonBestOutRate":[{"season":"1996-97","rate":0.0,"teamGames":3},{"season":"1997-98","rate":0.0476,"teamGames":210},{"season":"2003-04","rate":0.0617,"teamGames":2042},{"season":"2004-05","rate":0.0704,"teamGames":2245},{"season":"2005-06","rate":0.0656,"teamGames":2272},{"season":"2006-07","rate":0.0808,"teamGames":2191},{"season":"2007-08","rate":0.0662,"teamGames":2310},{"season":"2008-09","rate":0.0797,"teamGames":2310},{"season":"2009-10","rate":0.0711,"teamGames":2266},{"season":"2010-11","rate":0.0752,"teamGames":2302},{"season":"2011-12","rate":0.1148,"teamGames":1830},{"season":"2012-13","rate":0.0908,"teamGames":2301},{"season":"2013-14","rate":0.0909,"teamGames":2310},{"season":"2014-15","rate":0.0961,"teamGames":2310},{"season":"2015-16","rate":0.0857,"teamGames":2310},{"season":"2016-17","rate":0.0785,"teamGames":2307},{"season":"2017-18","rate":0.1039,"teamGames":2310},{"season":"2018-19","rate":0.1049,"teamGames":2308},{"season":"2019-20","rate":0.1214,"teamGames":1968},{"season":"2020-21","rate":0.1433,"teamGames":2010},{"season":"2021-22","rate":0.1697,"teamGames":2310},{"season":"2022-23","rate":0.1801,"teamGames":2310},{"season":"2023-24","rate":0.1338,"teamGames":2309},{"season":"2024-25","rate":0.1923,"teamGames":2309},{"season":"2025-26","rate":0.1992,"teamGames":2309}]},
  officiatingSeasons: {"source":"real:src/data/officiating.json","seasons":[{"season":"2014-15","through":"2015-04-15","games":113,"missed":184,"wrong":21,"ungraded":4},{"season":"2015-16","through":"2016-04-13","games":410,"missed":585,"wrong":105,"ungraded":193},{"season":"2016-17","through":"2017-04-12","games":403,"missed":508,"wrong":39,"ungraded":639},{"season":"2017-18","through":"2018-04-11","games":452,"missed":517,"wrong":58,"ungraded":743},{"season":"2018-19","through":"2019-04-10","games":424,"missed":612,"wrong":68,"ungraded":666},{"season":"2019-20","through":"2020-08-14","games":363,"missed":451,"wrong":63,"ungraded":7},{"season":"2020-21","through":"2021-05-16","games":379,"missed":356,"wrong":79,"ungraded":5},{"season":"2021-22","through":"2022-04-10","games":409,"missed":536,"wrong":90,"ungraded":15},{"season":"2022-23","through":"2023-04-09","games":441,"missed":572,"wrong":84,"ungraded":18},{"season":"2023-24","through":"2024-04-14","games":367,"missed":363,"wrong":66,"ungraded":10},{"season":"2024-25","through":"2025-04-13","games":399,"missed":244,"wrong":61,"ungraded":2},{"season":"2025-26","through":"2026-04-12","games":386,"missed":308,"wrong":68,"ungraded":2},{"season":"2026-27","through":"2026-10-21","games":2,"missed":3,"wrong":2,"ungraded":0}],"callTypes2025":{"season":"2025-26","total":376,"kinds":{"Foul":266,"Turnover":85,"Stoppage":13,"Violation":11,"N/A":1},"top":[["Foul: Shooting",102],["Foul: Personal",70],["Turnover: Traveling",37],["Foul: Defense 3 Second",37],["Foul: Loose Ball",32],["Turnover: 3 Second Violation",23]]},"callTypes2026":{"season":"2026-27","total":5,"top":[["Turnover: Traveling",2],["Foul: Personal",1],["Turnover: 3 Second Violation",1],["Foul: Defense 3 Second",1]]}},
  shootingCurrent: {"source":"real:src/data/shooting-current.json","season":"2026-27","players":330,"withBothArms":0,"games":16,"through":"2026-10-22"},
});

/* ── Shared drawing helpers for the studies pages (functions only; all data above) ───────────── */
window.B2S = (function () {
  "use strict";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const f1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
  const sgn = (n, d) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(d == null ? 1 : d);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ── A season strip: one mark per season on a line. Zero is a labelled baseline.
  // items: [{ label, v, kind, tip }]  kind: up | down | flat | thin | plain | none
  // opts:  { min, max, ticks:[values], fmt(v), now:index, compact, name }
  function seasonStrip(items, o) {
    const n = items.length, step = clamp(Math.floor(340 / n), 10, 32), r = clamp(step * 0.3, 2.4, 5);
    const used = n * step, W = n <= 10 ? 340 : used, H = o.compact ? 56 : 104, pad = o.compact ? 7 : 11; // a short strip keeps the same width and height as a long one
    const yOf = (v) => pad + ((o.max - v) / (o.max - o.min)) * (H - 2 * pad);
    const zero = yOf(0), cx = (i) => i * step + step / 2;
    let s = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">`;
    for (const t of o.ticks || []) if (t !== 0) s += `<line class="sx-grid" x1="0" y1="${yOf(t)}" x2="${W}" y2="${yOf(t)}"/>`;
    s += `<line class="sx-zero" x1="0" y1="${zero}" x2="${W}" y2="${zero}"/>`;
    items.forEach((it, i) => {
      const x = cx(i);
      if (it.kind === "none" || it.v == null) {
        s += `<path class="sx-none" d="M${x} ${zero - r} v${r * 2}"/>`;
      } else {
        const y = yOf(it.v);
        if (it.kind === "thin") s += `<circle class="sx-thin" cx="${x}" cy="${y}" r="${r * 0.85}"/>`;
        else if (it.kind === "flat") s += `<circle class="sx-flat" cx="${x}" cy="${y}" r="${r * 0.75}"/>`;
        else if (it.kind === "plain") s += `<line class="sx-stem plain" x1="${x}" y1="${zero}" x2="${x}" y2="${y}"/><circle class="sx-dot plain" cx="${x}" cy="${y}" r="${r * 0.8}"/>`;
        else {
          const up = it.kind === "up", t = r * 1.1;
          s += `<line class="sx-stem ${it.kind}" x1="${x}" y1="${zero}" x2="${x}" y2="${y}"/>`;
          s += `<path class="sx-tri ${it.kind}" d="${up ? `M${x} ${y - t} ${x + t} ${y + t * 0.8} ${x - t} ${y + t * 0.8}z` : `M${x - t} ${y - t * 0.8} ${x + t} ${y - t * 0.8} ${x} ${y + t}z`}"/>`;
        }
      }
    });
    if (o.now != null) { const it = items[o.now], y = it && it.v != null && it.kind !== "none" ? yOf(it.v) : zero; s += `<circle class="sx-ring" cx="${cx(o.now)}" cy="${y}" r="${r * 2}"/>`; }
    s += `</svg>`;
    const ylab = (o.ticks || []).map((t) => `<span style="top:${(yOf(t) / H) * 100}%">${o.fmt ? o.fmt(t) : t}</span>`).join("");
    const first = items[0].label, last = items[n - 1].label;
    const aria = o.aria ? ` role="img" aria-label="${esc(o.aria)}"` : ` aria-hidden="true"`;
    return `<div class="sx${o.compact ? " compact" : ""}"><div class="sx-y" aria-hidden="true">${ylab}</div><div class="sx-plot"${aria}>${s}</div>
      <div class="sx-x" aria-hidden="true"${used < W ? ` style="width:${((used / W) * 100).toFixed(1)}%;min-width:min(${Math.min(n, 2) * 4.5}rem, 100%);max-width:100%"` : ""}><span>${esc(first)}</span><span>${o.axisNote ? esc(o.axisNote) : ""}</span>${n > 1 ? `<span>${esc(last)}</span>` : ""}</div></div>`;
  }

  // ── A strip of 100% columns split into two parts (officiating: missed vs wrong), 0 to 100 at the left.
  // items: [{ label, share (0-100 of the solid part), kind: 'full'|'partial'|'thin'|'none', shown }]
  function splitStrip(items, o) {
    const n = items.length, step = 26, W = n * step, H = o.compact ? 56 : 104, top = 4, bot = H - 2, ht = bot - top, bw = o.compact ? 14 : 15;
    let s = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><line class="sx-zero" x1="0" y1="${bot}" x2="${W}" y2="${bot}"/>`;
    items.forEach((it, i) => {
      const x = i * step + (step - bw) / 2;
      if (it.kind === "none") { s += `<path class="sx-none" d="M${x + bw / 2} ${bot - 8} v8"/>`; return; }
      const hh = (it.share / 100) * ht;
      s += `<rect class="sp-rest ${it.kind}" x="${x}" y="${top}" width="${bw}" height="${ht}" rx="1.5"/>`;
      if (it.kind === "thin") s += `<rect class="sp-main thin" x="${x}" y="${bot - hh}" width="${bw}" height="${hh}" rx="1.5"/>`;
      else s += `<rect class="sp-main" x="${x}" y="${bot - hh}" width="${bw}" height="${hh}" rx="1.5"/>`;
    });
    if (o.now != null) { const it = items[o.now]; s += `<rect class="sx-ringbox" x="${o.now * step + 1}" y="${top - 3}" width="${step - 2}" height="${ht + 6}" rx="4"/>`; }
    if (o.flagAt != null) s += `<line class="sx-flag" x1="${o.flagAt * step}" y1="0" x2="${o.flagAt * step}" y2="${H}"/>`;
    s += `</svg>`;
    const vals = `<div class="sp-vals" aria-hidden="true" style="grid-template-columns:repeat(${n},1fr)">${items.map((it) => `<span class="${it.kind === "thin" || it.kind === "none" ? "q" : ""}">${it.shown == null ? "—" : it.shown}</span>`).join("")}</div>`;
    const flag = o.flagAt != null ? `<span class="sx-flaglab" style="left:${(o.flagAt / n) * 100}%">${esc(o.flagText)}</span>` : "";
    const aria = o.aria ? ` role="img" aria-label="${esc(o.aria)}"` : ` aria-hidden="true"`;
    return `<div class="sx split${o.compact ? " compact" : ""}"><div class="sx-y" aria-hidden="true"><span style="top:3.5%">100</span><span style="top:96%">0</span></div>
      <div class="sx-plot"${aria}>${flag}${s}${o.compact ? "" : vals}</div>
      <div class="sx-x" aria-hidden="true"><span>${esc(items[0].label)}</span><span>${o.axisNote ? esc(o.axisNote) : ""}</span><span>${esc(items[n - 1].label)}</span></div></div>`;
  }

  // ── Horizontal zero-based bars with an optional reference mark. rows: [{ label, v, n, cls, text }]
  function hbars(rows, o) {
    const max = o.max;
    return `<div class="hb" role="img" aria-label="${esc(o.aria)}"><div class="hb-grid" aria-hidden="true">${(o.ticks || []).map((t) => `<i style="left:${(t / max) * 100}%"></i>`).join("")}</div>${rows.map((r) => `<div class="hb-row"><span class="lab">${r.label}</span><span class="val">${r.text}${r.n ? ` <span class="n">${r.n}</span>` : ""}</span>
      <div class="track"><div class="fill ${r.cls || ""}" style="width:${(r.v / max) * 100}%"></div>${o.ref != null ? `<div class="ref" style="left:calc(${(o.ref / max) * 100}% - 1px)"></div>` : ""}</div></div>`).join("")}
      <div class="hb-axis" aria-hidden="true">${(o.ticks || []).map((t) => `<span style="left:${(t / max) * 100}%">${t}</span>`).join("")}</div></div>
      ${o.ref != null ? `<p class="reflegend"><i></i>${o.refLabel}</p>` : ""}`;
  }

  // ── The half court (basket at 0,0; x across, y toward half court; feet). Cells are 2 ft squares centred on cellX, cellY.
  const TOP = 33; // feet from the basket shown above it
  const sy = (y) => TOP - y;
  function zoneOf(c) {
    const r = Math.hypot(c.cellX, c.cellY);
    if (r < 4) return "rim";
    if (Math.abs(c.cellX) >= 22 && c.cellY < 9) return "corner";
    if (r > 23.75) return "arc";
    if (Math.abs(c.cellX) <= 8 && c.cellY <= 13.75) return "paint";
    return "mid";
  }
  const ZONES = [
    { key: "rim", label: "At the rim", where: "within 4 feet of the basket" },
    { key: "paint", label: "In the paint", where: "inside the lane, outside the rim area" },
    { key: "mid", label: "Mid-range", where: "inside the three-point line, outside the lane" },
    { key: "corner", label: "Corner threes", where: "beyond the line, below the foul-line corners" },
    { key: "arc", label: "Threes above the break", where: "beyond the arc, up top and on the wings" },
  ];
  // Points per shot = 2 x expected shooting value. Five steps, so no colour has to be read off a gradient.
  const STEPS = [[0, 0.9, "under 0.9"], [0.9, 1.0, "0.9 to 1.0"], [1.0, 1.1, "1.0 to 1.1"], [1.1, 1.2, "1.1 to 1.2"], [1.2, 9, "1.2 or more"]];
  const stepOf = (pts) => STEPS.findIndex((s) => pts >= s[0] && pts < s[1]);
  function zoneStats(cells) {
    const out = {};
    for (const z of ZONES) out[z.key] = { shots: 0, pts: 0, cells: 0 };
    for (const c of cells) {
      const z = out[zoneOf(c)];
      z.shots += c.fga; z.cells += 1;
      if (c.expectedEfg != null) z.pts += c.fga * c.expectedEfg * 2;
    }
    for (const k in out) out[k].perShot = out[k].shots && cells.some((c) => c.expectedEfg != null) ? out[k].pts / out[k].shots : null;
    return out;
  }
  function court(cells, o) {
    const model = cells.some((c) => c.expectedEfg != null), maxFga = Math.max.apply(null, cells.map((c) => c.fga));
    let s = `<svg viewBox="-25.5 -1 51 ${TOP + 6.5}" aria-hidden="true" focusable="false">`;
    for (const c of cells) {
      const pts = c.expectedEfg == null ? null : c.expectedEfg * 2, st = pts == null ? -1 : stepOf(pts);
      s += `<rect class="ct-cell s${st}" data-zone="${zoneOf(c)}" x="${c.cellX - 1}" y="${sy(c.cellY) - 1}" width="2" height="2"/>`;
    }
    for (const c of cells) {
      if (!c.fga) continue;
      const rr = Math.max(0.18, Math.sqrt(c.fga / maxFga) * 0.95);
      s += `<circle class="ct-dot" data-zone="${zoneOf(c)}" cx="${c.cellX}" cy="${sy(c.cellY)}" r="${rr}"/>`;
    }
    // Court lines (feet): baseline at y -5.25, lane 16 wide to the foul line at 13.75, arc 23.75, corner threes at 22.
    const b = sy(-5.25), ft = sy(13.75), arcY = 9, ax = 22, ang = Math.sqrt(23.75 * 23.75 - ax * ax);
    s += `<g class="ct-lines"><rect x="-25" y="-0.5" width="50" height="${b + 0.5}"/>
      <rect x="-8" y="${ft}" width="16" height="${b - ft}"/>
      <path d="M-6 ${ft} A6 6 0 0 1 6 ${ft}"/><path class="dash" d="M-6 ${ft} A6 6 0 0 0 6 ${ft}"/>
      <path d="M-4 ${sy(0)} A4 4 0 0 1 4 ${sy(0)}"/>
      <line x1="-3" y1="${sy(-4)}" x2="3" y2="${sy(-4)}"/><circle cx="0" cy="${sy(0)}" r="0.75"/>
      <path d="M${-ax} ${b} V${sy(arcY)} A23.75 23.75 0 0 1 ${ax} ${sy(arcY)} V${b}"/></g>`;
    return s + `</svg>`;
  }

  // ── Item builders shared by the hub and the study pages ─────────────────────────────────────
  const D = () => window.B2DATA;
  const seasonLabel = (y) => y + "-" + String(y + 1).slice(2);
  // Share of team-games with the best player out, 1996-97 to 2025-26, then the current season as "not measured".
  function absenceItems() {
    const by = {}; D().absencesFacts.seasonBestOutRate.forEach((r) => { by[r.season] = r; });
    const items = [];
    for (let y = 1996; y <= 2025; y++) {
      const k = seasonLabel(y), r = by[k];
      items.push(r ? { label: k, v: r.rate * 100, kind: r.teamGames < 500 ? "thin" : "plain", n: r.teamGames } : { label: k, v: null, kind: "none" });
    }
    items.push({ label: "2026-27", v: null, kind: "none" });
    return items;
  }
  // One column per reviewed season: the solid part is the share of identified errors that were missed calls.
  const MIN_ERRORS = 10;
  function officItems(currentSeason) {
    const items = D().officiatingSeasons.seasons.map((s) => {
      const t = s.missed + s.wrong, kind = s.season === "2014-15" ? "partial" : s.games < 50 ? "thin" : "full";
      // Same minimum as the team table: under 10 identified errors, no rate.
      if (t < MIN_ERRORS) return Object.assign({}, s, { label: s.season, kind: "none", few: true, share: 0, shown: null });
      return Object.assign({}, s, { label: s.season, kind, share: (s.missed / t) * 100, shown: Math.round((s.missed / t) * 100) });
    });
    if (!currentSeason) { const i = items.findIndex((x) => x.season === "2026-27"); items[i] = { label: "2026-27", kind: "none", games: 0, shown: null }; }
    return items;
  }
  // Home-court series win rate across all four grind groups: worked out from the four real cells.
  function playoffBase() {
    const m = D().playoffsFacts.grindMatrix, c = [m.ownLowOppLow, m.ownLowOppHigh, m.ownHighOppLow, m.ownHighOppHigh];
    const n = c.reduce((a, x) => a + x.n, 0);
    return { pct: c.reduce((a, x) => a + x.winPct * x.n, 0) / n, n };
  }

  // ── At-a-glance pictures (shared by the hub tiles and the study pages). Classes live in css/studies.css. ──
  // Counts drawn as counts: one square per player or error. parts: [{ n, cls }] in draw order.
  function waffle(parts, o) {
    const cols = o.cols, size = o.size, gap = o.gap, W = o.W || 330, total = parts.reduce((a, p) => a + p.n, 0), rows = Math.ceil(total / cols);
    const H = rows * (size + gap) - gap + 1;
    let s = `<svg class="vz" viewBox="0 0 ${W} ${H}" style="max-width:${o.max || W}px" role="img" aria-label="${esc(o.aria)}" focusable="false">`, i = 0;
    for (const p of parts) for (let k = 0; k < p.n; k++, i++) s += `<rect class="${p.cls}" x="${((i % cols) * (size + gap) + 0.5).toFixed(2)}" y="${(Math.floor(i / cols) * (size + gap) + 0.5).toFixed(2)}" width="${size}" height="${size}" rx="${size > 6 ? 1.5 : 0.8}"/>`;
    return s + `</svg>`;
  }
  // Zero-based bars on one scale with an optional dashed reference tick. rows: [{ label, v, text, cls }]
  function pairBars(rows, o) {
    const W = o.W || 330, bw = o.barW || 250, step = 34, H = rows.length * step + (o.ref ? 14 : 0);
    let s = `<svg class="vz" viewBox="0 0 ${W} ${H}" style="max-width:${o.max || W}px" role="img" aria-label="${esc(o.aria)}" focusable="false">`;
    rows.forEach((r, i) => { const y = i * step;
      s += `<text class="vz-t" x="0" y="${y + 10}">${esc(r.label)}</text><rect class="vz-track" x="0" y="${y + 15}" width="${bw}" height="11" rx="2"/><rect class="${r.cls}" x="0" y="${y + 15}" width="${((bw * r.v) / o.scale).toFixed(1)}" height="11" rx="2"/>`;
      s += `<text class="vz-n" x="${bw + 8}" y="${y + 25}">${esc(r.text)}</text>`; });
    if (o.ref) { const x = (bw * o.ref.v) / o.scale, yb = rows.length * step - 6;
      s += `<line class="vz-ref" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="12" y2="${yb}"/><text class="vz-t" x="${x.toFixed(1)}" y="${yb + 11}" text-anchor="middle">${esc(o.ref.label)}</text>`; }
    return s + `</svg>`;
  }
  // Comparison on one scale starting at zero: label column, bar, value. rows: [{ label, v, text, cls }]
  function cmpBars(rows, o) {
    const W = o.W || 330, lw = o.labelW || 96, bw = (o.barW || 150), step = 27, H = rows.length * step + 2;
    let s = `<svg class="vz" viewBox="0 0 ${W} ${H}" style="max-width:${o.max || W}px" role="img" aria-label="${esc(o.aria)}" focusable="false">`;
    rows.forEach((r, i) => { const y = i * step, w = (bw * r.v) / o.scale;
      s += `<text class="vz-t ink" x="0" y="${y + 16}">${esc(r.label)}</text><rect class="${r.cls}" x="${lw}" y="${y + 5}" width="${w.toFixed(1)}" height="14" rx="2"/><text class="vz-n" x="${(lw + w + 6).toFixed(1)}" y="${y + 17}">${esc(r.text)}</text>`; });
    s += `<line class="vz-axis" x1="${lw}" x2="${lw}" y1="0" y2="${H}"/>`;
    return s + `</svg>`;
  }
  // Standard normal CDF, for the histogram's "luck alone" line.
  const cdf = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp((-z * z) / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
  // Histogram of z = gap / own standard error, half-unit bins centred -3..3 (edges -3.25..3.25), tails folded into the end bins.
  function zBins(zs) {
    const obs = Array(13).fill(0); zs.forEach((z) => { obs[Math.max(0, Math.min(12, Math.floor((z + 3.25) / 0.5)))]++; });
    const exp = obs.map((_, i) => zs.length * ((i === 12 ? 1 : cdf(-3.25 + (i + 1) * 0.5)) - (i === 0 ? 0 : cdf(-3.25 + i * 0.5))));
    return { obs, exp, beyond: zs.filter((z) => Math.abs(z) > 2).length, luck: zs.length * 2 * cdf(-2) };
  }
  function histogram(b, o) {
    const L = 14, W = 330, H = o.H || 140, bw = W / 13, top = 10, max = Math.max(Math.max.apply(null, b.obs), Math.max.apply(null, b.exp)) * 1.04;
    const y = (v) => top + H - (v / max) * H, xc = (i) => L + i * bw + bw / 2, base = top + H;
    let s = `<svg class="vz" viewBox="0 0 ${W + L} ${H + 48}" style="max-width:${o.max || 440}px" role="img" aria-label="${esc(o.aria)}" focusable="false">`;
    b.obs.forEach((v, i) => { s += `<rect class="vz-bar" x="${(L + i * bw + 1.5).toFixed(1)}" y="${y(v).toFixed(1)}" width="${(bw - 3).toFixed(1)}" height="${(base - y(v)).toFixed(1)}" rx="1.5"/>`; });
    s += `<path class="vz-line" d="${b.exp.map((v, i) => `${i ? "L" : "M"}${xc(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ")}"/>`;
    s += `<line class="vz-axis" x1="${L}" x2="${L + W}" y1="${base}" y2="${base}"/>`;
    [-2, 0, 2].forEach((t) => { const x = L + ((t + 3.25) / 6.5) * W; s += `<line class="vz-axis" x1="${x}" x2="${x}" y1="${base}" y2="${base + 3}"/><text class="vz-n sm" x="${x}" y="${base + 14}" text-anchor="middle">${t < 0 ? "−" : ""}${Math.abs(t)}</text>`; });
    s += `<text class="vz-t" x="${L}" y="${base + 28}">worse with rest</text><text class="vz-t" x="${L + W}" y="${base + 28}" text-anchor="end">better with rest</text>`;
    s += `<text class="vz-t" x="${L + W / 2}" y="${base + 42}" text-anchor="middle">each gap measured in its own margins of error</text>`;
    return s + `</svg>`;
  }
  return { waffle, pairBars, cmpBars, zBins, histogram, absenceItems, officItems, playoffBase, esc, f1, sgn, seasonStrip, splitStrip, hbars, court, zoneOf, zoneStats, ZONES, STEPS };
})();
