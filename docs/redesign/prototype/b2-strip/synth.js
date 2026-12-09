/* Strip synthesis: builds a 10-day strip from one FatigueInfo so the picture never contradicts
   the figures. Days are numbered back from tonight: 0 = tonight, 1 = last night, up to 9.
   Only days 1 to 7 can hold a game; days 8 and 9 sit outside the 7-day count and stay empty. */
(function (root) {
  "use strict";

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  const has = (mask, d) => (mask >> (d - 1)) & 1;
  const countTo = (mask, d) => { let n = 0; for (let i = 1; i <= d; i++) n += has(mask, i); return n; };

  // Derive the flags a set of game days implies. Tonight counts as one game in each window.
  function derive(mask) {
    let last = null;
    for (let d = 1; d <= 7; d++) if (has(mask, d)) { last = d; break; }
    return {
      games: countTo(mask, 7),
      daysRest: last === null ? null : last - 1,
      isBackToBack: !!has(mask, 1),
      is3In4: countTo(mask, 3) >= 2,
      is4In6: countTo(mask, 5) >= 3,
    };
  }

  function synth(f, seed) {
    if (!f) return null;
    if (f.daysRest == null) return { days: [], opener: true, exact: true };
    const want = {
      rest: f.daysRest > 6 ? null : f.daysRest,
      games: f.gamesInLast7Days, b2b: !!f.isBackToBack, t34: !!f.is3In4, f46: !!f.is4In6,
    };
    const tiers = [
      (v) => v.daysRest === want.rest && v.isBackToBack === want.b2b && v.is3In4 === want.t34 && v.is4In6 === want.f46 && v.games === want.games,
      (v) => v.daysRest === want.rest && v.isBackToBack === want.b2b && v.is3In4 === want.t34 && v.is4In6 === want.f46,
      (v) => v.daysRest === want.rest,
    ];
    const h = hash(String(seed));
    for (let t = 0; t < tiers.length; t++) {
      let best = null, bestScore = Infinity;
      for (let mask = 0; mask < 128; mask++) {
        if (!tiers[t](derive(mask))) continue;
        let pairs = 0;
        for (let d = 2; d <= 6; d++) if (has(mask, d) && has(mask, d + 1)) pairs++;
        const score = pairs * 1000 + Math.abs(derive(mask).games - want.games) * 100 + ((mask * 37 + h) % 97);
        if (score < bestScore) { bestScore = score; best = mask; }
      }
      if (best !== null) {
        const days = [];
        for (let d = 1; d <= 7; d++) if (has(best, d)) days.push(d);
        return { days, opener: false, exact: t === 0 };
      }
    }
    return { days: [], opener: false, exact: false };
  }

  const api = { synth, derive };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FCStrip = api;
})(typeof window !== "undefined" ? window : globalThis);
