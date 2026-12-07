/* b2-strip data: a deterministic generator of sample slates for any night of the 2026-27 season.
   source: "illustrative". Same output on every load: no Math.random, everything seeded by date.
   Shapes match GameResponse in ../data.js. Today and the night before come straight from the state in data.js. */
(function () {
  "use strict";
  const FIRST = "2026-10-20", LAST = "2027-04-12";
  const ID0 = 700000, STRIDE = 20; // id = ID0 + dayIndex * STRIDE + slot, so an id carries its own date
  const DAY = 864e5;
  const ms = (d) => Date.parse(d + "T12:00:00Z");
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  const addDays = (d, n) => iso(ms(d) + n * DAY);
  const dayIdx = (d) => Math.round((ms(d) - ms(FIRST)) / DAY);
  const dow = (d) => new Date(ms(d)).getUTCDay();

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function rng(seed) {
    let a = hash(String(seed));
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Nights with no games, in this sample season.
  function offReason(d) {
    if (d === "2026-12-24") return "Christmas Eve. No games scheduled.";
    if (d === "2026-11-26") return "Thanksgiving. No games scheduled.";
    if (d >= "2027-02-13" && d <= "2027-02-18") return "All-Star break. No games scheduled.";
    return null;
  }
  const inSeason = (d) => d >= FIRST && d <= LAST;

  // Eastern time: EDT until Nov 1 2026 and from Mar 14 2027, EST between.
  const etOffset = (d) => (d >= "2026-11-01" && d < "2027-03-14" ? 5 : 4);
  const SLOTS = [["7:00 PM ET", 19, 0], ["7:30 PM ET", 19, 30], ["8:00 PM ET", 20, 0], ["8:30 PM ET", 20, 30], ["10:00 PM ET", 22, 0], ["10:30 PM ET", 22, 30]];
  const tipUtc = (d, h, m) => new Date(ms(d) - 12 * 36e5 + (h + etOffset(d)) * 36e5 + m * 6e4).toISOString().replace(".000Z", "Z");

  const CITY = { DEN: "Denver, 5,280 ft", UTA: "Salt Lake City, 4,226 ft" };

  // The sample schedule: every game night pairs teams so each team plays about 82 games, the teams
  // with the fewest games go first, and a team rarely plays three nights running.
  const SCHED = (function () {
    const days = [];
    for (let d = FIRST; d <= LAST; d = addDays(d, 1)) if (!offReason(d)) days.push(d);
    const weight = [0.8, 1.1, 1.0, 1.25, 0.8, 1.2, 0.9]; // Sun..Sat
    const wsum = days.reduce((a, d) => a + weight[dow(d)], 0);
    const target = 30 * 82 / 2;
    const played = {}, lastTwo = {}, homeN = {};
    FC.TEAMS.forEach((t) => { played[t.abbreviation] = 0; lastTwo[t.abbreviation] = []; homeN[t.abbreviation] = 0; });
    const out = {};
    let made = 0, owed = 0;
    for (const d of days) {
      const r = rng("sched:" + d);
      owed += target * weight[dow(d)] / wsum;
      let n = Math.max(2, Math.min(14, Math.round(owed - made)));
      const ready = FC.TEAMS.filter((t) => played[t.abbreviation] < 82).map((t) => {
        const a = t.abbreviation, recent = lastTwo[a];
        const streak = recent.length === 2 && recent[1] === addDays(d, -1) && recent[0] === addDays(d, -2);
        return { t, key: played[a] * 10 + (streak ? 1000 : 0) + (recent[1] === addDays(d, -1) ? 4 : 0) + r() * 3 };
      }).sort((x, y) => x.key - y.key);
      n = Math.min(n, Math.floor(ready.length / 2));
      const pick = ready.slice(0, n * 2).map((x) => x.t);
      for (let i = pick.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pick[i], pick[j]] = [pick[j], pick[i]]; }
      const pairs = [];
      for (let k = 0; k < n; k++) {
        let a = pick[k * 2], b = pick[k * 2 + 1];
        if (homeN[a.abbreviation] > homeN[b.abbreviation] || (homeN[a.abbreviation] === homeN[b.abbreviation] && r() < 0.5)) [a, b] = [b, a];
        pairs.push({ home: a, away: b });
        homeN[a.abbreviation]++;
        for (const t of [a, b]) { played[t.abbreviation]++; lastTwo[t.abbreviation] = [lastTwo[t.abbreviation][1], d].filter(Boolean).slice(-2); }
      }
      made += n;
      out[d] = pairs;
    }
    return out;
  })();
  // A team's games before a date, newest first: [{date, home}]
  function before(abbr, d, span) {
    const out = [];
    for (let k = 1; k <= span; k++) {
      const x = addDays(d, -k), p = SCHED[x];
      if (!p) continue;
      const g = p.find((q) => q.home.abbreviation === abbr || q.away.abbreviation === abbr);
      if (g) out.push({ date: x, ago: k, home: g.home.abbreviation === abbr });
    }
    return out;
  }

  // One flight leg into a game: 0 for a home game after a home game. Its own seed, so every page agrees.
  const legCache = {};
  function leg(abbr, d, away) {
    const k = abbr + d;
    if (legCache[k]) return legCache[k];
    const last = before(abbr, d, 30)[0], rl = rng("leg:" + k);
    const miles = away ? (last && !last.home ? 200 + Math.floor(rl() * 14) * 100 : 300 + Math.floor(rl() * 12) * 100)
      : (last && !last.home ? 300 + Math.floor(rl() * 14) * 100 : 0);
    return (legCache[k] = { miles, tz: away && miles >= 1100 && rl() < 0.5 });
  }

  // One team's week, built from its load score so the figures and the strip never disagree.
  function fatigue(abbr, d, away, homeAbbr, r) {
    const prev = before(abbr, d, 30);
    const last = prev[0];
    const daysRest = last ? last.ago - 1 : null; // null: first game of the season
    const games7 = prev.filter((x) => x.ago <= 6).length + 1;
    const games30 = prev.length + 1;
    const b2b = daysRest === 0;
    const is4In6 = prev.filter((x) => x.ago <= 5).length >= 3;
    const is3In4 = !is4In6 && prev.filter((x) => x.ago <= 3).length >= 2;
    let road = 0; if (away) { road = 1; for (const x of prev) { if (x.home) break; road++; } }
    const alt = away && CITY[homeAbbr];
    const today = leg(abbr, d, away);
    // Miles flown in the last 7 days, this trip included; the leg alone is legMiles.
    const travel = today.miles + prev.filter((x) => x.ago <= 6).reduce((a, x) => a + leg(abbr, x.date, !x.home).miles, 0);
    const tz = today.tz;
    const ot = r() < 0.07;
    let s = games30 * 0.18 + games7 * 0.7 + (b2b ? 2.6 : 0) + (is4In6 ? 1.4 : is3In4 ? 0.8 : 0) + travel / 1000 * 0.9
      + (alt ? 1.1 : 0) + (tz ? 0.6 : 0) + (road >= 4 ? 0.5 : 0) + (ot ? 0.4 : 0) - (daysRest != null && daysRest >= 3 ? 1.2 : 0) + r() * 0.6;
    if (daysRest == null) s = 0.3 + r() * 0.4;
    s = Math.max(0.2, Math.min(11.5, s));
    return {
      score: Math.round(s * 100) / 100, isBackToBack: b2b, is3In4, is4In6, travelDistanceMiles: travel, legMiles: today.miles,
      altitudePenalty: !!alt, altitudeArenaLabel: alt ? CITY[homeAbbr] : null, daysRest, gamesInLast7Days: games7,
      gamesInLast30Days: games30, isOvertimePenalty: ot, roadTripConsecutiveAway: road, hasTimeZoneDisplacement: tz,
      // The nights (1 = last night) before this game on which the team played, out to 9 days: the strip draws these as they are.
      pastDays: prev.filter((x) => x.ago <= 9).map((x) => x.ago).sort((a, b) => a - b),
    };
  }

  // The base slate for a date, before any state rules. cup: every game waits on the Cup schedule.
  function generate(d, kind, cup, quirks) {
    const r = rng("night:" + d);
    const pairs = SCHED[d] || [];
    const n = pairs.length;
    const base = dayIdx(d) * STRIDE + ID0;
    const out = [];
    for (let k = 0; k < n; k++) {
      const away = pairs[k].away, home = pairs[k].home;
      const hf = fatigue(home.abbreviation, d, false, home.abbreviation, r), af = fatigue(away.abbreviation, d, true, home.abbreviation, r);
      const slot = SLOTS[Math.floor(r() * SLOTS.length)];
      const id = base + k;
      const qk = quirks ? quirks[k % quirks.length] : null; // a night with a Cup-pending game, a missing pair or no tip time
      const cupG = cup || qk === "cup" || qk === "cuphome";
      const noPair = qk === "missing";
      const g = {
        id, externalId: `sample-${id}`, date: d, season: "2026-27", status: kind === "past" ? "final" : "scheduled",
        overtimePeriods: 0, tipOffEt: slot[0], tipOffUtc: tipUtc(d, slot[1], slot[2]), homeTeam: home, awayTeam: away,
        homeScore: null, awayScore: null, homeFatigue: cupG || noPair ? null : hf, awayFatigue: cupG || noPair ? null : af,
        projectedFatigue: kind === "future" || qk === "projected", neutralCity: null, records: null,
        cupSchedulePending: { home: cupG, away: !!cup || qk === "cup" }, seasonOpeners: { home: hf.daysRest == null && !cupG, away: af.daysRest == null && !cupG },
      };
      if (qk === "notip") { g.tipOffEt = null; g.tipOffUtc = null; }
      g.restAdvantage = cupG || noPair ? null : FC.restAdvantage(hf.score, af.score);
      if (kind === "past") {
        const edge = cup ? 0 : (af.score - hf.score) * 0.012;
        const rr = rng("result:" + id); // its own stream: a night's rest figures never depend on whether it has been played
        const homeWins = rr() < Math.max(0.3, Math.min(0.8, 0.58 + edge));
        const total = 196 + Math.floor(rr() * 36), margin = 1 + Math.floor(rr() * rr() * 24);
        const ot = rr() < 0.05;
        const win = Math.ceil((total + margin) / 2), lose = total - win; // win - lose >= margin >= 1: a final is never level
        g.homeScore = homeWins ? win : lose; g.awayScore = homeWins ? lose : win;
        if (ot) { g.overtimePeriods = 1; g.homeScore = homeWins ? 121 + (win % 6) : 118 + (win % 6); g.awayScore = g.homeScore + (homeWins ? -2 : 3); }
      }
      out.push(g);
    }
    return out;
  }

  // night(S, date): { date, kind: "today"|"past"|"future"|"outside", games, reason }
  // Every night, today and last night included, comes from this one generator, so any figure shown on two
  // pages is counted off the same games.
  const THIN_TODAY = ["cup", "cup", "cuphome", "projected", "missing", "notip"]; // thin: Cup TBD, a missing pair, no tip time
  let night = function (S, date) {
    if (!inSeason(date)) return { date, kind: "outside", games: [], reason: date < FIRST ? "The sample season starts on Oct 20, 2026." : "The sample regular season ends on Apr 12, 2027." };
    const kind = date === S.today ? "today" : date < S.today ? "past" : "future";
    const off = offReason(date);
    if (off) return { date, kind, games: [], reason: off };
    const cup = S.key === "thin" && kind === "future" && date >= "2026-12-05" && date <= "2027-01-09";
    const quirks = S.key === "thin" && kind === "today" ? THIN_TODAY : null;
    const games = generate(date, kind === "today" ? "today" : kind, cup, quirks);
    return { date, kind, games, reason: games.length ? null : "No sample games for this night.", cup };
  };

  function byId(S, id) {
    const n = Number(id);
    if (!(n >= ID0)) return null;
    const date = addDays(FIRST, Math.floor((n - ID0) / STRIDE));
    if (!inSeason(date)) return null;
    return night(S, date).games.find((g) => g.id === n) || null;
  }

  // What one day cell shows: how many games, how many clear rest gaps with the rested team at home.
  function mark(S, date) {
    const nt = night(S, date);
    const c = FC.nightCounts(nt.games);
    return { kind: nt.kind, games: nt.games.length, clear: c.clearHomeRested, pending: c.pending, off: !nt.games.length, reason: nt.reason };
  }

  // A game opened from a team's season calendar (ids 50000+, one calendar per team, so the team travels in the URL).
  function fromTeamSeason(S, abbr, id) {
    const t = FC.team(String(abbr || "").toUpperCase());
    const e = t && S.teamSeason(t.abbreviation).find((x) => x.id === Number(id));
    if (!e) return null;
    const r = rng("team:" + t.abbreviation + ":" + id);
    const dif = e.restAdvantage ? e.restAdvantage.differential : 0;
    let hs = 3 + r() * 3, as = hs + dif;
    const lo = Math.min(hs, as); if (lo < 0.3) { hs += 0.3 - lo; as += 0.3 - lo; }
    const home = e.isHome ? t : e.opponent, away = e.isHome ? e.opponent : t;
    const measured = !!e.restAdvantage && !e.cupSchedulePending;
    const hf = measured ? fatigue(hs, false, home.abbreviation, r) : null, af = measured ? fatigue(as, true, home.abbreviation, r) : null;
    const fin = e.status === "final";
    const tsH = e.isHome ? e.teamScore : e.opponentScore, tsA = e.isHome ? e.opponentScore : e.teamScore;
    return {
      id: e.id, externalId: `sample-${e.id}`, date: e.date, season: "2026-27", status: e.status, overtimePeriods: 0,
      tipOffEt: e.tipOffEt, tipOffUtc: e.tipOffUtc, homeTeam: home, awayTeam: away, homeScore: fin ? tsH : null, awayScore: fin ? tsA : null,
      homeFatigue: hf, awayFatigue: af, projectedFatigue: !!e.projectedFatigue, neutralCity: e.neutralCity, records: null,
      cupSchedulePending: { home: !!e.cupSchedulePending, away: !!e.cupSchedulePending }, seasonOpeners: { home: false, away: false },
      restAdvantage: measured ? FC.restAdvantage(hf.score, af.score) : null,
    };
  }

  function nextWithGames(S, date, step) {
    for (let d = addDays(date, step), i = 0; i < 60 && inSeason(d); d = addDays(d, step), i++) if (night(S, d).games.length) return d;
    return null;
  }

  // One season per team, read off the generated nights, so Team, League and Tonight always agree
  // on who plays whom and when. Nights are cached per state and date.
  const cache = new Map();
  const nightRaw = night;
  night = function (S, date) { const k = S.key + ":" + date; if (!cache.has(k)) cache.set(k, nightRaw(S, date)); return cache.get(k); };
  function seasonFor(S, abbr) {
    const out = [];
    for (let d = FIRST; d <= LAST; d = addDays(d, 1)) {
      for (const g of night(S, d).games) {
        const home = g.homeTeam.abbreviation === abbr;
        if (!home && g.awayTeam.abbreviation !== abbr) continue;
        const fin = g.status === "final";
        out.push({ id: g.id, date: g.date, tipOffEt: g.tipOffEt, tipOffUtc: g.tipOffUtc, status: g.status, isHome: home, neutralCity: g.neutralCity,
          opponent: home ? g.awayTeam : g.homeTeam, teamScore: fin ? (home ? g.homeScore : g.awayScore) : null, opponentScore: fin ? (home ? g.awayScore : g.homeScore) : null,
          restAdvantage: g.restAdvantage, projectedFatigue: !!g.projectedFatigue,
          cupSchedulePending: !!(g.cupSchedulePending && (g.cupSchedulePending.home || g.cupSchedulePending.away)) });
      }
    }
    return out;
  }
  // Every night of the season in one pass: the one place that counts games for League, Tonight and the load chart.
  function eachNight(S, fn) { for (let d = FIRST; d <= LAST; d = addDays(d, 1)) fn(night(S, d), d); }
  function totals(S) {
    const t = { scheduled: 0, played: 0, measured: 0, anyEdge: 0, threePlus: 0, last: null, byDay: [] };
    eachNight(S, (nt, d) => {
      let b2b = 0;
      for (const g of nt.games) {
        t.scheduled++;
        const fin = g.status === "final";
        if (fin) { t.played++; t.last = d; }
        if (g.restAdvantage && g.homeFatigue && g.awayFatigue) {
          t.measured++;
          if (g.restAdvantage.advantageTeam !== "neutral") t.anyEdge++;
          if (Math.abs(g.restAdvantage.differential) >= 3) t.threePlus++;
        }
        if (d < S.today) { if (g.homeFatigue && g.homeFatigue.isBackToBack) b2b++; if (g.awayFatigue && g.awayFatigue.isBackToBack) b2b++; }
      }
      if (d < S.today) t.byDay.push({ date: d, games: nt.games.length, b2b });
    });
    return t;
  }
  // 95% Wilson interval, percent points.
  function wilson(w, n) {
    if (n <= 0) return null;
    const z = 1.96, p = w / n, dd = 1 + (z * z) / n, c = (p + (z * z) / (2 * n)) / dd, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / dd;
    return { lower: Math.round(Math.max(0, c - h) * 1000) / 10, upper: Math.round(Math.min(1, c + h) * 1000) / 10 };
  }
  // The season so far: every final before today. Rested home = the home team had the rest edge (not neutral).
  function soFar(S, base) {
    let games = 0, homeWins = 0, rn = 0, rw = 0, miss = 0;
    eachNight(S, (nt) => {
      if (nt.kind !== "past") return;
      for (const g of nt.games) {
        games++; if (g.homeScore > g.awayScore) homeWins++;
        if (!g.restAdvantage || !g.homeFatigue || !g.awayFatigue) { miss++; continue; }
        if (g.restAdvantage.advantageTeam === "home" && !g.neutralCity) { rn++; if (g.homeScore > g.awayScore) rw++; }
      }
    });
    const pct = (w, n) => (n ? Math.round((w / n) * 1000) / 10 : null);
    return Object.assign({}, base, { completedGames: games, homeRate: { games, homeWins, winPct: pct(homeWins, games) },
      overall: { games: rn, restedTeamWins: rw, winPct: pct(rw, rn), interval: wilson(rw, rn) }, missingFatigueGames: miss });
  }
  function edgeFor(st, base) {
    const rows = {};
    FC.TEAMS.forEach((t) => { rows[t.abbreviation] = { teamId: t.id, abbreviation: t.abbreviation, name: `${t.city} ${t.name}`, favorableGames: 0, unfavorableGames: 0, bigFavorableGames: 0, bigUnfavorableGames: 0, backToBackEdge: 0, threeInFourEdge: 0, netRestEdge: 0, measuredN: 0 }; });
    eachNight(st, (nt) => {
      for (const g of nt.games) {
        const ra = g.restAdvantage; if (!ra || !g.homeFatigue || !g.awayFatigue) continue;
        const big = (FC.gapSize(ra) || {}).key === "large";
        for (const home of [true, false]) {
          const r = rows[(home ? g.homeTeam : g.awayTeam).abbreviation];
          const rel = home ? ra.differential : -ra.differential;
          const me = home ? g.homeFatigue : g.awayFatigue, op = home ? g.awayFatigue : g.homeFatigue;
          r.measuredN++;
          if (Math.abs(rel) >= 0.5) { if (rel > 0) { r.favorableGames++; if (big) r.bigFavorableGames++; } else { r.unfavorableGames++; if (big) r.bigUnfavorableGames++; } }
          r.backToBackEdge += (op.isBackToBack && !me.isBackToBack ? 1 : 0) - (me.isBackToBack && !op.isBackToBack ? 1 : 0);
          const dense = (f) => f.is3In4 || f.is4In6;
          r.threeInFourEdge += (dense(op) && !dense(me) ? 1 : 0) - (dense(me) && !dense(op) ? 1 : 0);
          r.netRestEdge += rel;
        }
      }
    });
    // A team is "not measured" only when none of its games has a reading.
    const teams = Object.values(rows).map((r) => Object.assign(r, { netEdgeGames: r.favorableGames - r.unfavorableGames, netRestEdge: Math.round(r.netRestEdge) }))
      .sort((a, b) => b.netEdgeGames - a.netEdgeGames || b.favorableGames - a.favorableGames || a.abbreviation.localeCompare(b.abbreviation));
    teams.forEach((t) => { if (!t.measuredN) t.favorableGames = t.unfavorableGames = t.netEdgeGames = t.bigFavorableGames = t.bigUnfavorableGames = null; t.scheduleValueWins = null; });
    teams.sort((a, b) => (a.netEdgeGames == null) - (b.netEdgeGames == null));
    const T = totals(st);
    return Object.assign({}, base, { teams, scheduledGames: T.scheduled, missingFixtureGames: 0, latestFinalDate: T.last || base.latestFinalDate,
      league: { delta: null, gamesWithAnyEdge: T.anyEdge, gamesWithThreePlusEdge: T.threePlus, countedGames: T.scheduled, measuredGames: T.measured, projectedGames: T.scheduled - T.played } });
  }

  const THREE = 3;
  // Big gaps coming up: the next games where the home team is much more rested.
  function upcomingBig(S) {
    const out = [];
    for (let d = addDays(S.today, 1), i = 0; i < 28 && inSeason(d) && out.length < 3; d = addDays(d, 1), i++) {
      for (const g of night(S, d).games) {
        const ra = g.restAdvantage;
        if (ra && g.homeFatigue && g.awayFatigue && FC.isCalledSide(ra, g.neutralCity) && (FC.gapSize(ra) || {}).key === "large" && out.length < THREE) out.push({ gameId: g.id, date: d, away: g.awayTeam.abbreviation, home: g.homeTeam.abbreviation, gap: Math.abs(ra.differential) });
      }
    }
    return out;
  }
  // A team's last five finals before a date (newest first), read off its season on Team.
  function recentFor(S, abbr, before) {
    const cut = before && before < S.today ? before : S.today;
    return S.teamSeason(abbr).filter((g) => g.status === "final" && g.date < cut).slice(-5).reverse().map((g) => ({
      gameId: g.id, date: g.date, opponentAbbreviation: g.opponent.abbreviation, isHome: g.isHome, teamScore: g.teamScore, opponentScore: g.opponentScore, won: g.teamScore > g.opponentScore }));
  }

  const baseState = FC.state;
  FC.state = function () {
    const st = baseState();
    const seasons = {};
    st.teamSeason = (abbr) => seasons[abbr] || (seasons[abbr] = seasonFor(st, abbr));
    st.slate = night(st, st.today).games;
    st.lastNight = night(st, addDays(st.today, -1)).games;
    if (st.empty) {
      const nx = nextWithGames(st, st.today, 1);
      st.empty = Object.assign({}, st.empty, nx ? { nextDate: nx, nextCount: night(st, nx).games.length } : {});
    }
    st.upcomingLarge = upcomingBig(st);
    st.recent = (abbr, before) => recentFor(st, abbr, before);
    st.seasonSoFar = soFar(st, st.seasonSoFar);
    // The schedule ranking, counted off the same nights so League, Team and Tonight agree.
    const baseEdge = st.scheduleEdge;
    let edge = null;
    Object.defineProperty(st, "scheduleEdge", { enumerable: true, get: () => edge || (edge = edgeFor(st, baseEdge)) });
    return st;
  };

  window.B2DATA = Object.assign(window.B2DATA || {}, {
    nights: { source: "illustrative", first: FIRST, last: LAST, idBase: ID0, addDays, inSeason, offReason, night, byId, mark, nextWithGames, fromTeamSeason, totals, wilson },
  });
})();
