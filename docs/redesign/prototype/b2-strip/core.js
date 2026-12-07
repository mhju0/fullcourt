/* FullCourt b2-strip core: shared helpers, the strip, the shell. Pages register in B2.pages (pages/*.js); boot.js runs one. */
(function () {
  "use strict";

  const S = FC.state();
  const Q = new URLSearchParams(location.search);
  const PAGE = document.body.dataset.page;
  const E = S.evidence;
  const DASH = "—"; // the contract's mark for a missing value; used for nothing else

  // ── Small helpers ───────────────────────────────────────────────────────────────
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => Number(n).toLocaleString("en-US");
  const of100 = (pct) => Math.round(pct);
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const join = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
  const ordinal = (n) => { const a = n % 10, b = n % 100; return n + (a === 1 && b !== 11 ? "st" : a === 2 && b !== 12 ? "nd" : a === 3 && b !== 13 ? "rd" : "th"); };
  const missing = () => `<span class="dash"><span aria-hidden="true">${DASH}</span><span class="vh">Not measured</span></span>`;
  const dashOnly = `<span class="dash" aria-hidden="true">${DASH}</span>`;
  const tri = (dir, hollow) => `<svg class="tri${hollow ? " hollow" : ""}" viewBox="0 0 10 10" aria-hidden="true" focusable="false"><path d="${dir === "up" ? "M5 1.5 9 8.5H1z" : "M1 1.5H9L5 8.5z"}"/></svg>`;
  function fmtDate(iso, opts) {
    return new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", Object.assign({ timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }, opts));
  }
  function href(page, extra, hash) {
    const q = new URLSearchParams();
    for (const k of ["theme", "state", "visit"]) { const v = Q.get(k); if (v) q.set(k, v); }
    for (const [k, v] of Object.entries(extra || {})) { if (v == null) q.delete(k); else q.set(k, v); }
    const s = q.toString();
    return page + (s ? "?" + s : "") + (hash || "");
  }
  // Two teams share Los Angeles, so those two carry their nickname.
  const city = (t) => (t.abbreviation === "LAC" || t.abbreviation === "LAL" ? `LA ${t.name}` : t.city);
  const full = (t) => `${t.city} ${t.name}`;
  const teamLink = (t, text) => `<a href="${href("team.html", { team: t.abbreviation })}">${esc(text || full(t))}</a>`;

  // ── The answer for one game ─────────────────────────────────────────────────────
  function restPhrase(f, past) {
    if (f.daysRest == null) return past ? "was playing its first game of the season" : "is playing its first game of the season";
    if (f.daysRest === 0) return past ? "had played the night before" : "played last night";
    if (f.daysRest === 1) return "had a day off";
    return `${past ? "had" : "has had"} ${f.daysRest} days off`;
  }
  function clauses(f, past) {
    const c = [];
    if (f.isBackToBack) c.push(past ? "had played the night before" : "played last night");
    if (f.is4In6) c.push(past ? "was on a 4th game in 6 nights" : "is on a 4th game in 6 nights");
    else if (f.is3In4) c.push(past ? "was on a 3rd game in 4 nights" : "is on a 3rd game in 4 nights");
    if (f.travelDistanceMiles >= 500) c.push(`${past ? "had flown" : "flew"} ${num(f.travelDistanceMiles)} miles ${past ? "that week" : "this week"}`);
    if (f.altitudePenalty) c.push(past ? "was playing at altitude" : "is playing at altitude");
    if (f.roadTripConsecutiveAway >= 4) c.push(`${past ? "was" : "is"} on a ${ordinal(f.roadTripConsecutiveAway)} straight road game`);
    if (f.isOvertimePenalty) c.push(past ? "was coming off overtime" : "is coming off overtime");
    if (f.hasTimeZoneDisplacement) c.push(`${past ? "was" : "is"} still adjusting after crossing 2 or more time zones`);
    return c.slice(0, 3);
  }
  function answer(g) {
    const past = g.status === "final";
    const ra = g.restAdvantage;
    if (!ra) {
      if (g.cupSchedulePending.home || g.cupSchedulePending.away) {
        return { kind: "cup", head: "Rest gap coming once the Cup schedule is set.", body: "The matchup is set. The rest answer follows when the NBA Cup schedule is final.", tone: {} };
      }
      return { kind: "missing", head: "Not measured for this game.", body: "There is no rest reading for this pair yet. That is different from an even game.", tone: {} };
    }
    const size = FC.gapSize(ra);
    if (ra.advantageTeam === "neutral") {
      const openers = g.homeFatigue.daysRest == null && g.awayFatigue.daysRest == null;
      return { kind: "even", size, head: "About even.", body: openers ? "It is the first game of the season for both teams." : `Both teams ${past ? "had" : "have had"} similar weeks.`, tone: {} };
    }
    const homeRested = ra.advantageTeam === "home";
    const rested = homeRested ? g.homeTeam : g.awayTeam, tired = homeRested ? g.awayTeam : g.homeTeam;
    const fr = homeRested ? g.homeFatigue : g.awayFatigue, ft = homeRested ? g.awayFatigue : g.homeFatigue;
    let why = clauses(ft, past);
    if (!why.length && ft.travelDistanceMiles > 0) why = [`${past ? "had flown" : "flew"} ${num(ft.travelDistanceMiles)} miles ${past ? "that week" : "this week"}`];
    const bothOpen = fr.daysRest == null && ft.daysRest == null;
    const body = bothOpen
      ? `It is the first game of the season for both teams.${why.length ? ` ${city(tired)} ${join(why)}.` : ""}`
      : `${why.length ? `${city(tired)} ${join(why)}. ` : ""}${city(rested)} ${restPhrase(fr, past)}.`;
    // The mark, as the board's restEdgeSize() (src/components/matchup-parts.tsx): the called side (isCalledSide, home and
    // not neutral) with a medium or large gap, 3 or more. A small home gap is not marked, matching the "clear gap" headline.
    const call = homeRested && !g.neutralCity && size.key !== "small";
    return {
      kind: homeRested ? "home" : "away", size, rested, tired, call,
      head: `${city(rested)} ${past ? "was" : "is"} ${lower(size.words)}.`, body,
      tone: { [rested.abbreviation]: "rest", [tired.abbreviation]: "tired" },
    };
  }

  // What history says. Only the called case (rested team at home, not neutral) gets a rate, read against home court.
  function history(sizeKey, kind, neutralCity) {
    const base = of100(E.baseline.homeWinPct);
    if (kind !== "home" && kind !== "away") return null;
    if (neutralCity) return { text: "No home court, so history doesn't apply here.", link: false };
    if (FC.isCalledSide({ advantageTeam: kind }, neutralCity)) {
      const r = E.restedAtHome.ranges.find((x) => x.key === sizeKey);
      if (sizeKey === "small") return { text: `Home teams a bit more rested won ${of100(r.winPct)} of 100. Any home team wins ${base}. About the same as home court.`, link: true, small: true, pct: r.winPct, base: E.baseline.homeWinPct, n: r.games };
      return { text: `Home teams this rested won ${of100(r.winPct)} of 100. Any home team wins ${base}.`, link: true, pct: r.winPct, base: E.baseline.homeWinPct, n: r.games };
    }
    return { text: `Rested visitors won ${of100(E.restedOnRoad.winPct)} of 100. Visitors overall win ${of100(E.restedOnRoad.roadBaselinePct)}.`, link: true, visitor: true };
  }
  const historyLine = (h) => !h ? "" : h.link
    ? `<a class="history${h.visitor || h.small ? " visitor" : ""}" href="${href("evidence.html")}">${h.text}</a>`
    : `<p class="history">${h.text}</p>`;

  function whenText(g) {
    const ph = FC.phase(g, S.now);
    if (ph === "final") return `Final: ${city(g.awayTeam)} ${g.awayScore}, ${city(g.homeTeam)} ${g.homeScore}${g.overtimePeriods ? " (overtime)" : ""}`;
    if (ph === "live") return `<span class="live">Live now</span> <span class="tagq">(estimated from tip time, no live score)</span>`;
    if (ph === "pending") return "Waiting for the final score";
    if (ph === "postponed" || ph === "cancelled") return ph === "postponed" ? "Postponed" : "Cancelled";
    return g.tipOffEt ? g.tipOffEt : fmtDate(g.date);
  }
  const matchup = (g) => `${city(g.awayTeam)} ${g.neutralCity ? "vs" : "at"} ${city(g.homeTeam)}`;

  // ── The 10-day strip ────────────────────────────────────────────────────────────
  const X = (d) => 228 - d * 24; // day 0 (tonight) sits at the right edge
  const BASE = 32;
  function stripSvg(f, awayTonight, seed) {
    // The schedule's own game days when it has them (every generated night does), else a synthesis from the figures.
    const s = f && Array.isArray(f.pastDays) ? { days: f.pastDays, opener: f.daysRest == null, exact: true } : FCStrip.synth(f, seed);
    let o = `<svg viewBox="0 0 240 48" aria-hidden="true" focusable="false">`;
    o += `<rect class="s-now" x="216" y="2" width="24" height="44" rx="4"/>`;
    if (!s) {
      o += `<line class="s-none" x1="6" y1="${BASE}" x2="234" y2="${BASE}"/></svg>`;
      return o;
    }
    o += `<line class="s-past" x1="6" y1="${BASE}" x2="${X(7) - 8}" y2="${BASE}"/><line class="s-base" x1="${X(7) - 8}" y1="${BASE}" x2="234" y2="${BASE}"/>`;
    for (let d = 0; d <= 9; d++) o += `<line class="s-tick" x1="${X(d)}" y1="${BASE + 4}" x2="${X(d)}" y2="${BASE + 7}"/>`;
    const days = s.days;
    if (f.travelDistanceMiles >= 500 && !s.opener) {
      const from = X(days.length ? days[days.length - 1] : 7), to = X(0);
      const apex = f.travelDistanceMiles >= 2000 ? 3 : f.travelDistanceMiles >= 1000 ? 7 : 11;
      o += `<path class="s-arc" d="M${from} ${BASE - 8} Q${(from + to) / 2} ${2 * apex - (BASE - 8)} ${to - 4} ${BASE - 9}"/>`;
    }
    const all = [0].concat(days);
    for (let i = 0; i < all.length - 1; i++) if (all[i + 1] - all[i] === 1) o += `<line class="s-pair" x1="${X(all[i + 1])}" y1="${BASE}" x2="${X(all[i])}" y2="${BASE}"/>`;
    const road = Math.min(f.roadTripConsecutiveAway || 0, all.length);
    if (road > 0) {
      const span = awayTonight ? all.slice(0, road) : all.slice(1, road + 1);
      if (span.length) {
        const a = X(span[span.length - 1]) - 7, b = X(span[0]) + 7;
        o += `<path class="s-road" d="M${a} ${BASE + 9} v4 H${b} v-4"/>`;
      }
    }
    for (const d of days) o += `<circle class="s-dot" cx="${X(d)}" cy="${BASE}" r="5"/>`;
    if (f.isOvertimePenalty && days.length) o += `<path class="s-ot" d="M${X(days[0]) - 4} ${BASE - 13} h8 M${X(days[0])} ${BASE - 17} v8"/>`;
    o += `<circle class="s-ring" cx="${X(0)}" cy="${BASE}" r="6.5"/><circle class="s-core" cx="${X(0)}" cy="${BASE}" r="2.75"/>`;
    if (f.altitudePenalty) o += `<path class="s-alt" d="M${X(0) - 5} 15 l5 -9 l5 9 z"/>`;
    if (f.hasTimeZoneDisplacement) o += `<path class="s-tz" d="M${X(0) - 21} 8 l4 4 l-4 4 M${X(0) - 15} 8 l4 4 l-4 4"/>`;
    return o + "</svg>";
  }
  function stripFacts(f, past) {
    const a = [];
    a.push(f.daysRest == null ? "First game of the season" : f.daysRest === 0 ? (past ? "Played the night before" : "Played last night") : f.daysRest === 1 ? "1 day off" : `${f.daysRest} days off`);
    if (f.daysRest != null) a.push(`${f.gamesInLast7Days} ${f.gamesInLast7Days === 1 ? "game" : "games"} in 7 days`);
    if (f.is4In6) a.push("4th game in 6 nights"); else if (f.is3In4) a.push("3rd game in 4 nights");
    if (f.travelDistanceMiles > 0) a.push(`${num(f.travelDistanceMiles)} mi flown`);
    if (f.altitudePenalty) a.push("altitude");
    if (f.hasTimeZoneDisplacement) a.push("time zones");
    if (f.isOvertimePenalty) a.push("after overtime");
    if (f.roadTripConsecutiveAway >= 2) a.push(`${f.roadTripConsecutiveAway} road games in a row`);
    return a;
  }
  const SIZE_STEP = { small: 1, medium: 2, large: 3 };
  const SIZE_WORD = { small: "A bit", medium: "Clearly", large: "Much" };
  // One team's row. On a card the team code is the link (the card itself opens the game); on Game the whole row is.
  function strip(g, side, ans, asLink) {
    const t = side === "home" ? g.homeTeam : g.awayTeam;
    const f = side === "home" ? g.homeFatigue : g.awayFatigue;
    const role = ans.tone[t.abbreviation] || "";
    const called = !!ans.call;
    const tone = called ? role : "";
    const past = g.status === "final";
    const step = ans.size ? SIZE_STEP[ans.size.key] || 0 : 0;
    const toneWord = role ? `${SIZE_WORD[ans.size.key]} more ${role === "rest" ? "rested" : "tired"}` : ans.kind === "even" ? "About even" : ans.kind === "cup" ? "Waiting on the Cup schedule" : ans.kind === "missing" ? "Not measured" : "";
    const pips = role ? `<span class="pips" aria-hidden="true">${[1, 2, 3].map((n) => `<i class="${n <= step ? "on" : ""}"></i>`).join("")}</span>` : "";
    const rest = f ? (f.daysRest == null ? "first game" : f.daysRest === 0 ? (past ? "played the night before" : "played last night") : f.daysRest === 1 ? "1 day off" : `${f.daysRest} days off`) : "";
    const mi = f && f.travelDistanceMiles >= 500 ? `${num(f.travelDistanceMiles)} mi` : "";
    const line = `<span class="sline"><span class="tone">${role ? tri(role === "rest" ? "up" : "down", !called) : ""}${ans.kind === "missing" ? dashOnly + " " : ""}${toneWord}${pips}</span><span class="mi">${[rest, mi].filter(Boolean).join(" \u00b7 ")}</span></span>`;
    const svg = stripSvg(f, side === "away" || !!g.neutralCity, g.id + t.abbreviation);
    const to = href("team.html", { team: t.abbreviation, from: "strip" });
    if (!asLink) {
      return `<div class="srow" data-tone="${tone}"><a class="tlink" data-zoom href="${to}" aria-label="${esc(`${full(t)}: season calendar`)}">${t.abbreviation}</a>
        <span class="sbody">${line}${svg}</span></div>`;
    }
    const facts = f ? stripFacts(f, past) : null;
    const label = `${full(t)}, the last 10 days up to this game. ${toneWord ? toneWord + ". " : ""}${facts ? facts.join(", ") + ". " : ""}Open ${city(t)}'s season.`;
    return `<a class="srow" data-zoom data-tone="${tone}" href="${to}" aria-label="${esc(label)}"><span class="abbr">${t.abbreviation}</span>
      <span class="sbody">${line}${svg}</span>${facts ? `<span class="cap">${facts.join(" \u00b7 ")}</span>` : ""}</a>`;
  }
  // The right edge names the actual day: "Tonight" only for tonight's games.
  const dayName = (g) => (g.date === S.today ? "Tonight" : fmtDate(g.date));
  const axis = (g) => `<div class="axis" aria-hidden="true"><span>Last 10 days</span><span>${esc(dayName(g))}</span></div>`;
  // The strip's marks in one line, for the first strip a page shows. The full key is in "How this works".
  const legendInline = () => `<details class="keyd"><summary>How to read a strip</summary><ul class="keyline" aria-label="How to read a strip">
    <li>${KEY.game}<span>Game</span></li><li>${KEY.b2b}<span>Back-to-back</span></li><li>${KEY.arc}<span>Flew 500+ miles</span></li>
    <li>${KEY.road}<span>Road trip</span></li><li>${KEY.tz}<span>Time zones</span></li><li>${KEY.alt}<span>Altitude</span></li><li>${KEY.now}<span>This game</span></li></ul></details>`;
  function strips(g, ans, asLink) {
    return `<div class="strips">${axis(g)}${strip(g, "away", ans, asLink)}${strip(g, "home", ans, asLink)}</div>`;
  }
  const headline = (g, ans) => ans.rested && ans.call
    ? ans.head.replace(city(ans.rested), `<span class="called">${city(ans.rested)}</span>`) : ans.head;

  // Round 2 order: called games (largest gap first), rested visitors, about even, not measured, Cup pending.
  function rank(g) {
    const a = answer(g), d = g.restAdvantage ? Math.abs(g.restAdvantage.differential) : 0;
    const group = a.call ? 0 : a.kind === "home" || a.kind === "away" ? 1 : a.kind === "even" ? 2 : a.kind === "missing" ? 3 : 4;
    return group * 100 - d;
  }
  function card(g) {
    const ans = answer(g);
    const h = ans.size ? history(ans.size.key, ans.kind, g.neutralCity) : null;
    const short = ans.rested ? (() => { const ft = ans.rested === g.homeTeam ? g.awayFatigue : g.homeFatigue; const c = clauses(ft, g.status === "final").slice(0, 2); return c.length ? `${city(ans.tired)} ${join(c)}.` : ans.body; })() : ans.body;
    return `<article class="card">
      <div class="card-head"><h2><a href="${href("game.html", { id: g.id })}">${matchup(g)}</a></h2>
        <span class="when">${whenText(g)}${g.neutralCity ? ` \u00b7 ${g.neutralCity}` : ""}</span></div>
      <p class="answer"><strong>${headline(g, ans)}</strong> ${short}</p>
      ${strips(g, ans, false)}
      ${historyLine(h)}
      ${g.projectedFatigue ? `<p class="tagq">Projected from the schedule</p>` : ""}
    </article>`;
  }
  function gameRow(g) {
    const ans = answer(g);
    const called = !!ans.call;
    const side = ans.rested ? `${tri("up", !called)}${city(ans.rested)} ${lower(ans.size.words)}${ans.kind === "away" ? ", visiting" : g.neutralCity ? `, in ${g.neutralCity}` : ""}`
      : ans.kind === "even" ? "About even" : ans.kind === "missing" ? `${dashOnly} Not measured` : "Rest gap coming once the Cup schedule is set";
    return `<li><a class="row" href="${href("game.html", { id: g.id })}"><span class="main">${matchup(g)}<small>${whenText(g)}</small></span><span class="side${called ? " called" : ""}">${side}</span></a></li>`;
  }

  // ── Shell ───────────────────────────────────────────────────────────────────────
  const KEY = {
    game: `<svg viewBox="0 0 28 14"><line class="s-base" x1="0" y1="7" x2="28" y2="7"/><circle class="s-dot" cx="14" cy="7" r="4.5"/></svg>`,
    b2b: `<svg viewBox="0 0 28 14"><line class="s-pair" x1="8" y1="7" x2="20" y2="7"/><circle class="s-dot" cx="8" cy="7" r="4.5"/><circle class="s-dot" cx="20" cy="7" r="4.5"/></svg>`,
    now: `<svg viewBox="0 0 28 14"><line class="s-base" x1="0" y1="7" x2="28" y2="7"/><circle class="s-ring" cx="14" cy="7" r="5.5"/><circle class="s-core" cx="14" cy="7" r="2.25"/></svg>`,
    arc: `<svg viewBox="0 0 28 14"><path class="s-arc" d="M3 12 Q14 -6 25 12"/></svg>`,
    alt: `<svg viewBox="0 0 28 14"><path class="s-alt" d="M8 13 l6 -11 l6 11 z"/></svg>`,
    tz: `<svg viewBox="0 0 28 14"><path class="s-tz" d="M9 3 l4 4 l-4 4 M15 3 l4 4 l-4 4"/></svg>`,
    road: `<svg viewBox="0 0 28 14"><path class="s-road" d="M4 4 v5 H24 v-5"/></svg>`,
    gap: `<svg viewBox="0 0 28 14"><line class="s-base" x1="0" y1="7" x2="28" y2="7"/><circle class="s-dot" cx="5" cy="7" r="4"/><circle class="s-dot" cx="23" cy="7" r="4"/></svg>`,
    ot: `<svg viewBox="0 0 28 14"><path class="s-ot" d="M9 7 h10 M14 2 v10"/></svg>`,
  };
  function howDialog() {
    return `<dialog id="how" aria-labelledby="how-h">
      <h2 id="how-h">How this works</h2>
      <p>Each strip is one team's last 10 days up to the game, which sits at the right edge. The fuller the strip, the heavier the week.</p>
      <ul class="legend">
        <li>${KEY.game}<span>A game day.</span></li>
        <li>${KEY.b2b}<span>Games on back-to-back nights.</span></li>
        <li>${KEY.now}<span>This game, at the right edge: tonight, or the night you are looking at.</span></li>
        <li>${KEY.arc}<span>500 miles or more flown in the last 7 days, with the total.</span></li>
        <li>${KEY.road}<span>A run of road games.</span></li>
        <li>${KEY.alt}<span>Playing at altitude tonight.</span></li>
        <li>${KEY.tz}<span>Still adjusting after crossing 2 or more time zones.</span></li>
        <li>${KEY.ot}<span>The last game went to overtime.</span></li>
      </ul>
      <p>We add those up for each team and compare. The team with the lighter week is the more rested one. An upward mark means more rested and a downward mark means more tired. The three small bars show how big the gap is. Teal and orange are used only when the rested team is at home and the gap is bigger than "a bit". Everything else, including every rested visitor, is drawn in plain ink.</p>
      <p>It is not a prediction. Over ${E.sample.seasons} seasons, rest has shown up most reliably when the rested team was at home and the gap was big. Rested visitors also won a little more often than other visitors, a gain similar in size. They still lost most of their games, so they are never called.</p>
      <p class="note">The strips here are sample data, drawn from each game's rest figures.</p>
      <div class="close-row"><button class="btn" type="button" data-close>Close</button></div>
    </dialog>`;
  }
  // Each screen links to the Behind the data article that explains it.
  const TOPIC = { tonight: ["rest-advantage", "How the rest reading is made"], game: ["rest-advantage", "How the rest reading is made"], team: ["schedule-edge", "How a schedule edge is counted"], league: ["schedule-edge", "How a schedule edge is counted"], evidence: ["rest-advantage", "How rest is compared with home court"], shooting: ["player-shooting", "How shooting by rest is measured"], "shot-value": ["shot-value", "How shot value is measured"], playoffs: ["playoffs", "How playoff rest is measured"], absences: ["availability", "How absences are measured"], officiating: ["officiating", "How the officiating counts are made"], "data-status": ["data-and-limits", "Where the data comes from and its limits"] };
  const topicLink = () => TOPIC[PAGE] ? `<p class="topic-link"><a class="textlink" href="${href("method.html", { topic: TOPIC[PAGE][0] })}">${TOPIC[PAGE][1]}</a></p>` : "";
  function shell(inner) {
    const tabs = [["index.html", "Tonight", ["tonight", "game"]], ["team.html", "Teams", ["team"]], ["league.html", "League", ["league"]], ["evidence.html", `<span class="l-long">Does rest matter?</span><span class="l-short">History</span>`, ["evidence"]], ["studies.html", "Studies", ["studies", "shooting", "shot-value", "playoffs", "absences", "officiating"]]];
    const theme = Q.get("theme") === "dark" ? "dark" : "light";
    const states = [["rich", "Full night"], ["thin", "Cup pending"], ["empty", "No games"], ["first", "Opening night"]];
    const self = location.pathname.split("/").pop() || "index.html";
    const keep = {}; for (const [k, v] of Q) if (!["theme", "state", "visit"].includes(k) && v) keep[k] = v; // a view's own settings survive a theme or state switch
    const items = tabs.map(([p, l, pages]) => `<li><a href="${href(p)}"${pages.includes(PAGE) ? ' aria-current="page"' : ""}>${l}</a></li>`).join("");
    const cur = tabs.find((t) => t[2].includes(PAGE));
    document.body.innerHTML = `<a class="skip" href="#main">Skip to content</a>
      <header class="top"><div class="wrap top-in">
        <span class="brand">FullCourt</span><span class="sample">${esc(S.label)}</span>
        <nav class="tabs" aria-label="Main"><ul class="seg">${items}</ul></nav>
        <button class="find-btn" type="button" data-find aria-haspopup="dialog" aria-label="Find a team, player or page" aria-keyshortcuts="Meta+K Control+K /"><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3.5 3.5"/></svg><span class="find-l">Find</span>${matchMedia("(hover: hover) and (pointer: fine)").matches ? `<kbd>${/Mac|iP/.test(navigator.platform) ? "⌘" : "Ctrl "}K</kbd>` : ""}</button>
        <details class="menu"><summary aria-label="Menu, now on ${cur ? cur[1].replace(/<span class="l-short">.*?<\/span>/, "").replace(/<[^>]+>/g, "") : "FullCourt"}">Menu</summary><nav aria-label="Main menu"><ul>${items}</ul></nav></details>
      </div></header>
      <main id="main" tabindex="-1"><div class="wrap">${inner}${topicLink()}</div></main>
      <footer><div class="wrap">
        <p>${esc(S.label)}. A design prototype, not live figures. Illustrative numbers are marked where they appear.</p>
        <nav class="frow" aria-label="More pages"><a href="${href("methods.html")}">How it's measured</a><a href="${href("data-status.html")}">Data status</a><a href="${href("about.html")}">About and privacy</a><a href="${href("sitemap.html")}">Site map</a></nav>
        <div class="frow">
          <a href="${href(self, Object.assign({}, keep, { theme: theme === "dark" ? null : "dark" }))}">${theme === "dark" ? "Light theme" : "Dark theme"}</a></div>
        <nav class="frow" aria-label="Prototype states"><span>Prototype states:</span>${states.map(([k, l]) => `<a href="${href(self, Object.assign({}, keep, { state: k === "rich" ? null : k }))}"${S.key === k ? ' aria-current="true"' : ""}>${l}</a>`).join("")}
          <a href="${href(self, Object.assign({}, keep, { visit: S.firstVisit ? null : "first" }))}"${S.firstVisit ? ' aria-current="true"' : ""}>First visit</a></nav>
      </div></footer>${howDialog()}${findDialog()}`;
    initFind();
    const dlg = document.getElementById("how");
    document.addEventListener("click", (e) => {
      const open = e.target.closest("[data-how]");
      if (open) { dlg.showModal(); dlg.scrollTop = 0; const h = dlg.querySelector("h2"); h.tabIndex = -1; h.focus({ preventScroll: true }); dlg.scrollTop = 0; return; }
      if (e.target.closest("[data-close]") || e.target === dlg) { dlg.close(); return; }
      const z = e.target.closest("[data-zoom]");
      if (z) {
        document.querySelectorAll(".srow svg, .terrain svg").forEach((n) => { n.style.viewTransitionName = ""; });
        const svg = (z.closest(".srow") || z).querySelector("svg");
        if (svg) svg.style.viewTransitionName = "season-strip";
      }
    });
  }
  // ── Find: teams, players and pages, from the header button, ⌘K/Ctrl+K or "/" ─────
  const PAGES = [
    ["index.html", "Tonight", "games night slate schedule today"], ["game.html", "Game", "matchup explanation why"],
    ["team.html", "Teams", "team season calendar"], ["league.html", "League", "schedule edge friendliest toughest season so far travel miles"],
    ["evidence.html", "Does rest matter?", "history evidence home court analysis model"], ["studies.html", "Studies", "research"],
    ["shooting.html", "Shooting by rest", "efg players shooting"], ["shot-value.html", "Shot value", "shot quality court map model"],
    ["playoffs.html", "Playoffs", "playoff series rest"], ["absences.html", "Absences", "injuries best player out availability"],
    ["officiating.html", "Officiating", "referees l2m last two minute calls"], ["methods.html", "How it's measured", "methods referee archive win total market"],
    ["data-status.html", "Data status", "freshness coverage updated"], ["about.html", "About and privacy", "privacy who built how it was built"],
    ["sitemap.html", "Site map", "all pages"],
  ];
  function findDialog() {
    return `<dialog id="find" class="find" aria-labelledby="find-h">
      <div class="find-in" role="search">
        <h2 id="find-h">Find a team, player or page</h2>
        <div class="find-field"><label class="vh" for="find-q">Team, player or page</label>
          <input id="find-q" type="text" role="combobox" aria-expanded="false" aria-controls="find-list" aria-autocomplete="list" aria-describedby="find-status" autocomplete="off" spellcheck="false" placeholder="Team, player or page">
          <button class="btn quiet" type="button" data-find-close>Close</button></div>
        <ul id="find-list" role="listbox" aria-label="Results"></ul>
        <p id="find-status" class="find-status" aria-live="polite"></p>
        <p class="find-keys" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> to move, <kbd>Enter</kbd> to open, <kbd>Esc</kbd> to close</p>
      </div></dialog>`;
  }
  const fold = (x) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  function initFind() {
    const dlg = document.getElementById("find"), qi = document.getElementById("find-q"), list = document.getElementById("find-list"), status = document.getElementById("find-status");
    let players = window.B2SEARCH ? window.B2SEARCH.players : null, loading = false, opts = [], act = -1;
    const pageItems = PAGES.map(([p, name, kw]) => ({ kind: "Page", name, sub: "", url: href(p), key: fold(name + " " + kw) }));
    const teamItems = S.teams.map((t) => ({ kind: "Team", name: full(t), sub: t.abbreviation, url: href("team.html", { team: t.abbreviation }), key: fold(`${full(t)} ${t.abbreviation} ${city(t)}`) }));
    function loadPlayers() {
      if (players || loading) return; loading = true;
      const sc = document.createElement("script"); sc.src = "data/search-players.js";
      sc.onload = () => { players = (window.B2SEARCH || {}).players || []; loading = false; if (dlg.open) run(); };
      sc.onerror = () => { players = []; loading = false; if (dlg.open) run(); };
      document.head.appendChild(sc);
    }
    const yrs = (a, b) => (a === b ? `${a}-${String(a + 1).slice(2)}` : `${a}-${String(a + 1).slice(2)} to ${b}-${String(b + 1).slice(2)}`);
    // Names first: a name that starts with the query, then a word of the name that does, then a keyword or the middle of a word.
    function score(it, q) {
      const nm = fold(it.name);
      if (nm.startsWith(q)) return 5;
      if (nm.includes(" " + q)) return 4;
      if (it.key.includes(" " + q)) return 3;
      if (nm.includes(q)) return 2;
      return it.key.includes(q) ? 1 : 0;
    }
    const KIND_RANK = { Team: 0, Page: 1, Player: 2 };
    function run() {
      const q = fold(qi.value.trim());
      let res, total = 0;
      if (!q) res = ["Tonight", "Teams", "League", "Does rest matter?", "Studies", "Shooting by rest"].map((n) => pageItems.find((x) => x.name === n));
      else {
        const hit = (arr) => arr.map((it) => ({ it, s: score(it, q) })).filter((x) => x.s).sort((a, b) => b.s - a.s).map((x) => Object.assign(x.it, { s: x.s }));
        const pl = (players || []).map(([name, team, a, b, pkey]) => ({ kind: "Player", name, sub: `${team}, ${yrs(a, b)}`, url: href("shooting.html", { player: pkey || name }), key: fold(name) }));
        const ht = hit(teamItems), hp = hit(pageItems), hpl = hit(pl);
        total = ht.length + hp.length + hpl.length;
        res = ht.slice(0, 4).concat(hp.slice(0, 4), hpl.slice(0, 8)).sort((a, b) => b.s - a.s || KIND_RANK[a.kind] - KIND_RANK[b.kind]);
      }
      opts = res; act = res.length ? 0 : -1;
      list.innerHTML = res.map((r, i) => `<li id="find-o${i}" role="option" aria-selected="${i === act}"><a href="${r.url}" tabindex="-1"><span class="find-k">${r.kind}</span><span class="find-n">${esc(r.name)}</span>${r.sub ? `<span class="find-s">${esc(r.sub)}</span>` : ""}</a></li>`).join("");
      qi.setAttribute("aria-expanded", res.length ? "true" : "false");
      if (act >= 0) qi.setAttribute("aria-activedescendant", "find-o0"); else qi.removeAttribute("aria-activedescendant");
      status.textContent = !q ? "Try a team, a player or a page name." : res.length ? `${total > res.length ? `Showing ${res.length} of ${total}. Keep typing to narrow it down.` : `${res.length} ${res.length === 1 ? "match" : "matches"}.`}${!players ? " Player names are still loading." : ""}` : players ? `Nothing matches "${qi.value.trim()}". Try a team city, a nickname or a player's last name.` : "Loading player names…";
    }
    function move(d) {
      if (!opts.length) return;
      act = (act + d + opts.length) % opts.length;
      list.querySelectorAll("[role=option]").forEach((o, i) => o.setAttribute("aria-selected", i === act ? "true" : "false"));
      qi.setAttribute("aria-activedescendant", "find-o" + act);
      document.getElementById("find-o" + act).scrollIntoView({ block: "nearest" });
    }
    function open() { if (dlg.open) return; dlg.showModal(); qi.value = ""; run(); loadPlayers(); qi.focus(); }
    qi.addEventListener("input", run);
    qi.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter" && act >= 0) { e.preventDefault(); location.href = opts[act].url; }
    });
    dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-find-close]")) dlg.close(); });
    document.addEventListener("click", (e) => { if (e.target.closest("[data-find]")) open(); });
    document.addEventListener("keydown", (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); open(); }
      else if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); open(); }
    });
  }
  const howBtn = `<button class="btn quiet" type="button" data-how aria-haspopup="dialog">How this works</button>`;
  function explainer() {
    return S.firstVisit
      ? `<p class="explain first"><strong>New here?</strong> "More rested" means a lighter recent schedule: more days off, fewer games, less flying. Each strip shows a team's last 10 days. It is not a prediction of who wins. ${howBtn}</p>`
      : `<p class="explain">"More rested" means a lighter recent schedule: more days off, fewer games, less flying. ${howBtn}</p>`;
  }
  const sampleNote = (extra) => `<p class="note">${esc(S.label)}. ${extra || ""}</p>`;

  // ── Shared across pages ─────────────────────────────────────────────────────────
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  function ofBars(rows, refPct, refLabel) {
    const base = rows.find((r) => r.cls === "base");
    const ref = refPct != null ? refPct : base ? base.pct : null;
    const lab = refPct != null ? refLabel : base ? `${base.label} wins ${of100(base.pct)} of 100` : "";
    return `<div class="bars" role="img" aria-label="${esc(rows.map((r) => `${r.label}: ${of100(r.pct)} of 100`).join(". "))}">
      ${rows.map((r) => `<div class="bar-row"><span class="lab">${r.label}</span><span class="val">${of100(r.pct)} of 100${r.n ? ` <span class="n">${num(r.n)} games</span>` : r.nText ? ` <span class="n">${r.nText}</span>` : ""}</span>
        <div class="track"><div class="fill ${r.cls || ""}" style="width:${r.pct}%"></div></div></div>`).join("")}
      ${ref != null ? `<div class="bref" style="left:${ref}%"></div>` : ""}
    </div>${ref != null ? `<p class="reflegend"><i></i>Dashed line: ${lab}. Bars start at 0.</p>` : ""}`;
  }
  function teamGames(abbr) {
    return S.teamSeason(abbr).map((g) => {
      const d = g.restAdvantage ? (g.isHome ? g.restAdvantage.differential : -g.restAdvantage.differential) : null;
      const size = FC.gapSize(g.restAdvantage);
      const sign = d == null ? null : Math.abs(d) < 0.5 ? 0 : d > 0 ? 1 : -1;
      // The board's mark (restEdgeSize), seen from this team: rested at home, not neutral, gap of 3 or more.
      const callGame = sign !== 0 && sign != null && (sign > 0) === g.isHome && !g.neutralCity && size.key !== "small";
      const role = callGame ? (sign > 0 ? "rest" : "tired") : "";
      return Object.assign({}, g, { rel: d, size, sign, call: callGame, role });
    });
  }
  function gapWords(t, g, past) {
    if (g.sign == null) return g.cupSchedulePending ? "Rest gap coming once the Cup schedule is set" : "Not measured";
    if (g.sign === 0) return "About even";
    return `${city(t)} ${past ? "was" : "is"} ${g.sign > 0 ? lower(g.size.words) : lower(g.size.words).replace("rested", "tired")}`;
  }
  function gameWords(t, g) {
    const where = g.neutralCity ? `against ${city(g.opponent)} in ${g.neutralCity}` : `${g.isHome ? "home to" : "at"} ${city(g.opponent)}`;
    const res = g.status === "final" ? ` ${g.teamScore > g.opponentScore ? "Won" : "Lost"} ${g.teamScore}-${g.opponentScore}.` : g.projectedFatigue && g.sign != null ? " Projected from the schedule." : "";
    return `${fmtDate(g.date)}, ${where}. ${gapWords(t, g, g.status === "final")}.${res}`;
  }
  function overviewSvg(games, ni) {
    const W = Math.max(1, games.length) * 4;
    let o = `<svg viewBox="0 0 ${W} 32" preserveAspectRatio="none" aria-hidden="true" focusable="false"><line class="t-mid" x1="0" y1="16" x2="${W}" y2="16"/>`;
    games.forEach((g, i) => {
      const x = i * 4 + 0.5, h = g.size ? { even: 0, small: 5, medium: 9, large: 14 }[g.size.key] : 0;
      if (g.sign > 0) o += `<rect class="t-up${g.role === "rest" ? "" : " n"}" x="${x}" y="${16 - h}" width="3" height="${h}"/>`;
      else if (g.sign < 0) o += `<rect class="t-down${g.role === "tired" ? "" : " n"}" x="${x}" y="16" width="3" height="${h}"/>`;
      else if (g.sign === 0) o += `<rect class="t-eq" x="${x}" y="15" width="3" height="2"/>`;
      else o += `<rect class="t-pend" x="${x + 0.5}" y="13" width="2" height="6"/>`;
    });
    if (ni >= 0) o += `<line class="t-now" x1="${ni * 4 + 2}" y1="0" x2="${ni * 4 + 2}" y2="32"/>`;
    return o + "</svg>";
  }
  const signed = (n) => (n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "0");

  window.B2 = { pages: {}, legendInline, S, Q, PAGE, E, DASH, esc, num, of100, lower, join, ordinal, missing, dashOnly, tri, fmtDate, href, city, full, teamLink, restPhrase, clauses, answer, history, historyLine, whenText, matchup, X, BASE, stripSvg, stripFacts, SIZE_STEP, SIZE_WORD, strip, axis, strips, headline, rank, card, gameRow, KEY, howDialog, shell, howBtn, explainer, sampleNote, plural, ofBars, signed, teamGames, gapWords, gameWords, overviewSvg };
})();
