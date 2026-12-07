/* b2-strip data for the League table: travel, time-zone games, schedule worth and each team's
   rested-at-home record. Everything is derived from the shared sample schedule (data/nights.js), so
   League, Team and Tonight agree. Deterministic: no Math.random.
   source: "illustrative" for every per-team figure. The constants below are "real:ml/rest_split_facts.json". */
(function () {
  "use strict";

  // ── REAL: counts copied from ml/rest_split_facts.json ──
  const REAL = {
    source: "real:ml/rest_split_facts.json",
    baseline: { games: 47094, homeWins: 28225 },
    restedAtHome: { games: 28117, wins: 17182 },
    restedOnRoad: { games: 10670, wins: 4527 }, // the visitor was the more rested side
    neutral: 8307, // scored games with no rest gap
  };

  // Mirrors src/lib/schedule-value.ts: REST_STATE_LIFT_PP, derived from counts rather than rounded rates.
  const lifts = (function () {
    const homeBase = REAL.baseline.homeWins / REAL.baseline.games;
    const homeRested = REAL.restedAtHome.wins / REAL.restedAtHome.games;
    const homeTired = (REAL.restedOnRoad.games - REAL.restedOnRoad.wins) / REAL.restedOnRoad.games;
    const homeNeutral = (REAL.baseline.homeWins - REAL.restedAtHome.wins - (REAL.restedOnRoad.games - REAL.restedOnRoad.wins)) / REAL.neutral;
    const lift = (r) => (r - homeBase) * 100;
    const L = { restedHome: lift(homeRested), neutralHome: lift(homeNeutral), tiredHome: lift(homeTired) };
    L.restedRoad = -L.tiredHome; L.neutralRoad = -L.neutralHome; L.tiredRoad = -L.restedHome;
    return L;
  })();
  const restSpanPp = lifts.restedHome - lifts.tiredHome; // REST_SPAN_PP
  const homeCourtSpanPp = ((REAL.baseline.homeWins - (REAL.baseline.games - REAL.baseline.homeWins)) / REAL.baseline.games) * 100; // HOME_COURT_SPAN_PP
  const homeBasePct = (REAL.baseline.homeWins / REAL.baseline.games) * 100;

  // Same advantage-to-state mapping as restStatePair() in src/lib/schedule-value.ts.
  const stateOf = (adv, home) => home
    ? (adv === "home" ? "restedHome" : adv === "away" ? "tiredHome" : "neutralHome")
    : (adv === "away" ? "restedRoad" : adv === "home" ? "tiredRoad" : "neutralRoad");
  const STATES = ["restedHome", "neutralHome", "tiredHome", "restedRoad", "neutralRoad", "tiredRoad"];

  // 95% Wilson score interval, as winRateInterval() in src/lib/season-report.ts. Percent points, one decimal.
  function wilson(wins, games) {
    if (games <= 0) return null;
    const z = 1.96, p = wins / games, d = 1 + (z * z) / games;
    const c = (p + (z * z) / (2 * games)) / d;
    const r = (z * Math.sqrt((p * (1 - p)) / games + (z * z) / (4 * games * games))) / d;
    return { lower: Math.round(Math.max(0, c - r) * 1000) / 10, upper: Math.round(Math.min(1, c + r) * 1000) / 10 };
  }

  const cache = {};
  function compute(S) {
    if (cache[S.key]) return cache[S.key];
    const N = B2DATA.nights;
    const rows = {};
    FC.TEAMS.forEach((t) => {
      rows[t.abbreviation] = { abbreviation: t.abbreviation, name: `${t.city} ${t.name}`, games: 0, measured: 0, played: 0, projected: 0,
        miles: 0, tz: 0, counts: STATES.reduce((o, k) => (o[k] = 0, o), {}), rah: { wins: 0, n: 0 }, tor: { wins: 0, n: 0 } };
    });
    const league = { scheduled: 0, measured: 0, played: 0 };
    for (let d = N.first; d <= N.last; d = N.addDays(d, 1)) {
      for (const g of N.night(S, d).games) {
        league.scheduled++;
        const fin = g.status === "final";
        if (fin) league.played++;
        const ra = g.restAdvantage, ok = !!ra && !!g.homeFatigue && !!g.awayFatigue;
        if (ok) league.measured++;
        for (const home of [true, false]) {
          const r = rows[(home ? g.homeTeam : g.awayTeam).abbreviation];
          r.games++;
          if (fin) r.played++; else r.projected++;
          if (!ok) continue;
          r.measured++;
          const f = home ? g.homeFatigue : g.awayFatigue;
          r.miles += f.legMiles || 0; // one leg per game; travelDistanceMiles is the 7-day total
          if (!home && f.hasTimeZoneDisplacement) r.tz++; // road games across 2+ zones, as jetLagGames in the real app
          r.counts[stateOf(ra.advantageTeam, home)]++;
          if (fin && ra.advantageTeam === "home" && !g.neutralCity) {
            // A win is the team's score above its opponent's, as Team reads it (a level sample score counts as no win for either side).
            if (home) { r.rah.n++; if (g.homeScore > g.awayScore) r.rah.wins++; } else { r.tor.n++; if (g.awayScore > g.homeScore) r.tor.wins++; }
          }
        }
      }
    }
    const list = Object.values(rows).map((r) => {
      let worth = 0;
      STATES.forEach((k) => { worth += (r.counts[k] * lifts[k]) / 100; }); // scheduleValueWins()
      const unmeasured = r.measured === 0;
      return Object.assign(r, {
        miles: unmeasured ? null : Math.round(r.miles / 10) * 10, tz: unmeasured ? null : r.tz, worth: unmeasured ? null : worth,
        rahCi: r.rah.n >= 10 ? wilson(r.rah.wins, r.rah.n) : null, torCi: r.tor.n >= 10 ? wilson(r.tor.wins, r.tor.n) : null,
      });
    });
    return (cache[S.key] = { list, byAbbr: Object.fromEntries(list.map((r) => [r.abbreviation, r])), league });
  }

  window.B2DATA = Object.assign(window.B2DATA || {}, {
    leagueExtra: { source: "illustrative", real: REAL, lifts, restSpanPp, homeCourtSpanPp, homeBasePct, roadBasePct: 100 - homeBasePct, STATES, wilson, compute },
  });
})();
