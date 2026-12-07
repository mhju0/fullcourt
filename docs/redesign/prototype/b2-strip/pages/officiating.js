/* b2-strip page: officiating (L2M close-game reviews; league-wide only, never per official) */
(function () {
  "use strict";
  const { S, Q, num, of100, href, shell, explainer, fmtDate, dashOnly, esc } = B2;
  const D = window.B2DATA, X = window.B2S;
  const PAGE_N = 50, MIN_ERR = 10;

  // Which season and game the URL asks for. A game id carries its season (0022300001 is 2023-24).
  const SEASONS = D.officiatingSeasons.seasons.map((s) => s.season);
  const oc0 = S.officiatingCurrent;
  const AVAILABLE = SEASONS.filter((k) => oc0 || k !== "2026-27");
  const gp = (Q.get("game") || "").trim(), gameSeason = /^002\d{7}$/.test(gp) ? `20${gp.slice(3, 5)}-${String(Number(gp.slice(3, 5)) + 1).padStart(2, "0").slice(-2)}` : "";
  const qs = (Q.get("season") || "").trim();
  const SEASON = AVAILABLE.includes(gameSeason) ? gameSeason : AVAILABLE.includes(qs) ? qs : oc0 ? oc0.season : "2025-26";
  const SHARD = /^002\d{7}$/.test(gp) ? Math.floor(Number(gp.slice(5)) / 200) : -1;
  // The season's game list loads on demand; the plays for one game load only on that game's page. Written during parsing so they run before boot.js.
  document.write(`<script src="data/l2m/${SEASON}.js"><\/script>`);
  if (gameSeason === SEASON && (window.B2L2MI[SEASON] || []).includes(SHARD)) document.write(`<script src="data/l2m/${SEASON}-p${SHARD}.js"><\/script>`);

  const GRADE = {
    INC: { word: "Missed call", long: "The league found a foul or violation that should have been called and was not.", err: "missed" },
    IC: { word: "Wrong whistle", long: "The league found a call that should not have been made.", err: "wrong" },
    CC: { word: "Correct call", long: "The whistle was right." },
    CNC: { word: "Correct non-call", long: "Play on was right." },
    "": { word: "Not graded", long: "The report gives no grade for this play." },
    Undetectable: { word: "Could not be judged", long: "Left out of the error counts." },
    NCI: { word: "Old label, not counted", long: "A label the NBA used in early reports. We do not guess its meaning and leave it out of the error counts." },
    NCC: { word: "Old label, not counted", long: "A label the NBA used in early reports. We do not guess its meaning and leave it out of the error counts." },
  };
  const mark = (kind) => `<svg viewBox="0 0 16 16" aria-hidden="true"><rect class="k-${kind}" x="3" y="2" width="10" height="12" rx="1.5"/></svg>`;
  const errWords = (m, w) => `${m} missed call${m === 1 ? "" : "s"} and ${w} wrong whistle${w === 1 ? "" : "s"}`;
  const dateIn = (iso) => fmtDate(iso, { weekday: undefined, year: "numeric" });
  const noErr = `<span class="dash" aria-hidden="true">\u2014</span><span class="vh">No identified errors</span>`;

  // ── One game's reviewed plays ───────────────────────────────────────────────────────────────
  function pageGame() {
    const M = (window.B2L2M || {})[SEASON], g = M && M.games.find((x) => x[0] === gp);
    const back = `<a class="textlink back" href="${href("officiating.html", { game: null, season: SEASON, team: Q.get("team") || null, n: Q.get("n") || null }, "#games")}">All ${SEASON} games</a>`;
    const P = (window.B2L2MP || {})[`${SEASON}|${SHARD}`], rec = P && P.games[gp];
    document.title = "Reviewed plays · FullCourt";
    if (!g || !rec) {
      return shell(`<div class="lede"><h1>We have no review for that game.</h1><p class="sub">The game id may be mistyped, or the NBA published no report for it. Pick a game from the list for the season.</p></div>
        <p class="link-row">${back}<a class="textlink" href="${href("officiating.html")}">Close-game reviews</a></p>`);
    }
    const [, date, home, away, missed, wrong, ungraded] = g, nm = (t) => M.names[t] || t;
    const [crew, events] = rec, only = Q.get("plays") === "errors";
    const errs = events.filter((e) => GRADE[e[3]] && GRADE[e[3]].err), correct = events.filter((e) => e[3] === "CC" || e[3] === "CNC").length, notGraded = events.length - errs.length - correct, shown = only ? errs : events;
    const h1 = missed + wrong ? `The league's review of ${nm(away)} at ${nm(home)} found ${errWords(missed, wrong)}.` : `The league's review of ${nm(away)} at ${nm(home)} found no missed calls or wrong whistles.`;
    const sub = `${fmtDate(date, { year: "numeric" })}. The NBA reviews the last two minutes of close games. ${events.length} plays were reviewed: ${errs.length} ${errs.length === 1 ? "error" : "errors"}, ${correct} graded correct${notGraded ? `, ${notGraded} not graded` : ""}.`;
    const video = (v) => (typeof v === "number" ? `https://official.nba.com/last-two-minute-report/?gameNo=${gp}&eventNum=${v}` : v);
    const plays = shown.map((e) => {
      const [per, clock, cat, grade, verdict, v] = e, gr = GRADE[grade] || { word: grade, long: "" }, url = video(v);
      return `<li class="${gr.err ? "err" : ""}"><span class="when">${esc(per)} ${esc(clock)}</span>
        <div><div class="what">${esc(cat.replace(": ", ", "))}<span class="gtag${gr.err ? "" : " ok"}">${gr.err ? mark(gr.err === "missed" ? "solid" : "hollow") : ""}${gr.word}</span></div>
          <p class="verdict">${esc(verdict) || "No verdict text in the report."}</p>
          ${url ? `<a class="watch" href="${esc(url)}" target="_blank" rel="noopener">Watch the play<span class="vh"> (opens the NBA video in a new tab)</span><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" style="margin-left:0.375rem;fill:none;stroke:currentColor;stroke-width:1.6"><path d="M6 3H3v10h10v-3M9 3h4v4M13 3 7 9"/></svg></a>` : `<p class="xnote">No video is linked for this play.</p>`}</div></li>`;
    }).join("");
    const modeLink = (label, val, cur) => `<a class="btn${cur ? "" : " quiet"}" href="${href("officiating.html", { season: SEASON, game: gp, plays: val, team: Q.get("team") || null, n: Q.get("n") || null }, "#plays")}"${cur ? ' aria-current="true"' : ""}>${label}</a>`;
    shell(`<div class="lede"><h1>${h1}</h1><p class="sub">${sub}</p></div>${S.firstVisit ? explainer() : ""}
      <section aria-labelledby="g-crew" style="margin-top:1.25rem"><h2 id="g-crew">Crew</h2>
        <p class="crew">${crew.length ? crew.map(esc).join(", ") + "." : "The report lists no crew."} We show the crew for the game only, and never count errors per official.</p></section>
      <section aria-labelledby="g-plays" id="plays"><h2 id="g-plays">Reviewed plays</h2>
        <p>${errs.length ? `${errs.length} of ${events.length} plays were errors: a call that should have been made and was not (missed call), or a call that should not have been made (wrong whistle). ${correct} were graded correct${notGraded ? ` and ${notGraded} ${notGraded === 1 ? "was" : "were"} not graded` : ""}.` : `No errors were identified in this game. ${correct} plays were graded correct${notGraded ? ` and ${notGraded} not graded` : ""}.`} In game order.</p>
        ${errs.length && errs.length < events.length ? `<p class="more" style="margin-top:0.5rem">${modeLink(`All ${events.length} plays`, null, !only)}${modeLink(`Errors only (${errs.length})`, "errors", only)}</p>` : ""}
        ${plays ? `<ol class="plays" aria-label="Reviewed plays">${plays}</ol>` : `<p class="notice">${dashOnly}<span class="vh">Not measured</span> No plays in this report.</p>`}
        <p class="note" style="margin-top:0.75rem">Source: the NBA's last two minute report for this game. Grades and verdicts are the league's wording, not ours. ${events.some((e) => e[5]) ? "" : "The NBA did not link play-by-play video in reports from this season."}</p></section>
      <p class="link-row">${back}<a class="textlink" href="${href("officiating.html")}">Close-game reviews</a><a class="textlink" href="${href("studies.html")}">All studies</a></p>`);
  }

  // ── The chosen season, by team and by game ──────────────────────────────────────────────────
  function teamsAndGames() {
    const M = (window.B2L2M || {})[SEASON], team = (Q.get("team") || "").trim().toUpperCase();
    const hidden = ["theme", "state", "visit"].filter((k) => Q.get(k)).map((k) => `<input type="hidden" name="${k}" value="${esc(Q.get(k))}">`).join("");
    const sMeta = D.officiatingSeasons.seasons.find((s) => s.season === SEASON);
    const intro = SEASON === "2026-27" ? `2026-27 has ${sMeta.games} reviewed games so far, through ${dateIn(sMeta.through)}.`
      : SEASON === "2014-15" ? `2014-15 is a partial season: the NBA's reports begin with games on ${M ? dateIn(M.games[M.games.length - 1][1]) : "March 2015"}, so most of the schedule has no review.`
      : SEASON < "2017-18" ? `Before 2017-18 a game was reviewed if it was within five points at the two-minute mark, so this season and the later ones are not directly comparable.`
      : SEASON === "2017-18" ? `From this season the NBA reviews every game within three points at any time in the last two minutes.` : "";
    const chooser = `<form class="fform" method="get" action="officiating.html#games" data-clean="officiating.html#games" aria-label="Choose a season and team">${hidden}
      <label for="o-season">Season<select id="o-season" name="season">${AVAILABLE.slice().reverse().map((k) => `<option value="${k}"${k === SEASON ? " selected" : ""}>${k}${k === "2026-27" ? " (so far)" : k === "2014-15" ? " (partial)" : ""}</option>`).join("")}</select></label>
      <label for="o-team">Team${""}<select id="o-team" name="team"><option value="">All teams</option>${M ? [...new Set(M.games.flatMap((g) => [g[2], g[3]]))].sort().map((t) => `<option value="${t}"${t === team ? " selected" : ""}>${t} · ${esc(M.names[t])}</option>`).join("") : ""}</select></label>
      <div class="fact"><button class="btn" type="submit">Show</button></div></form>`;
    if (!M) return `<section aria-labelledby="of-t" id="games"><h2 id="of-t">By team and by game</h2>${chooser}<p class="notice">The ${SEASON} game list did not load. Reload the page to try again.</p></section>`;
    const T = {};
    for (const g of M.games) for (const t of [g[2], g[3]]) { const r = T[t] || (T[t] = { n: 0, m: 0, w: 0 }); r.n++; r.m += g[4]; r.w += g[5]; }
    const trows = Object.keys(T).sort().map((t) => { const r = T[t], e = r.m + r.w;
      return `<tr><th scope="row" class="l"><a href="${href("officiating.html", { season: SEASON, team: t, game: null }, "#games")}" aria-label="${esc(`${M.names[t]}: show its ${SEASON} games`)}">${t}</a> <small>${esc(M.names[t])}</small></th><td>${r.n}</td><td>${r.m}</td><td>${r.w}</td><td class="${e >= MIN_ERR ? "" : "zero"}">${e >= MIN_ERR ? of100((r.m / e) * 100) : `${dashOnly}<span class="vh"> Not shown:</span><br><small>${e ? "Too few errors" : "No errors"}</small>`}</td></tr>`; }).join("");
    const table = `<div class="stbl otbl" tabindex="0" role="group" aria-label="Reviewed games and errors by team, ${SEASON}, scrolls sideways"><table>
      <thead><tr><th scope="col">Team</th><th scope="col">Games reviewed</th><th scope="col">Missed calls</th><th scope="col">Wrong whistles</th><th scope="col">Missed, of 100 errors</th></tr></thead><tbody>${trows}</tbody></table></div>`;
    const list = M.games.filter((g) => !team || g[2] === team || g[3] === team), n = Math.max(PAGE_N, Math.round(Number(Q.get("n")) / PAGE_N) * PAGE_N || PAGE_N), shown = list.slice(0, n), rest = list.length - shown.length;
    const rows = shown.map((g, k) => { const e = g[4] + g[5];
      return `<li${k === n - PAGE_N && n > PAGE_N ? ` id="g${n - PAGE_N}"` : ""}><a href="${href("officiating.html", { season: SEASON, game: g[0], team: team || null, n: n > PAGE_N ? n : null })}"><span class="t">${esc(M.names[g[3]])} at ${esc(M.names[g[2]])}<small>${fmtDate(g[1], { year: "numeric" })} \u00b7 ${g[3]} at ${g[2]}</small></span>
        <span class="tally">${e ? `${g[4]} missed \u00b7 ${g[5]} wrong` : "0 errors"}</span></a></li>`; }).join("");
    const more = rest > 0 ? `<div class="more"><a class="btn" href="${href("officiating.html", { season: SEASON, team: team || null, n: n + PAGE_N, game: null }, "#g" + n)}">Show ${Math.min(PAGE_N, rest)} more</a><span class="count">${num(rest)} not shown yet</span></div>` : "";
    const tot = M.games.reduce((a, g) => [a[0] + g[4], a[1] + g[5]], [0, 0]);
    return `<section aria-labelledby="of-t" id="games"><h2 id="of-t">By team and by game, ${SEASON}</h2>
      <p>${intro} ${M.games.length === 1 ? "One game" : num(M.games.length) + " games"} reviewed, ${errWords(tot[0], tot[1])}.</p>${chooser}
      <h3 style="margin-top:1.25rem;font-size:1rem">By team</h3>
      <p>Errors counted in reviewed games involving each team, by either side. A team's figure says nothing about who the call helped. Each game counts for both teams, so the totals add up to twice the season's. The share needs at least ${MIN_ERR} errors; with fewer it shows a dash.</p>${table}
      <h3 style="margin-top:1.5rem;font-size:1rem">Games${team ? `, ${team}` : ""}</h3>
      <p class="count" role="status">${num(list.length)} game${list.length === 1 ? "" : "s"}${team ? ` with ${esc(M.names[team] || team)}` : ""}. Showing ${num(shown.length)}, newest first. Tap a game for its reviewed plays.</p>
      ${rows ? `<ul class="glist">${rows}</ul>` : `<p class="notice">No ${SEASON} reviewed game involves ${esc(team)}. <a href="${href("officiating.html", { season: SEASON, team: null }, "#games")}">Show all teams</a></p>`}${more}</section>`;
  }


  // Submit without empty or default params, landing back on the list.
  function cleanForms(defaults) {
    document.querySelectorAll("form[data-clean]").forEach((form) => form.addEventListener("submit", (e) => {
      e.preventDefault();
      const [page, hash] = form.dataset.clean.split("#"), o = {};
      for (const [k, v] of new FormData(form)) if (!["theme", "state", "visit"].includes(k) && String(v).trim() && defaults[k] !== v) o[k] = String(v).trim();
      for (const k of Object.keys(defaults)) if (!(k in o)) o[k] = null;
      location.href = href(page, o, "#" + hash);
    }));
  }

  function pageOfficiating() {
    if (gp) return pageGame();
    document.title = "Close-game reviews · FullCourt";
    const O = D.officiatingSeasons, oc = S.officiatingCurrent, all = O.seasons;
    const by = (k) => all.find((s) => s.season === k);
    const picked = Q.get("season") ? by(SEASON) : null; // a chosen season leads the page
    const last = by("2025-26"), head = picked || (oc ? by(oc.season) : last), thin = head.games < 50;
    const items = X.officItems(oc), errs = (s) => s.missed + s.wrong;
    const share = (s) => (s.missed / errs(s)) * 100;
    const solid = all.filter((s) => s.games >= 50), lo = solid.reduce((a, b) => (share(b) < share(a) ? b : a)), hi = solid.reduce((a, b) => (share(b) > share(a) ? b : a));
    const partialFrom = () => { const M = (window.B2L2M || {})["2014-15"]; return M ? dateIn(M.games[M.games.length - 1][1]) : "March 2015"; };
    const through = (s) => fmtDate(s.through, { weekday: undefined, year: "numeric" });
    let h1, sub;
    if (!oc && !picked) {
      h1 = "No close-game reviews are out yet this season.";
      sub = `Reviews appear after games are played. Last season, ${last.season}, the league's own reviews of ${last.games} close endings found ${last.missed} missed calls and ${last.wrong} wrong whistles.`;
    } else if (head.season === "2014-15") {
      const from = partialFrom();
      h1 = `In 2014-15, a partial season, the league's reviews found ${head.missed} missed calls and ${head.wrong} wrong whistles.`;
      sub = `The NBA's reports begin with games on ${from}, so most of that season's schedule has no review and the counts are not a full year. ${of100(share(head))} of every 100 identified errors were missed calls. ${head.games} games reviewed, through ${through(head)}.`;
    } else if (thin) {
      h1 = `So far in ${head.season} the league has reviewed ${head.games} games: ${head.missed} missed calls and ${head.wrong} wrong whistles.`;
      sub = `That is too few to read a pattern. Through ${through(head)}.${head === last ? "" : ` Last full season, ${last.season}: ${last.games} games, ${last.missed} missed calls and ${last.wrong} wrong whistles.`}`;
    } else {
      h1 = `In ${head.season}, ${of100(share(head))} of every 100 errors the league found were missed calls.`;
      sub = `${errs(head)} errors in ${head.games} close endings the NBA reviewed, through ${through(head)}. A missed call is a foul or violation that should have been called and was not.`;
    }
    const solidHead = !thin && head.season !== "2014-15" && errs(head) >= MIN_ERR;
    const m100 = Math.round(share(head));
    const hero = solidHead ? `<div class="hero"><p class="big">${m100} <small>of 100 errors were missed calls</small></p>${X.waffle([{ n: m100, cls: "w-ink" }, { n: 100 - m100, cls: "w-hollow" }], { cols: 25, size: 14, gap: 3, W: 420, max: 420, aria: `Of every 100 identified errors in ${head.season}, ${m100} were missed calls and ${100 - m100} wrong whistles.` })}
        <p class="k"><span><i class="w-ink"></i>missed call</span><span><i class="w-hollow"></i>wrong whistle</span></p>
        <p class="n">${head.season} \u00b7 ${errs(head)} errors (${head.missed} missed, ${head.wrong} wrong) in ${head.games} reviewed endings</p></div>` : "";
    const strip = X.splitStrip(items, { now: items.length - 1, flagAt: 3, flagText: "Review rule changed",
      aria: `Share of identified errors that were missed calls, one column per season from 2014-15 to 2026-27: ${items.map((i) => `${i.label} ${i.shown == null ? (i.few ? "too few errors for a rate" : "no reviews") : i.shown + " of 100" + (i.kind === "thin" ? ", only " + i.games + " games" : i.kind === "partial" ? ", partial season" : "")}`).join(", ")}. The review rule changed in 2017-18.` });
    const keyRow = `<ul class="skey" aria-label="Key">
      <li><svg viewBox="0 0 16 16" aria-hidden="true"><rect class="k-solid" x="3" y="2" width="10" height="12" rx="1.5"/></svg>Missed call</li>
      <li><svg viewBox="0 0 16 16" aria-hidden="true"><rect class="k-hollow" x="3" y="2" width="10" height="12" rx="1.5"/></svg>Wrong whistle</li>
      <li><svg viewBox="0 0 16 16" aria-hidden="true"><rect class="k-thin" x="3" y="2" width="10" height="12" rx="1.5"/></svg>Partial season or too few games</li>
      <li><svg viewBox="0 0 16 16" aria-hidden="true"><path class="k-none" d="M8 3v10"/></svg>No reviews</li>
      <li><svg viewBox="0 0 16 16" aria-hidden="true"><rect class="k-ring" x="2.5" y="1.5" width="11" height="13" rx="3"/></svg>Latest season</li></ul>`;
    const ct = O.callTypes2025, cur = O.callTypes2026, topMax = Math.ceil(ct.top[0][1] / 20) * 20;
    const kinds = Object.entries(ct.kinds).filter(([k]) => k !== "N/A");
    const bars = X.hbars(ct.top.map((t) => ({ label: t[0].replace(": ", ", "), v: t[1], text: String(t[1]), cls: "ink" })), { max: topMax, ticks: [0, topMax / 2, topMax],
      aria: ct.top.map((t) => `${t[0]}: ${t[1]}`).join(". ") + ". Axis starts at 0." });
    const table = `<div class="stbl" tabindex="0" role="group" aria-label="Reviewed games and errors by season, scrolls sideways"><table>
      <thead><tr><th scope="col">Season</th><th scope="col">Games reviewed</th><th scope="col">Missed calls</th><th scope="col">Wrong whistles</th><th scope="col">Missed, of 100 errors</th><th scope="col">Errors per game</th></tr></thead><tbody>
      ${all.slice().reverse().map((s) => `<tr class="${s.games < 50 || s.season === "2014-15" ? "thin" : ""}"><th scope="row" class="l">${s.season}${s.season === "2014-15" ? "<br><small>partial</small>" : s.games < 50 ? "<br><small>so far</small>" : ""}</th><td>${num(s.games)}</td><td>${s.missed}</td><td>${s.wrong}</td><td>${of100(share(s))}</td><td>${(errs(s) / s.games).toFixed(2)}</td></tr>`).join("")}</tbody></table></div>`;
    shell(`<div class="lede"><h1>${h1}</h1><p class="sub">${sub}</p></div>${S.firstVisit ? explainer() : ""}${hero}
      <section aria-labelledby="of-1" style="margin-top:1.75rem"><h2 id="of-1">Season by season</h2>
        <p>The NBA reviews the last two minutes of close games. A wrong whistle is a call that should not have been made. In every full season, between ${of100(share(lo))} and ${of100(share(hi))} of every 100 errors were missed calls.</p>
        ${strip}${keyRow}
        <p class="xnote">Solid part: missed calls, as a share of all identified errors that season. The number under each column is that share, out of 100.${thin || !oc ? ` ${!oc ? "2026-27 has no reviews yet." : `2026-27 is ${head.games} games so far (${errs(head)} errors), so its column is drawn faint.`}` : ""}</p>
        <p class="caveat">Different games get reviewed each season, and only the close endings the NBA chose to review. These counts do not show whether officiating got better or worse.</p></section>
      <section aria-labelledby="of-2"><h2 id="of-2">By call type, ${ct.season}</h2>
        <p>${ct.total} identified errors, missed calls and wrong whistles together. ${kinds.map(([k, v]) => `${k === "Foul" ? "Fouls" : k === "Turnover" ? "Turnovers" : k === "Stoppage" ? "Stoppages" : k === "Violation" ? "Violations" : k}: ${v}`).join(", ")}. The most common types:</p>
        ${bars}
        ${oc && thin ? `<p style="margin-top:0.75rem;max-width:62ch">${cur.season} so far has ${cur.total} errors across ${cur.top.length} types: ${cur.top.map((t) => `${t[0].replace(": ", ", ")} (${t[1]})`).join(", ")}.</p>` : ""}</section>
      ${teamsAndGames()}
      <section aria-labelledby="of-3"><h2 id="of-3">What changed along the way</h2>
        <p>Reports before 2017-18 used an earlier five-point review rule, and the review criteria changed in 2017-18, so seasons on either side of the dashed line are not directly comparable. 2014-15 is a partial season: its reports begin with games on March 1, 2015. We report league-wide counts only, never figures for individual officials.</p>
        <details class="dd"><summary>The numbers behind the strip</summary><div>${table}</div></details></section>
      <p class="link-row"><a class="textlink" href="${href("studies.html")}">Back to all studies</a><a class="textlink" href="${href("methods.html")}">How it's measured</a></p>`);
    cleanForms({});
  }
  B2.pages.officiating = pageOfficiating;
})();
