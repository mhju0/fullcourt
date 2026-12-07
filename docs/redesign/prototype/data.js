/*
 * FullCourt redesign — SAMPLE DATA. Not live, and not for publication.
 *
 * Shapes mirror the real types in src/types/index.ts and src/lib/season-report.ts, using the
 * same field names. Each block carries `source`:
 *   "real:<file>"  copied from a published fact file in this repo (safe to quote)
 *   "illustrative" made up for layout only; real team codes, invented values
 *
 * States, read from the URL by FC.state():
 *   ?state=rich (default)   a full mid-season night
 *   ?state=thin             what is actually true on 2026-12-05: Cup-pending TBD gaps, projected
 *                           scores, a missing pair, no tip time, shooting all "—",
 *                           2 officiating games, no shot model
 *   ?state=empty            no games today (Christmas Eve)
 *   ?state=first            season opening night: days rest null, everything projected
 *   ?visit=first            first-visit UI (explainer line); independent of ?state
 *
 * Product truths the prototypes must respect:
 *   - differential = away − home (positive = home more rested). |d| < 0.5 → EVEN.
 *   - Gap words: <0.5 about even · 0.5–3 a bit · 3–5 clearly · 5+ much.
 *   - A "call" only when the rested team is home AND neutralCity is null.
 *   - Never a win probability. Rates are read against home court (59.9%), never 50%.
 *   - null → "—" ("Not measured"), never 0.
 *   - projectedFatigue = an EARLIER game in that team's season is still unplayed, so the score comes
 *     from the published schedule. Tonight's games are normally measured (false); games further out
 *     are projected. It is NOT the same as "not played yet".
 *   - Order games with an answer first (biggest gap first); pending or unmeasured games go last.
 */
