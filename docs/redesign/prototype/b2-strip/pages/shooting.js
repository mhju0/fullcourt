/* b2-strip page: shooting (all players with filters, sort and paging; one player's seasons with ?player=Name).
   Real data: data/shooting-index.js (career totals, every player) and data/shooting-seasons.js (per-season rows, written in only on a player page). */
(function () {
  "use strict";
  const { S, Q, E, esc, num, missing, dashOnly, href, KEY, shell, explainer } = B2;
  const D = window.B2DATA, X = window.B2S;
  const THIN_FGA = 50, EST_FGA = 150, SAME = 0.5, PAGE = 50, MIN_GROUP = 20, Z = 2;

  // Per-season rows are big, so they load only when a player page asks for them. Written during parsing so they run before boot.js.
  if ((new URLSearchParams(location.search).get("player") || "").trim()) document.write('<script src="data/shooting-seasons.js"><\/script>');

  const pct = (v) => (v == null ? missing() : v.toFixed(1) + "%");
  const diffText = (d) => (d == null ? dashOnly : Math.abs(d) < 0.05 ? "0.0" : X.sgn(d, 1));
  // A rest group with fewer than MIN_GROUP shots is too few to read: its eFG and the gap show a dash (a prototype display rule).
  const efgOf = (num_, fga) => (fga >= MIN_GROUP ? (50 * num_) / fga : null);
  // The gap comes from the unrounded figures and is rounded once, only when it is printed.
  const gapOf = (nn, nf, rn, rf) => (nf >= MIN_GROUP && rf >= MIN_GROUP ? 50 * (rn / rf - nn / nf) : null);
  // better / worse only when the gap is larger than Z of the player's own standard errors. The export stores one only
  // for players with enough shots in each group; without it there is no verdict, never an estimated one.
  const kindOf = (d, nf, rf, own) => (d == null ? "none" : own == null || Math.min(nf, rf) < THIN_FGA ? "thin" : Math.abs(d) <= Z * own ? "flat" : d > 0 ? "up" : "down");
  // A single season has no stored standard error, so a season row only says which way the gap went.
  const dirOf = (d, thin) => (d == null ? "none" : thin ? "thin" : d > 0 ? "up" : d < 0 ? "down" : "flat");
  const READ = { none: "Not measured", thin: "too few shots to judge", flat: "can't tell", up: "better with rest", down: "worse with rest" };
  const read = (kind) => READ[kind];
  const SEASON_READ = { none: "Not measured", thin: "small sample", flat: "level", up: "higher with rest", down: "lower with rest" };
  const lab = (y) => `${y}-${String(y + 1).slice(-2)}`;

  const efgDetails = `<details class="dd"><summary>What is shooting value (eFG%)?</summary><div>
    <p>It is the share of shots that went in, with a made three counted as one and a half made shots, because a three is worth three points and a two is worth two.</p>
    <p class="eq">eFG% = (made shots + 0.5 × made threes) ÷ shots taken</p>
    <p>Example: 4 makes in 10 shots, two of them threes. (4 + 0.5 × 2) ÷ 10 = 50%. "No rest" means the player's team played the night before. "2+ days off" means at least two days since its last game. The difference is the 2+ days figure minus the no-rest figure, in points of eFG%.</p></div></details>`;

  const keyRow = (flat, up = "Better with rest", down = "Worse with rest") => `<ul class="skey" aria-label="Key">
    <li><svg viewBox="0 0 16 16" aria-hidden="true"><path class="k-up" d="M8 2 14 13H2z"/></svg>${up}</li>
    <li><svg viewBox="0 0 16 16" aria-hidden="true"><path class="k-down" d="M2 3h12L8 14z"/></svg>${down}</li>
    <li><svg viewBox="0 0 16 16" aria-hidden="true"><circle class="k-flat" cx="8" cy="8" r="3.5"/></svg>${flat}</li>
    <li><svg viewBox="0 0 16 16" aria-hidden="true"><circle class="k-thin" cx="8" cy="8" r="4"/></svg>Small sample (under 50 shots in a group)</li>
    <li><svg viewBox="0 0 16 16" aria-hidden="true"><path class="k-none" d="M8 3v10"/></svg>Not measured</li>
    <li><svg viewBox="0 0 16 16" aria-hidden="true"><circle class="k-ring" cx="8" cy="8" r="6"/></svg>Latest season</li></ul>`;

  // ── The index, decoded once ───────────────────────────────────────────────────────────────────
  const IDX = D.shootingIndex, EB = IDX.empiricalBayes;
  const F = {}; IDX.fields.forEach((f, i) => { F[f] = i; });
  const PLAYERS = IDX.players.map((p, i) => {
    const nf = p[F.noRestFga], rf = p[F.restedFga], ne = efgOf(p[F.noRestNum], nf), re = efgOf(p[F.restedNum], rf), gap = gapOf(p[F.noRestNum], nf, p[F.restedNum], rf);
    return { i, name: p[F.name], key: p[F.key], team: p[F.team], pos: p[F.pos], games: p[F.games], nf, rf, ne, re,
      diff: gap, kind: kindOf(gap, nf, rf, p[F.se]), delta: p[F.delta], se: p[F.se], shr: p[F.shrunk], y0: p[F.firstYear], y1: p[F.lastYear], ns: p[F.seasons],
      key2: p[F.name].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase() };
  });
  const FOLD = { SEA: "OKC", VAN: "MEM", NJN: "BKN", NOH: "NOP", NOK: "NOP", CHH: "CHA" };
  const franchises = (label) => label.replace(/\+$/, "").split("/").map((t) => FOLD[t] || t);
  const teamName = (c) => { const t = (S.teams || []).find((x) => x.abbreviation === c); return t ? `${c} · ${B2.city(t)}` : c; };
  const TEAM_CODES = [...new Set(PLAYERS.flatMap((p) => franchises(p.team)))].sort();
  const POS = { G: "Guards", F: "Forwards", C: "Centers" };
  const VOL = { q: "Qualified (50+)", "150": "150+ shots", all: "Everyone" };
  const SORT = { shots: "Most shots", best: "Biggest gain with rest", worst: "Biggest drop with rest", name: "Name, A to Z" };
  const minArm = (p) => Math.min(p.nf, p.rf);
  const small = (p) => minArm(p) < THIN_FGA;

  // Filters read from the URL: q, team, pos, vol, sort, n. Defaults stay out of the URL.
  function filters() {
    const g = (k) => (Q.get(k) || "").trim();
    const vol = ["150", "all"].includes(g("vol")) ? g("vol") : "q";
    const sort = ["best", "worst", "name"].includes(g("sort")) ? g("sort") : "shots";
    const team = TEAM_CODES.includes(g("team").toUpperCase()) ? g("team").toUpperCase() : "";
    const pos = ["G", "F", "C"].includes(g("pos").toUpperCase()) ? g("pos").toUpperCase() : "";
    const n = Math.max(PAGE, Math.min(5000, Math.round(Number(g("n")) / PAGE) * PAGE || PAGE));
    return { q: g("q"), team, pos, vol, sort, n };
  }
  const urlParams = (f, over) => {
    const o = Object.assign({}, f, over), r = { player: null };
    r.q = o.q || null; r.team = o.team || null; r.pos = o.pos || null; r.vol = o.vol === "q" ? null : o.vol; r.sort = o.sort === "shots" ? null : o.sort; r.n = o.n > PAGE ? o.n : null;
    return r;
  };
  function runFilters(f) {
    const q = f.q.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    let rows = PLAYERS.filter((p) => {
      if (f.vol === "q" && minArm(p) < THIN_FGA) return false;
      if ((f.sort === "best" || f.sort === "worst") && p.diff == null) return false;
      if (f.vol === "150" && minArm(p) < EST_FGA) return false;
      if (f.pos && p.pos !== f.pos) return false;
      if (f.team && !franchises(p.team).includes(f.team)) return false;
      if (q && !p.key2.includes(q) && !franchises(p.team).includes(f.q.toUpperCase())) return false;
      return true;
    });
    const nullLast = (get, dir) => (a, b) => (get(a) == null ? 1 : 0) - (get(b) == null ? 1 : 0) || (get(a) == null ? 0 : dir * (get(a) - get(b))) || a.key2.localeCompare(b.key2);
    if (f.sort === "name") rows.sort((a, b) => a.key2.localeCompare(b.key2) || a.y0 - b.y0);
    else if (f.sort === "best") rows.sort((a, b) => (a.kind === "thin") - (b.kind === "thin") || nullLast((p) => p.diff, -1)(a, b));
    else if (f.sort === "worst") rows.sort((a, b) => (a.kind === "thin") - (b.kind === "thin") || nullLast((p) => p.diff, 1)(a, b));
    else rows.sort((a, b) => b.nf + b.rf - (a.nf + a.rf) || a.key2.localeCompare(b.key2));
    return rows;
  }

  // ── One player's seasons ────────────────────────────────────────────────────────────────────
  const SD = () => (D.shootingSeasons ? D.shootingSeasons.rows : null);
  function seasonItems(p) {
    const items = SD()[p.i].map((r) => {
      const [year, team, age, games, fga, nf, nn, rf, rn] = r, ne = efgOf(nn, nf), re = efgOf(rn, rf);
      const d = gapOf(nn, nf, rn, rf), thin = nf < THIN_FGA || rf < THIN_FGA;
      return { label: lab(year), season: lab(year), team, games, fga, nf, rf, ne, re, d, v: d, thin, kind: dirOf(d, thin) };
    });
    if (p.y1 >= 2025 && items[items.length - 1].season !== S.shooting.season && S.shooting.season === "2026-27") items.push({ label: S.shooting.season, season: S.shooting.season, v: null, d: null, kind: "none", missingSeason: true });
    return items;
  }
  function estimateBlock(p) {
    if (p.shr == null) {
      return `<details class="dd"><summary>How a career estimate works</summary><div><p>${esc(p.name)} has too few shots for one. A career estimate needs ${EST_FGA} in each group; the data has ${num(p.nf)} with no rest and ${num(p.rf)} with 2+ days off.</p></div></details>`;
    }
    return `<details class="dd"><summary>How a career estimate works</summary><div>
      <p>The data can't tell ${esc(p.name)} apart from the average of ${X.sgn(p.shr, 2)} for players with ${EST_FGA}+ shots in each group, so that is the career estimate: every such player gets the same figure.</p>
      <p>The raw career gap is ${X.sgn(p.diff, 1)} points, give or take ${p.se.toFixed(2)} (one standard error). A raw gap is partly luck, which is why it is pulled toward the average.</p></div></details>`;
  }
  function pageDetail(name) {
    const back = `<a class="textlink back" href="${href("shooting.html", urlParams(filters(), {}))}">All players</a>`;
    const p = PLAYERS.find((x) => x.key === name) || PLAYERS.find((x) => x.name === name);
    if (!p) {
      return shell(`<div class="lede"><h1>We have no player named ${esc(name)}.</h1>
        <p class="sub">The list covers all ${num(PLAYERS.length)} players with shots in a rest group since 1996-97. Check the spelling, or search by part of a name.</p></div>
        <p style="margin-top:1rem"><a class="btn" href="${href("shooting.html", { player: null, q: name })}">Search for "${esc(name)}"</a></p>`);
    }
    if (!SD()) {
      return shell(`<div class="lede"><h1>${esc(p.name)}'s seasons did not load.</h1><p class="sub">Reload the page to try again.</p></div><p style="margin-top:1rem">${back}</p>`);
    }
    document.title = `${p.name} · Shooting by rest · FullCourt`;
    const items = seasonItems(p), real = items.filter((i) => !i.missingSeason), counted = real.filter((i) => i.d != null && !i.thin);
    const better = counted.filter((i) => i.kind === "up").length, worse = counted.filter((i) => i.kind === "down").length, same = counted.length - better - worse;
    const skipped = real.filter((i) => i.d != null && i.thin).length;
    const latest = items[items.length - 1], haveLatest = latest.d != null;
    const max = Math.max(5, Math.ceil(Math.max.apply(null, items.map((i) => (i.d == null ? 0 : Math.abs(i.d)))) / 5) * 5);
    const h1 = counted.length
      ? `${esc(p.name)} shot higher with 2+ days off in ${better} of ${counted.length} season${counted.length === 1 ? "" : "s"} and lower in ${worse}${same ? `, level in ${same}` : ""}. One season is a small sample, so read each one loosely.`
      : `${esc(p.name)} has no season with enough shots in both groups.`;
    const sub = latest.missingSeason
      ? `${latest.season}: ${dashOnly}<span class="vh">Not measured</span> so far. ${esc(S.shooting.note || "No season row yet.")}`
      : haveLatest ? `${latest.season}: ${pct(latest.re)} with 2+ days off, ${pct(latest.ne)} with no rest. That is ${X.sgn(latest.d, 1)} percentage points${latest.thin ? ", from a small sample" : ""}.`
      : `${latest.season}: ${dashOnly}<span class="vh">Not measured</span> A rest group has fewer than ${MIN_GROUP} shots that season, too few to read.`;
    const bits = [`${better} higher`, `${worse} lower`, `${same} level`];
    const strip = X.seasonStrip(items, { min: -max, max, ticks: [-max, 0, max], fmt: (t) => X.sgn(t, 0), now: items.length - 1,
      aria: `${p.name}, rested minus no rest in shooting value, one mark per season from ${items[0].label} to ${latest.label}. ${bits.join(", ")}. ${latest.d == null ? latest.label + " not measured." : ""}` });
    const tag = (i) => (i.missingSeason ? "" : `<br><small>${esc(i.team)}, ${i.games} games</small>`);
    const na = `<td class="q">${dashOnly}<br><small>Not measured</small></td>`;
    const table = `<div class="stbl" tabindex="0" role="group" aria-label="${esc(p.name)} by season, scrolls sideways"><table>
      <thead><tr><th scope="col">Season</th><th scope="col">No rest</th><th scope="col">2+ days off</th><th scope="col">Difference, points</th></tr></thead><tbody>
      ${items.slice().reverse().map((i) => i.missingSeason ? `<tr><th scope="row" class="l">${i.season}</th>${na}${na}${na}</tr>`
        : `<tr class="${i.thin ? "thin" : ""}"><th scope="row" class="l">${i.season}${tag(i)}</th>
          <td>${pct(i.ne)}<br><small>${num(i.nf)} shots</small></td><td>${pct(i.re)}<br><small>${num(i.rf)} shots</small></td>
          <td><b>${diffText(i.d)}</b><br><small>${SEASON_READ[i.kind]}</small></td></tr>`).join("")}</tbody></table></div>`;
    const careerLine = `<div class="pgrid">
      <div class="pcell"><h3>Career, no rest</h3><b>${pct(p.ne)}</b><span>${num(p.nf)} shots</span></div>
      <div class="pcell"><h3>Career, 2+ days off</h3><b>${pct(p.re)}</b><span>${num(p.rf)} shots</span></div>
      <div class="pcell"><h3>Career difference, points</h3><b>${diffText(p.diff)}</b><span>${p.diff == null ? "Not measured, a group has under " + MIN_GROUP + " shots" : p.kind === "thin" ? "from a small sample" : read(p.kind)}, ${num(p.nf + p.rf)} shots in all</span></div>
      </div>${estimateBlock(p)}`;
    shell(`<div class="lede pdetail"><h1>${h1}</h1><p class="sub">${sub}</p></div>${S.firstVisit ? explainer() : ""}
      <section aria-labelledby="pd-h" style="margin-top:1.25rem"><h2 id="pd-h">Season by season</h2>
        <p>Each mark is one season: how much better or worse ${esc(p.name)} shot with 2+ days off than on no rest. Up and teal is better with rest, down and orange is worse. The line in the middle is 0, no difference.</p>
        ${strip}${keyRow("Level", "Higher with rest", "Lower with rest")}
        <p class="xnote">${counted.length} season${counted.length === 1 ? "" : "s"} counted${skipped ? `, ${skipped} left out as small samples (shown hollow)` : ""}. ${num(real.reduce((a, i) => a + i.nf + i.rf, 0))} shots in the two groups.</p></section>
      <section aria-labelledby="pc-h"><h2 id="pc-h">Whole career</h2>
        <p>${esc(p.name)}, ${p.y0 === p.y1 ? lab(p.y0) : `${lab(p.y0)} to ${lab(p.y1)}`}, ${num(p.games)} games. The career figures pool every shot, not an average of seasons.</p>${careerLine}</section>
      <section aria-labelledby="pt-h"><h2 id="pt-h">The numbers</h2><p>Newest season first. Each figure shows its own number of shots.</p>${table}
        ${efgDetails}
        <p class="caveat">${E.caveat} A season where a player shot better with rest is not a season rest made him better.</p></section>
      <p class="link-row">${back}<a class="textlink" href="${href("studies.html")}">All studies</a></p>`);
  }

  // ── The list ────────────────────────────────────────────────────────────────────────────────
  const opts = (map, cur, all) => (all ? `<option value="">${all}</option>` : "") + Object.entries(map).map(([k, v]) => `<option value="${esc(k)}"${k === cur ? " selected" : ""}>${esc(v)}</option>`).join("");
  function pageList() {
    document.title = "Shooting by rest · FullCourt";
    const sh = S.shooting, f = filters(), rows = runFilters(f), cur = D.shootingCurrent;
    const thinState = sh.season === cur.season;
    const eligible = PLAYERS.filter((p) => p.shr != null).length, est = IDX.players.find((p) => p[F.shrunk] != null)[F.shrunk];
    const ELIG = PLAYERS.filter((q) => q.shr != null), zb = X.zBins(ELIG.map((q) => q.delta / q.se));
    const sub = `Each player's shooting with 2+ days off minus on no rest, careers since 1996-97.${thinState ? ` ${cur.season} is not in them yet: after ${cur.games} games, no player has shots in both rest groups.` : ""}`;
    const hist = X.histogram(zb, { aria: `Histogram of ${num(eligible)} players' rest gaps, each measured in its own margins of error. The bars sit close to the bell curve that luck alone would give. ${zb.beyond} players are beyond two margins; luck alone would put about ${Math.round(zb.luck)} there.` });
    const hidden = ["theme", "state", "visit"].filter((k) => Q.get(k)).map((k) => `<input type="hidden" name="${k}" value="${esc(Q.get(k))}">`).join("");
    const L = D.shootingLeague.seasons, last = L[L.length - 1];
    const lo = L.reduce((a, b) => (b.mean < a.mean ? b : a)), hi = L.reduce((a, b) => (b.mean > a.mean ? b : a));
    const items = L.map((s) => ({ label: s.season, v: s.mean, kind: s.mean > SAME ? "up" : s.mean < -SAME ? "down" : "flat" }));
    if (thinState) items.push({ label: cur.season, v: null, kind: "none" });
    const strip = X.seasonStrip(items, { min: -2, max: 2, ticks: [-2, 0, 2], fmt: (t) => X.sgn(t, 0), now: items.length - 1,
      aria: `League average difference, rested minus no rest, one mark per season from ${items[0].label} to ${items[items.length - 1].label}. Every season is between ${X.sgn(lo.mean, 1)} and ${X.sgn(hi.mean, 1)} points. ${thinState ? cur.season + " is not measured yet." : ""}` });
    const shown = rows.slice(0, f.n), anyFilter = f.q || f.team || f.pos || f.vol !== "q" || f.sort !== "shots";
    const body = shown.length ? `<ul class="players" id="list">
        <li class="hdr" aria-hidden="true"><span class="nm hd">Player</span><span class="c hd">${KEY.b2b}No rest, %</span><span class="c hd">${KEY.gap}2+ days off, %</span><span class="c hd">Difference, points</span></li>
        ${shown.map((p, k) => {
          const thin = p.kind === "thin", w = p.diff == null ? 0 : Math.min(50, Math.abs(p.diff) / 12 * 50);
          const span = p.y0 === p.y1 ? lab(p.y0) : `${lab(p.y0)} to ${lab(p.y1)}`;
          return `<li${k === f.n - PAGE ? ` id="r${f.n - PAGE}"` : ""} class="${thin ? "thin" : ""}"><span class="nm"><a href="${href("shooting.html", Object.assign(urlParams(f, {}), { player: p.key }))}" aria-label="${esc(`${p.key}: season by season`)}">${esc(p.name)}</a><small>${esc(p.team)}${p.pos ? " · " + p.pos : ""} · ${span}${thin ? " · small sample" : ""}</small></span>
            <span class="c" data-l="No rest"><b>${pct(p.ne)}</b><small>${num(p.nf)} shots</small></span>
            <span class="c" data-l="2+ days off"><b>${pct(p.re)}</b><small>${num(p.rf)} shots</small></span>
            <span class="c" data-l="Difference, points"><b>${diffText(p.diff)}</b><small>${read(p.kind)}</small>
              ${p.diff == null ? "" : `<span class="diffbar" aria-hidden="true"><i class="${p.diff > 0 ? "up" : "down"}" style="width:${w}%"></i></span>`}</span></li>`;
        }).join("")}</ul>`
      : `<p class="notice">No player matches${f.q ? ` "${esc(f.q)}"` : " those filters"}. Try a last name or a team code such as BOS${f.vol === "q" ? ", or widen the volume filter to everyone" : ""}. <a href="${href("shooting.html")}">Clear all filters</a></p>`;
    const rest = rows.length - shown.length;
    const more = rest > 0 ? `<div class="more"><a class="btn" href="${href("shooting.html", urlParams(f, { n: f.n + PAGE }), "#r" + f.n)}">Show ${Math.min(PAGE, rest)} more</a><span class="count">${num(rest)} not shown yet</span></div>` : "";
    const sortWarn = f.sort === "best" || f.sort === "worst" ? `<p class="notice">A raw gap is partly luck. Players with enough shots to judge come first; those with too few follow, and players with fewer than ${MIN_GROUP} shots in a group are left out.</p>` : "";
    shell(`<div class="lede"><h1>No player stands out from luck.</h1><p class="sub">${sub}</p></div>${S.firstVisit ? explainer() : ""}
      <div class="hero">${hist}
        <p class="k"><span><i class="w-grey"></i>players</span><span><i class="w-ink" style="height:2px;vertical-align:0.25em"></i>what luck alone gives</span></p>
        <div class="stat3"><div><b>${num(eligible)}</b><span>players with ${EST_FGA}+ shots in each group</span></div>
          <div><b>${X.sgn(est, 1)}</b><span>average gap, points of shooting %</span></div>
          <div><b>${zb.beyond}</b><span>beyond two margins of error; luck gives about ${Math.round(zb.luck)}</span></div></div></div>
      <details class="dd"><summary>How a career estimate works</summary><div><p>A player's raw career gap is partly luck, so we pull it toward the average of players with ${EST_FGA}+ shots in each group. How far it moves depends on how much real difference between players the data shows. Here it shows none: the pull is complete, and all ${num(eligible)} players with enough shots get the same ${X.sgn(est, 2)}. That does not say rest affects everyone equally. It says these shots cannot tell players apart. A player with fewer than ${EST_FGA} shots in either group gets ${dashOnly}<span class="vh">Not measured</span> and "Not enough shots".</p>
        <p>Enough shots means ${EST_FGA}+ in each group, ${num(eligible)} of ${num(PLAYERS.length)} players in all. No rest means a game the night after another game.</p></div></details>
      <section aria-labelledby="sh-h" style="margin-top:1.25rem"><h2 id="sh-h">Player by player</h2>
        <form class="fform" method="get" action="shooting.html#sh-h" data-clean="shooting.html#sh-h" aria-label="Filter and sort players">${hidden}
          <label for="f-q">Find a player or team<input id="f-q" name="q" type="search" value="${esc(f.q)}" placeholder="Name or team code" autocomplete="off"></label>
          <label for="f-team">Team<select id="f-team" name="team">${`<option value="">All teams</option>` + TEAM_CODES.map((c) => `<option value="${c}"${c === f.team ? " selected" : ""}>${esc(teamName(c))}</option>`).join("")}</select></label>
          <label for="f-pos">Position<select id="f-pos" name="pos">${opts(POS, f.pos, "All positions")}</select></label>
          <label for="f-vol">Shots<select id="f-vol" name="vol">${opts(VOL, f.vol)}</select></label>
          <label for="f-sort">Sort by<select id="f-sort" name="sort">${opts(SORT, f.sort)}</select></label>
          <div class="fact"><button class="btn" type="submit">Apply</button>${anyFilter ? `<a class="textlink" href="${href("shooting.html", { q: null, team: null, pos: null, vol: null, sort: null, n: null, player: null })}">Clear all</a>` : ""}</div></form>
        <p class="count" role="status">${num(rows.length)} of ${num(PLAYERS.length)} players. Showing ${num(shown.length)}.</p>
        ${thinState ? `<p class="notice">${cur.season} is not in these career figures yet. Every difference for that season shows ${dashOnly}<span class="vh">Not measured</span> until a player has shots in both groups.</p>` : ""}
        ${sortWarn}${body}${more}
        <details class="dd"><summary>How to read the list</summary><div><p>Figures are percentages; the difference is 2+ days off minus no rest, in percentage points, over the whole career. "Better" or "worse" appears only when the gap is bigger than chance would likely give; otherwise it says "can't tell". Shots: qualified means 50+ shots in each rest group; 150+ matches the career estimate; everyone includes small samples. Team is where a player appeared in his latest season; a player traded mid-season shows under each team. Position is as recorded in the data, and some players have none.</p>
          <p style="margin-top:0.5rem">Fewer than ${THIN_FGA} shots in either group is greyed out and marked "small sample". Fewer than ${MIN_GROUP} shots in a group is too few to read: its figure and the difference show a dash, and the player is left out of best and worst sorting.</p></div></details>
        <p class="caveat">${E.caveat}</p>${efgDetails}</section>
      <section aria-labelledby="sh-s"><h2 id="sh-s">Across seasons</h2>
        <p>The average of all qualified players (50+ shots in both groups) stays small: season by season it sits between ${X.sgn(lo.mean, 1)} points (${lo.season}) and ${X.sgn(hi.mean, 1)} (${hi.season}).</p>
        ${strip}${keyRow("About the same (within 0.5)")}
        <p class="xnote">Average of each player's rested-minus-no-rest difference, ${L[0].season} to ${last.season}, ${last.n} players in ${last.season}. ${thinState ? `${cur.season} has no player with both groups yet, so it shows a dash.` : "Marks within 0.5 of the line count as about the same."}</p></section>
      <p class="link-row"><a class="textlink" href="${href("studies.html")}">Back to all studies</a></p>`);
    cleanForms({ vol: "q", sort: "shots" });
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

  function pageShooting() {
    const p = (Q.get("player") || "").trim();
    return p ? pageDetail(p) : pageList();
  }
  B2.pages.shooting = pageShooting;
})();
