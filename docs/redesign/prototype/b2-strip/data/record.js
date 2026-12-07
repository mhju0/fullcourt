/* b2-strip data for the record pages (league, evidence, methods, data status).
   Every block says where it came from. Deterministic: no Math.random. */
(function () {
  "use strict";
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };

  // ── REAL: wins and games behind every rate, copied from ml/rest_split_facts.json ──
  const restSplit = {
    source: "real:ml/rest_split_facts.json",
    baseline: { games: 47094, homeWins: 28225, homeWinPct: 59.9, roadWinPct: 40.1 },
    home: [
      { key: "small", label: "A bit more rested", span: "0.5 to 3", games: 17352, wins: 10389, winPct: 59.9 },
      { key: "medium", label: "Clearly more rested", span: "3 to 5", games: 6866, wins: 4253, winPct: 61.9 },
      { key: "large", label: "Much more rested", span: "5 or more", games: 3899, wins: 2540, winPct: 65.1 },
    ],
    homeAll: { games: 28117, wins: 17182, winPct: 61.1 },
    road: [
      { key: "small", label: "A bit more rested", span: "0.5 to 3", games: 8926, wins: 3752, winPct: 42.0 },
      { key: "medium", label: "Clearly more rested", span: "3 to 5", games: 1496, wins: 660, winPct: 44.1 },
      { key: "large", label: "Much more rested", span: "5 or more", games: 248, wins: 115, winPct: 46.4 },
    ],
    roadAll: { games: 10670, wins: 4527, winPct: 42.4 },
    eras: [
      { label: "All seasons", seasons: 41, games: 10670, wins: 4527, winPct: 42.4, baselinePct: 40.1,
        ranges: [{ key: "small", games: 8926, wins: 3752, winPct: 42 }, { key: "medium", games: 1496, wins: 660, winPct: 44.1 }, { key: "large", games: 248, wins: 115, winPct: 46.4 }] },
      { label: "Last 10 seasons", seasons: 10, games: 2798, wins: 1336, winPct: 47.7, baselinePct: 43.8,
        ranges: [{ key: "small", games: 2346, wins: 1110, winPct: 47.3 }, { key: "medium", games: 406, wins: 201, winPct: 49.5 }, { key: "large", games: 46, wins: 25, winPct: 54.3 }] },
      { label: "Last 5 seasons", seasons: 5, games: 1490, wins: 739, winPct: 49.6, baselinePct: 44.7,
        ranges: [{ key: "small", games: 1247, wins: 612, winPct: 49.1 }, { key: "medium", games: 215, wins: 110, winPct: 51.2 }, { key: "large", games: 28, wins: 17, winPct: 60.7 }] },
    ],
  };

  // ── REAL: ml/home_rest_confound_facts.json ──
  const confound = {
    source: "real:ml/home_rest_confound_facts.json",
    rows: [
      { label: "Both teams had travelled in", games: 23007, homeWinPct: 59.7 },
      { label: "Home team had flown farther", games: 12480, homeWinPct: 60.1 },
      { label: "Home team travelled in on a back-to-back", games: 5946, homeWinPct: 58.1 },
    ],
  };

  // ── REAL: home court over time. Only two seasons exist in the repo (src/types/index.ts); the
  // per-season series lives in the database. The other 39 seasons carry no value on purpose. ──
  const seasons = [];
  for (let i = 0; i < 41; i++) {
    const y = 1985 + i, label = `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
    const real = label === "1987-88" ? 67.9 : label === "2023-24" ? 54.3 : null;
    seasons.push({ season: label, homeWinPct: real, real: real !== null });
  }
  const homeCourt = { source: "real:src/types/index.ts", note: "Only 1987-88 (67.9) and 2023-24 (54.3) are in the repo, plus the 41-season average 59.9 from ml/rest_split_facts.json. Other seasons have no value here.", seasons };

  // ── ILLUSTRATIVE: league load by day. Teams on a back-to-back and games per day. ──
  const DAY = 864e5;
  function leagueLoad(startIso, endIso) {
    const start = Date.parse(startIso + "T12:00:00Z"), end = Date.parse(endIso + "T12:00:00Z");
    const base = [9, 6, 8, 10, 7, 8, 11]; // Sun..Sat
    const days = [];
    let prev = 0;
    for (let t = start; t <= end; t += DAY) {
      const iso = new Date(t).toISOString().slice(0, 10), dow = new Date(t).getUTCDay();
      let g = Math.max(2, base[dow] + Math.round((hash("g" + iso) - 0.5) * 4));
      if (iso === startIso) g = 2;
      if (iso === "2026-12-24") g = 0; // matches the empty-day sample in data.js
      if (iso === "2026-12-25") g = 5;
      const b2b = g === 0 ? 0 : Math.min(2 * g, 2 * prev, Math.round(2 * Math.min(g, prev) * (0.2 + 0.3 * hash("b" + iso))));
      days.push({ date: iso, games: g, b2b });
      prev = g;
    }
    return days;
  }
  const leagueLoadByState = {
    source: "illustrative",
    rich: leagueLoad("2026-10-20", "2027-01-13"),
    thin: leagueLoad("2026-10-20", "2026-12-04"),
  };

  // ── REAL: win-total market check, src/data/win-total-benchmark.json ──
  const marketCheck = {
    source: "real:src/data/win-total-benchmark.json",
    seasons: 31, firstSeason: "1993-94", lastSeason: "2025-26", teamSeasons: 884, r: 0.0077,
    overall: { overs: 422, n: 881 },
    buckets: [
      { label: "+10 or better", overs: 55, n: 110 }, { label: "+5 to +9", overs: 65, n: 141 },
      { label: "−4 to +4", overs: 185, n: 374 }, { label: "−9 to −5", overs: 75, n: 163 },
      { label: "−10 or worse", overs: 42, n: 93 },
    ],
  };

  // ── REAL: referee archive, src/data/referee-timing.json and referee-career-drift.json ──
  const refArchive = {
    source: "real:src/data/referee-timing.json, src/data/referee-career-drift.json",
    firstSeason: "2015-16", lastSeason: "2025-26", gamesCovered: 12403, eligibleOfficials: 74, expectedByChance: 3.4,
    checks: [
      { label: "Home and away shooting fouls", observed: 7 }, { label: "Home and away personal fouls", observed: 7 },
      { label: "First-quarter whistle volume", observed: 10 }, { label: "Fourth-quarter whistle volume", observed: 8 },
      { label: "Last two minutes", observed: 2 },
    ],
    drift: { officialsTested: 52, cells: 312, beyond: 37, sharePct: 11.9, chancePct: 4.6 },
  };

  // ── Data status. Real coverage from INVENTORY and the repo's data files. ──
  const dataset = {
    source: "real:INVENTORY.md, public/data/player-rest.json, src/data/officiating.json, src/data/referee-timing.json, ml/*.json",
    cupWindow: ["2026-12-05", "2027-01-09"],
  };

  window.B2DATA = Object.assign(window.B2DATA || {}, { restSplit, confound, homeCourt, leagueLoad: leagueLoadByState, marketCheck, refArchive, dataset });
})();