(function () {
  "use strict";

  const LABEL = "Sample data";

  // ── Teams (real codes, names, cities; altitude per src: DEN, UTA) ─────────────────
  const T = (id, abbreviation, city, name) => ({ id, abbreviation, city, name });
  const TEAMS = [
    T(1, "ATL", "Atlanta", "Hawks"), T(2, "BOS", "Boston", "Celtics"), T(3, "BKN", "Brooklyn", "Nets"),
    T(4, "CHA", "Charlotte", "Hornets"), T(5, "CHI", "Chicago", "Bulls"), T(6, "CLE", "Cleveland", "Cavaliers"),
    T(7, "DAL", "Dallas", "Mavericks"), T(8, "DEN", "Denver", "Nuggets"), T(9, "DET", "Detroit", "Pistons"),
    T(10, "GSW", "Golden State", "Warriors"), T(11, "HOU", "Houston", "Rockets"), T(12, "IND", "Indiana", "Pacers"),
    T(13, "LAC", "LA", "Clippers"), T(14, "LAL", "Los Angeles", "Lakers"), T(15, "MEM", "Memphis", "Grizzlies"),
    T(16, "MIA", "Miami", "Heat"), T(17, "MIL", "Milwaukee", "Bucks"), T(18, "MIN", "Minnesota", "Timberwolves"),
    T(19, "NOP", "New Orleans", "Pelicans"), T(20, "NYK", "New York", "Knicks"), T(21, "OKC", "Oklahoma City", "Thunder"),
    T(22, "ORL", "Orlando", "Magic"), T(23, "PHI", "Philadelphia", "76ers"), T(24, "PHX", "Phoenix", "Suns"),
    T(25, "POR", "Portland", "Trail Blazers"), T(26, "SAC", "Sacramento", "Kings"), T(27, "SAS", "San Antonio", "Spurs"),
    T(28, "TOR", "Toronto", "Raptors"), T(29, "UTA", "Utah", "Jazz"), T(30, "WAS", "Washington", "Wizards"),
  ];
  const team = (abbr) => TEAMS.find((t) => t.abbreviation === abbr);

  // ── Helpers matching src/lib/rest-advantage-evidence.ts ─────────────────────────────
  const round2 = (n) => Math.round(n * 100) / 100;
  function restAdvantage(homeScore, awayScore) {
    if (homeScore == null || awayScore == null) return null;
    const differential = round2(awayScore - homeScore);
    const advantageTeam = Math.abs(differential) < 0.5 ? "neutral" : differential >= 0 ? "home" : "away";
    return { differential, advantageTeam };
  }
  function gapSize(ra) {
    if (!ra) return null; // not measured
    const g = Math.abs(ra.differential);
    if (g < 0.5) return { key: "even", words: "About even" };
    if (g < 3) return { key: "small", words: "A bit more rested" };
    if (g < 5) return { key: "medium", words: "Clearly more rested" };
    return { key: "large", words: "Much more rested" };
  }
  function isCalledSide(ra, neutralCity) {
    return !!ra && ra.advantageTeam === "home" && !neutralCity;
  }

  // FatigueInfo (src/types/index.ts:8). Defaults describe an unremarkable week.
  function F(score, o = {}) {
    return Object.assign({
      score, isBackToBack: false, is3In4: false, is4In6: false, travelDistanceMiles: 0,
      altitudePenalty: false, altitudeArenaLabel: null, daysRest: 1, gamesInLast7Days: 3,
      gamesInLast30Days: 14, isOvertimePenalty: false, roadTripConsecutiveAway: 0,
      hasTimeZoneDisplacement: false,
    }, o);
  }

  // GameResponse (src/types/index.ts). The recent arrays mirror GameDetailResponse.
  let gid = 41000;
  function G(away, home, o) {
    const g = Object.assign({
      id: ++gid, externalId: `sample-${gid}`, date: "2027-01-14", season: "2026-27", status: "scheduled",
      overtimePeriods: 0, tipOffEt: "7:00 PM ET", tipOffUtc: "2027-01-15T00:00:00Z",
      homeTeam: team(home), awayTeam: team(away), homeScore: null, awayScore: null,
      homeFatigue: null, awayFatigue: null, projectedFatigue: false, neutralCity: null,
      records: null, cupSchedulePending: { home: false, away: false }, seasonOpeners: { home: false, away: false },
    }, o);
    g.restAdvantage = g.cupSchedulePending.home || g.cupSchedulePending.away
      ? null
      : restAdvantage(g.homeFatigue && g.homeFatigue.score, g.awayFatigue && g.awayFatigue.score);
    return g;
  }
  const rec = (hw, hl, aw, al) => ({ home: { wins: hw, losses: hl }, away: { wins: aw, losses: al } });

  // ── RICH: a typical January night (illustrative) ────────────────────────────────────
  const richTonight = [
    G("BOS", "DEN", {
      tipOffEt: "9:00 PM ET", tipOffUtc: "2027-01-15T02:00:00Z", records: rec(25, 14, 27, 12),
      homeFatigue: F(3.1, { daysRest: 2, gamesInLast7Days: 2, travelDistanceMiles: 0 }),
      awayFatigue: F(9.42, { isBackToBack: true, daysRest: 0, travelDistanceMiles: 1770, altitudePenalty: true,
        altitudeArenaLabel: "Denver, 5,280 ft", hasTimeZoneDisplacement: true, roadTripConsecutiveAway: 2, gamesInLast7Days: 4 }),
    }),
    G("MIA", "CHA", {
      records: rec(11, 27, 20, 19),
      homeFatigue: F(7.61, { isBackToBack: true, daysRest: 0, is3In4: true, travelDistanceMiles: 650, gamesInLast7Days: 4 }),
      awayFatigue: F(2.05, { daysRest: 3, gamesInLast7Days: 2, travelDistanceMiles: 590 }),
    }),
    G("NYK", "PHI", {
      tipOffEt: "7:30 PM ET", tipOffUtc: "2027-01-15T00:30:00Z", records: rec(19, 20, 26, 13),
      homeFatigue: F(4.21, { travelDistanceMiles: 410 }), awayFatigue: F(4.38, { travelDistanceMiles: 95 }),
    }),
    G("GSW", "SAC", {
      tipOffEt: "10:00 PM ET", tipOffUtc: "2027-01-15T03:00:00Z", records: rec(18, 21, 21, 18),
      homeFatigue: F(4.3, { daysRest: 1 }),
      awayFatigue: F(7.94, { is3In4: true, daysRest: 1, travelDistanceMiles: 980, gamesInLast7Days: 4, roadTripConsecutiveAway: 1 }),
    }),
    G("OKC", "MEM", {
      tipOffEt: "8:00 PM ET", tipOffUtc: "2027-01-15T01:00:00Z", records: rec(17, 22, 31, 8),
      homeFatigue: F(4.1, { daysRest: 1 }), awayFatigue: F(5.52, { daysRest: 1, travelDistanceMiles: 1190, roadTripConsecutiveAway: 2 }),
    }),
    G("CHI", "MIL", {
      status: "scheduled", tipOffEt: "6:00 PM ET", tipOffUtc: "2027-01-14T23:00:00Z", records: rec(22, 17, 16, 23),
      // LIVE by the sample clock (now = 6:30 PM ET; 0–3h after tip); the product stores final scores only.
      homeFatigue: F(5.95, { daysRest: 1, isOvertimePenalty: true, travelDistanceMiles: 820 }),
      awayFatigue: F(3.8, { daysRest: 2, travelDistanceMiles: 85 }),
    }),
    G("SAS", "IND", {
      neutralCity: "Mexico City", tipOffEt: "8:00 PM ET", tipOffUtc: "2027-01-15T01:00:00Z", records: rec(20, 19, 23, 16),
      homeFatigue: F(6.88, { travelDistanceMiles: 2010, altitudePenalty: true, altitudeArenaLabel: "Mexico City, 7,350 ft", hasTimeZoneDisplacement: false, roadTripConsecutiveAway: 1 }),
      awayFatigue: F(6.1, { travelDistanceMiles: 760, altitudePenalty: true, altitudeArenaLabel: "Mexico City, 7,350 ft", roadTripConsecutiveAway: 1 }),
    }),
    G("HOU", "MIN", {
      tipOffEt: "8:00 PM ET", tipOffUtc: "2027-01-15T01:00:00Z", records: rec(24, 15, 25, 14),
      homeFatigue: F(2.95, { daysRest: 2, gamesInLast7Days: 2 }),
      awayFatigue: F(6.4, { isOvertimePenalty: true, daysRest: 1, travelDistanceMiles: 940, roadTripConsecutiveAway: 1 }),
    }),
    G("POR", "TOR", {
      records: rec(15, 24, 13, 26),
      homeFatigue: F(3.6, { daysRest: 2 }),
      awayFatigue: F(8.7, { roadTripConsecutiveAway: 5, hasTimeZoneDisplacement: true, travelDistanceMiles: 3120, gamesInLast7Days: 4 }),
    }),
  ];

  // Last night: finals with outcomes (illustrative). projectedFatigue false = measured.
  const richLastNight = [
    G("LAL", "UTA", { date: "2027-01-13", status: "final", homeScore: 118, awayScore: 104, projectedFatigue: false,
      homeFatigue: F(2.8, { daysRest: 2 }), awayFatigue: F(8.9, { isBackToBack: true, daysRest: 0, altitudePenalty: true, altitudeArenaLabel: "Salt Lake City, 4,226 ft", travelDistanceMiles: 580 }) }),
    G("ATL", "WAS", { date: "2027-01-13", status: "final", homeScore: 109, awayScore: 121, projectedFatigue: false,
      homeFatigue: F(3.4), awayFatigue: F(5.0, { travelDistanceMiles: 545 }) }),
    G("PHX", "DAL", { date: "2027-01-13", status: "final", overtimePeriods: 1, homeScore: 127, awayScore: 125, projectedFatigue: false,
      homeFatigue: F(6.2, { is4In6: true, daysRest: 1 }), awayFatigue: F(4.0, { travelDistanceMiles: 890 }) }),
    G("DET", "CLE", { date: "2027-01-13", status: "final", homeScore: 112, awayScore: 99, projectedFatigue: false,
      homeFatigue: F(4.6), awayFatigue: F(4.8, { travelDistanceMiles: 90 }) }),
  ];

  // Big gaps coming up: rested team at home, gap ≥ 5 (illustrative; /api/games/upcoming?minRA=5).
  const upcomingLarge = [
    { gameId: 41101, date: "2027-01-16", away: "LAC", home: "UTA", gap: 5.8 },
    { gameId: 41102, date: "2027-01-17", away: "ORL", home: "PHX", gap: 5.3 },
    { gameId: 41103, date: "2027-01-19", away: "BKN", home: "DEN", gap: 6.9 },
  ];

  // ── THIN: true on 2026-12-05 (Cup pending), values illustrative ─────────────────────
  gid = 42000;
  const cup = { home: true, away: true };
  const thinTonight = [
    G("NYK", "ORL", { date: "2026-12-05", cupSchedulePending: cup, tipOffEt: "7:00 PM ET" }),
    G("ATL", "MIA", { date: "2026-12-05", cupSchedulePending: cup, tipOffEt: "7:30 PM ET" }),
    G("LAL", "SAS", { date: "2026-12-05", cupSchedulePending: { home: true, away: false }, tipOffEt: "8:00 PM ET" }),
    G("CHI", "DET", { date: "2026-12-05", projectedFatigue: true, records: rec(9, 12, 10, 11),
      homeFatigue: F(3.9), awayFatigue: F(7.3, { isBackToBack: true, daysRest: 0, travelDistanceMiles: 240 }) }),
    // Missing pair, not Cup: shows "—" / "Not measured", never EVEN, never 0.
    G("WAS", "TOR", { date: "2026-12-05", records: rec(8, 13, 4, 17) }),
    // No tip time known: show the date only, never a guess.
    G("POR", "SAC", { date: "2026-12-05", tipOffEt: null, tipOffUtc: null,
      homeFatigue: F(4.4), awayFatigue: F(4.75, { travelDistanceMiles: 480 }) }),
  ];

  // ── EMPTY: no games today ───────────────────────────────────────────────────────────
  const emptyDay = { date: "2026-12-24", reason: "Christmas Eve. No games scheduled.", nextDate: "2026-12-25", nextCount: 5 };

  // ── FIRST: season opening night (illustrative) ──────────────────────────────────────
  gid = 43000;
  const opener = { home: true, away: true };
  const firstNight = [
    G("HOU", "OKC", { date: "2026-10-20", seasonOpeners: opener, records: rec(0, 0, 0, 0),
      homeFatigue: F(0.4, { daysRest: null, gamesInLast7Days: 0, gamesInLast30Days: 0 }),
      awayFatigue: F(0.9, { daysRest: null, gamesInLast7Days: 0, gamesInLast30Days: 0, travelDistanceMiles: 395 }) }),
    G("GSW", "LAL", { date: "2026-10-20", seasonOpeners: opener, tipOffEt: "10:00 PM ET", records: rec(0, 0, 0, 0),
      homeFatigue: F(0.3, { daysRest: null, gamesInLast7Days: 0, gamesInLast30Days: 0 }),
      awayFatigue: F(0.6, { daysRest: null, gamesInLast7Days: 0, gamesInLast30Days: 0, travelDistanceMiles: 340 }) }),
  ];

  // ── Recent results for the Game screen (TeamRecentResultGame, illustrative) ─────────
  function recent(abbr, seed) {
    const opps = ["LAL", "PHX", "UTA", "MIN", "DAL", "MEM", "CLE", "NYK"];
    return Array.from({ length: 5 }, (_, i) => {
      const t = 100 + ((seed * 7 + i * 13) % 25), o = 100 + ((seed * 11 + i * 5) % 25);
      return { gameId: 40000 + seed * 10 + i, date: `2027-01-${String(13 - i * 2).padStart(2, "0")}`,
        opponentAbbreviation: opps[(seed + i) % opps.length], isHome: (seed + i) % 2 === 0,
        teamScore: t, opponentScore: o === t ? o + 2 : o, won: t > (o === t ? o + 2 : o) };
    });
  }

  // ── Team season: TeamScheduleGame[] from DEN's side (illustrative, deterministic) ───
  // Dates are laid out around `today`: games before index `played` are finals before today, and the
  // game at `played` is the team's NEXT game. If the team is on today's slate, that game is the real
  // slate game (same id, opponent, venue, gap), so Team and Tonight always agree.
  function teamSeason(abbr, played, today, slate, cupWindow) {
    const opps = TEAMS.filter((t) => t.abbreviation !== abbr);
    let s = abbr.charCodeAt(0) * 31 + abbr.charCodeAt(2);
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const gaps = Array.from({ length: 82 }, () => (rnd() < 0.22 ? 1 : rnd() < 0.7 ? 2 : 3));
    const tonight = (slate || []).find((g) => g.homeTeam.abbreviation === abbr || g.awayTeam.abbreviation === abbr);
    const anchor = Date.parse(`${today}T12:00:00Z`) + (tonight ? 0 : 864e5);
    const offset = (i) => { let d = 0; if (i >= played) for (let k = played + 1; k <= i; k++) d += gaps[k]; else for (let k = i + 1; k <= played; k++) d -= gaps[k]; return d; };
    return Array.from({ length: 82 }, (_, i) => {
      const d = new Date(anchor + offset(i) * 864e5).toISOString().slice(0, 10);
      const isHome = rnd() < 0.5;
      const diffHomeRel = round2((rnd() - 0.5) * 12);
      const isPlayed = i < played;
      const ts = 100 + Math.floor(rnd() * 30), os = 100 + Math.floor(rnd() * 30);
      if (i === played && tonight) {
        const home = tonight.homeTeam.abbreviation === abbr;
        const pending = tonight.cupSchedulePending.home || tonight.cupSchedulePending.away;
        return { id: tonight.id, date: tonight.date, tipOffEt: tonight.tipOffEt, tipOffUtc: tonight.tipOffUtc,
          status: tonight.status, isHome: home, neutralCity: tonight.neutralCity,
          opponent: home ? tonight.awayTeam : tonight.homeTeam, teamScore: null, opponentScore: null,
          restAdvantage: tonight.restAdvantage, projectedFatigue: tonight.projectedFatigue, cupSchedulePending: pending };
      }
      const inCupWindow = cupWindow && !isPlayed && d >= cupWindow[0] && d <= cupWindow[1];
      return {
        id: 50000 + i, date: d, tipOffEt: "7:00 PM ET", tipOffUtc: null,
        status: isPlayed ? "final" : "scheduled", isHome, neutralCity: null,
        opponent: opps[i % opps.length],
        teamScore: isPlayed ? ts : null, opponentScore: isPlayed ? (os === ts ? os + 3 : os) : null,
        restAdvantage: inCupWindow ? null : restAdvantage(0, diffHomeRel), // home-relative, as the API sends it
        projectedFatigue: i > played, cupSchedulePending: inCupWindow,
      };
    });
  }

  // ── Schedule Edge: ScheduleDisparityResponse (illustrative values, real codes) ──────
  function scheduleEdge(thin) {
    let s = 7;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const teams = TEAMS.map((t) => {
      const fav = 18 + Math.floor(rnd() * 16), unf = 18 + Math.floor(rnd() * 16);
      return { teamId: t.id, abbreviation: t.abbreviation, name: `${t.city} ${t.name}`,
        netRestEdge: Math.floor(rnd() * 21) - 10,
        favorableGames: fav, unfavorableGames: unf, netEdgeGames: fav - unf,
        scheduleValueWins: round2((fav - unf) * 0.031),
        bigFavorableGames: Math.floor(fav / 4), bigUnfavorableGames: Math.floor(unf / 4),
        backToBackEdge: Math.floor(rnd() * 9) - 4, threeInFourEdge: Math.floor(rnd() * 7) - 3 };
    }).sort((a, b) => b.netEdgeGames - a.netEdgeGames);
    if (thin) teams.slice(-2).forEach((t) => { // unmeasured rows: null means not measured
      t.favorableGames = t.unfavorableGames = t.netEdgeGames = t.scheduleValueWins = t.bigFavorableGames = t.bigUnfavorableGames = null;
    });
    return {
      source: "illustrative", season: "2026-27", provisional: true,
      missingFixtureGames: thin ? 4 : 0, latestFinalDate: thin ? "2026-12-04" : "2027-01-13",
      scheduledGames: 1230,
      league: { delta: 14, gamesWithAnyEdge: thin ? 610 : 1004, gamesWithThreePlusEdge: thin ? 170 : 302,
        countedGames: 1170, measuredGames: thin ? 958 : 1170, projectedGames: thin ? 654 : 560 },
      teams,
    };
  }

  // ── Season record so far (SeasonReport subset, illustrative) ────────────────────────
  const seasonSoFar = (thin) => ({
    source: "illustrative", season: "2026-27", label: "Season to date",
    completedGames: thin ? 310 : 610,
    homeRate: { games: thin ? 310 : 610, homeWins: thin ? 172 : 341, winPct: thin ? 55.5 : 55.9 },
    overall: { games: thin ? 188 : 372, restedTeamWins: thin ? 106 : 215, winPct: thin ? 56.4 : 57.8,
      interval: thin ? { lower: 49.2, upper: 63.3 } : { lower: 52.7, upper: 62.7 } },
    missingFatigueGames: thin ? 26 : 0,
  });

  // ── Evidence: REAL, from ml/rest_split_facts.json ───────────────────────────────────
  const evidence = {
    source: "real:ml/rest_split_facts.json",
    sample: { scoredGames: 47094, firstSeason: "1985-86", lastSeason: "2025-26", seasons: 41 },
    baseline: { games: 47094, homeWinPct: 59.9, roadWinPct: 40.1 },
    restedAtHome: { games: 28117, winPct: 61.1, ranges: [
      { key: "small", label: "A bit more rested", span: "0.5–3", games: 17352, winPct: 59.9 },
      { key: "medium", label: "Clearly more rested", span: "3–5", games: 6866, winPct: 61.9 },
      { key: "large", label: "Much more rested", span: "5+", games: 3899, winPct: 65.1 } ] },
    restedOnRoad: { games: 10670, winPct: 42.4, roadBaselinePct: 40.1, ranges: [
      { key: "small", games: 8926, winPct: 42.0 }, { key: "medium", games: 1496, winPct: 44.1 }, { key: "large", games: 248, winPct: 46.4 } ] },
    restedOnRoadByEra: [
      { label: "All seasons", seasons: 41, games: 10670, winPct: 42.4, roadBaselinePct: 40.1, liftPp: 2.3 },
      { label: "Last 10 seasons", seasons: 10, games: 2798, winPct: 47.7, roadBaselinePct: 43.8, liftPp: 3.9 },
      { label: "Last 5 seasons", seasons: 5, games: 1490, winPct: 49.6, roadBaselinePct: 44.7, liftPp: 4.9 } ],
    // Home court over time: only these two anchors are real (src/types/index.ts comment).
    homeCourtAnchors: [ { season: "1987-88", homeWinPct: 67.9 }, { season: "2023-24", homeWinPct: 54.3 } ],
    caveat: "This shows what happened, not what caused it.",
  };

  // ── Studies ─────────────────────────────────────────────────────────────────────────
  // Shooting: REAL rows from public/data/player-rest.json (2025-26; both arms ≥ 50 shots).
  // eFG% with no rest (played yesterday) vs 2+ days off; difference = rested − no rest.
  const P = (player, team, position, games, fga, efg, noRestFga, noRestEfg, restedFga, restedEfg) =>
    ({ player, team, position, games, fga, efg, noRestFga, noRestEfg, restedFga, restedEfg,
       difference: round2(restedEfg - noRestEfg) });
  const shootingRich = { source: "real:public/data/player-rest.json", season: "2025-26", qualified: 263, rows: [
    P("Jaylen Brown", "BOS", "G", 71, 1543, 52.24, 108, 48.61, 476, 50.32),
    P("Tyrese Maxey", "PHI", "G", 70, 1501, 53.56, 310, 51.94, 360, 50.97),
    P("Jalen Brunson", "NYK", "G", 74, 1475, 53.32, 223, 49.33, 339, 56.64),
    P("Luka Dončić", "LAL", "G", 64, 1457, 56.28, 158, 65.51, 416, 54.45),
    P("Donovan Mitchell", "CLE", "G", 70, 1403, 56.31, 226, 55.97, 380, 61.84),
    P("Kevin Durant", "HOU", "F", 78, 1376, 58.79, 266, 58.08, 258, 57.75),
    P("Jamal Murray", "DEN", "G", 75, 1360, 57.32, 255, 62.94, 327, 56.42),
    P("Shai Gilgeous-Alexander", "OKC", "G", 68, 1321, 59.69, 208, 57.45, 356, 61.38) ] };
  // Thin is REAL too: 2026-27 has 330 players and every one has an empty rest arm.
  const shootingThin = { source: "real:src/data/shooting-current.json", season: "2026-27", qualified: 0,
    note: "No player has shots in both rest groups yet. Differences appear after more games.",
    rows: shootingRich.rows.map((r) => Object.assign({}, r, { games: 3, fga: 40, efg: null, noRestFga: 0, noRestEfg: null, restedFga: 0, restedEfg: null, difference: null })) };

  const playoffs = { source: "real:ml/playoff_rest_facts.json",
    finding: "In later rounds, home-court teams won more often against an opponent coming off a long series.",
    bars: [ { label: "Opponent finished early", winPct: 68.9, n: 74 }, { label: "Opponent played a long series", winPct: 85.6, n: 90 } ],
    caveat: "Historical, and it doesn't separate tiredness from team strength." };

  const absences = { source: "real:ml/availability_facts.json",
    finding: "Teams without their best player finished about 3 points worse, about the size of home court.",
    effects: [ { label: "Best player out", points: 3.03 }, { label: "Home court", points: 2.7 },
      { label: "Back-to-back", points: 1.86 }, { label: "Visiting altitude", points: 1.73 }, { label: "Coming off overtime", points: 0.54 } ],
    coverage: "1997-98 to 2025-26", caveat: "This shows what happened, not what caused it. It is not a live injury feed." };

  const officiating = { source: "real:src/data/officiating.json",
    seasons: [ { season: "2024-25", through: "2025-04-13", games: 399, missed: 244, wrong: 61 },
      { season: "2025-26", through: "2026-04-12", games: 386, missed: 308, wrong: 68 } ],
    current: { season: "2026-27", through: "2026-10-21", games: 2, missed: 3, wrong: 2 },
    caveat: "Only the close-game endings the NBA chose to review." };

  // Shot value: ILLUSTRATIVE grid shape (cellX −25..24, cellY −5..41 ft); thin = no model yet.
  function shotGrid(withModel) {
    const cells = [];
    for (let y = -4; y <= 30; y += 2) for (let x = -24; x <= 24; x += 2) {
      const r = Math.hypot(x, y), three = r > 23.75 || (Math.abs(x) >= 22 && y < 9);
      if (r > 30) continue;
      const fga = Math.max(0, Math.round((r < 4 ? 900 : three ? 220 : 90) * Math.exp(-r / 40)));
      const ev = r < 4 ? 1.24 : three ? (Math.abs(x) >= 22 && y < 9 ? 1.16 : 1.05) : 0.8 + Math.max(0, 6 - r) * 0.04;
      cells.push({ cellX: x, cellY: y, fga, expectedEfg: withModel ? round2(ev / 2 + 0.02) : null });
    }
    return { source: "illustrative", season: withModel ? "2025-26" : "2026-27", cells,
      modelReady: withModel, note: withModel ? null : "Model estimates are waiting for more games. Shot locations are shown." };
  }

  // The empty day keeps its own dates: last night is Dec 23, upcoming big gaps are after Dec 25.
  const emptyLastNight = richLastNight.map((g) => Object.assign({}, g, { date: "2026-12-23", season: "2026-27" }));
  const emptyUpcoming = [
    { gameId: 41201, date: "2026-12-26", away: "LAC", home: "UTA", gap: 5.8 },
    { gameId: 41202, date: "2026-12-27", away: "ORL", home: "PHX", gap: 5.3 },
  ];

  // ── State switch ────────────────────────────────────────────────────────────────────
  const STATES = {
    rich: { today: "2027-01-14", now: "2027-01-14T23:30:00Z", slate: richTonight, lastNight: richLastNight, upcomingLarge, empty: null,
      notice: null, shooting: shootingRich, shotValue: shotGrid(true), officiatingCurrent: officiating.seasons[1] },
    thin: { today: "2026-12-05", now: "2026-12-05T21:00:00Z", slate: thinTonight, lastNight: [], upcomingLarge: [], empty: null,
      notice: "Rest gaps for Dec 5 – Jan 9 are waiting on the NBA Cup schedule.",
      shooting: shootingThin, shotValue: shotGrid(false), officiatingCurrent: officiating.current },
    empty: { today: emptyDay.date, now: "2026-12-24T17:00:00Z", slate: [], lastNight: emptyLastNight, upcomingLarge: emptyUpcoming, empty: emptyDay,
      notice: null, shooting: shootingRich, shotValue: shotGrid(true), officiatingCurrent: officiating.seasons[1] },
    first: { today: "2026-10-20", now: "2026-10-20T21:00:00Z", slate: firstNight, lastNight: [], upcomingLarge: [], empty: null,
      notice: "Opening night. Rest builds up as the season goes.",
      shooting: shootingThin, shotValue: shotGrid(false), officiatingCurrent: null },
  };

  // Game phase from the clock, as src/lib/game-phase.ts does: LIVE 0–3h after tip, PENDING 3–12h, no stored live score.
  function phase(g, nowIso) {
    if (g.status === "final") return "final";
    if (g.status === "postponed" || g.status === "cancelled") return g.status;
    if (!g.tipOffUtc || !nowIso) return "scheduled";
    const h = (Date.parse(nowIso) - Date.parse(g.tipOffUtc)) / 36e5;
    return h >= 0 && h < 3 ? "live" : h >= 3 && h < 12 ? "pending" : "scheduled";
  }

  // The night in numbers. "Home rested" is the one case where rest has shown up in 41 seasons.
  function nightCounts(slate) {
    const measured = slate.filter((g) => g.restAdvantage);
    const clear = measured.filter((g) => Math.abs(g.restAdvantage.differential) >= 3);
    const homeRested = clear.filter((g) => isCalledSide(g.restAdvantage, g.neutralCity));
    return { games: slate.length, measured: measured.length, pending: slate.length - measured.length,
      clear: clear.length, clearHomeRested: homeRested.length, clearVisitorRested: clear.length - homeRested.length };
  }

  function param(name, fallback) {
    try { return new URLSearchParams(location.search).get(name) || fallback; } catch { return fallback; }
  }
  const PLAYED = { rich: 39, thin: 21, empty: 28, first: 0 };
  function state() {
    const key = param("state", "rich");
    const s = STATES[key] || STATES.rich;
    const thin = key === "thin" || key === "first";
    return Object.assign({ key: STATES[key] ? key : "rich", label: LABEL, firstVisit: param("visit", "") === "first",
      teams: TEAMS, evidence, playoffs, absences, officiating,
      scheduleEdge: scheduleEdge(thin), seasonSoFar: seasonSoFar(thin),
      teamSeason: (abbr) => teamSeason(abbr, PLAYED[key] ?? 39, s.today, s.slate, key === "thin" ? ["2026-12-05", "2027-01-09"] : null), recent }, s);
  }

  window.FC = { LABEL, state, phase, nightCounts, gapSize, isCalledSide, restAdvantage, team, TEAMS, param };
})();
