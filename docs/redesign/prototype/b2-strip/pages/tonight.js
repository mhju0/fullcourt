/* b2-strip page: tonight (and any other night of the sample season, picked with ?date=YYYY-MM-DD) */
(function () {
  "use strict";

  // Keep a tip time and its ET together.
  function glueET(root) {
    const w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) if (/\d (AM|PM) ET\b/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/(\d) (AM|PM) ET\b/g, "$1\u00a0$2\u00a0ET");
  }
  const { S, Q, esc, tri, dashOnly, fmtDate, href, city, rank, card, gameRow, shell, explainer, plural } = B2;
  const NT = window.B2DATA.nights;
  const validDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(Date.parse(s)) && new Date(s + "T12:00:00Z").toISOString().slice(0, 10) === s;
  const long = (d) => fmtDate(d, { weekday: "long", month: "long" });
  const short = (d) => fmtDate(d);
  const gameHref = (g) => href("game.html", { id: g.id, date: g.date });
  // Core builds game links from the id alone; give every one the night it came from.
  const dated = (html, d) => html.replace(/href="(game\.html\?[^"]*)"/g, (m, u) => (u.includes("date=") ? m : `href="${u}&date=${d}"`));
  const dayLink = (d) => href("index.html", { date: d });

  // ── The strip of days: one tick per night, earlier to the left, today ringed ────
  function dayCell(d, sel) {
    const m = NT.mark(S, d), isToday = d === S.today, isSel = d === sel;
    const wd = fmtDate(d, { weekday: "short", month: undefined, day: undefined });
    const dn = new Date(d + "T12:00:00Z").getUTCDate();
    const mo = dn === 1 || d === NT.first ? fmtDate(d, { weekday: undefined, day: undefined }) : "";
    let words;
    if (m.off) words = `${long(d)}${isToday ? ", today" : ""}: no games. ${m.reason || ""}`;
    else if (m.pending === m.games) words = `${long(d)}${isToday ? ", today" : ""}: ${plural(m.games, "game", "games")}, rest gaps waiting on the Cup schedule.`;
    else words = `${long(d)}${isToday ? ", today" : ""}: ${plural(m.games, "game", "games")}, ${m.clear ? plural(m.clear, "clear rest gap", "clear rest gaps") + " with the rested team at home" : "no clear rest gap with the rested team at home"}${m.kind === "future" ? ", projected" : ""}.`;
    const count = m.off ? `<b class="gn off">off</b>` : `<b class="gn">${m.games}</b>`;
    const mk = m.off ? "" : m.pending === m.games ? `<span class="cl none">${dashOnly}</span>` : m.clear ? `<span class="cl"><i class="mark up" aria-hidden="true"></i>${m.clear}</span>` : "";
    return `<li><a class="dc${isToday ? " today" : ""}${m.kind === "future" ? " fut" : ""}${m.off ? " off" : ""}" href="${dayLink(d)}"${isSel ? ' aria-current="date"' : ""} aria-label="${esc(words)}">
      <span class="mo" aria-hidden="true">${mo}</span><span class="wd" aria-hidden="true">${wd}</span><span class="dn" aria-hidden="true">${dn}</span><span aria-hidden="true">${count}</span><span class="mkw" aria-hidden="true">${mk}</span></a></li>`;
  }
  function nightsNav(sel) {
    const c = sel < NT.first ? NT.first : sel > NT.last ? NT.last : sel;
    const from = NT.addDays(c, -24) < NT.first ? NT.first : NT.addDays(c, -24), to = NT.addDays(c, 24) > NT.last ? NT.last : NT.addDays(c, 24);
    const cells = [];
    for (let d = from; d <= to; d = NT.addDays(d, 1)) cells.push(dayCell(d, sel));
    const back = NT.addDays(c, -7) >= NT.first ? `<a class="btn" href="${dayLink(NT.addDays(c, -7))}">Earlier</a>` : "";
    const fwd = NT.addDays(c, 7) <= NT.last ? `<a class="btn" href="${dayLink(NT.addDays(c, 7))}">Later</a>` : "";
    const keep = ["theme", "state", "visit"].filter((k) => Q.get(k)).map((k) => `<input type="hidden" name="${k}" value="${esc(Q.get(k))}">`).join("");
    return `<section class="nights" aria-labelledby="nt-h">
      <div class="nights-head"><h2 id="nt-h">Browse nights</h2><div class="nights-nav">${back}${fwd}${sel !== S.today ? `<a class="btn" href="${href("index.html", { date: null })}">Back to today</a>` : ""}</div></div>
      <div class="dstrip" id="dstrip"><ul class="days" aria-label="Nights of the sample season, earlier to the left">${cells.join("")}</ul></div>
      <p class="dkey"><span><b>9</b> games that night</span><span><i class="mark up" aria-hidden="true"></i>a clear rest gap, rested team at home</span><span><i class="ring" aria-hidden="true"></i>today</span><span>dashed line: not played yet</span></p>
      <form class="pickd" method="get" action="index.html"><label for="pd">Pick a date</label>
        <input id="pd" name="date" type="date" min="${NT.first}" max="${NT.last}" value="${esc(sel >= NT.first && sel <= NT.last ? sel : "")}" required>${keep}
        <button class="btn" type="submit">Go to date</button></form>
    </section>`;
  }
  function legendOnce() {
    const first = document.querySelector(".strips");
    if (first) first.insertAdjacentHTML("afterend", B2.legendInline());
  }
  function wireNav() {
    const sc = document.getElementById("dstrip");
    if (!sc) return;
    const links = [...sc.querySelectorAll("a.dc")];
    const cur = links.find((a) => a.getAttribute("aria-current")) || links.find((a) => a.classList.contains("today")) || links[0];
    links.forEach((a) => { a.tabIndex = a === cur ? 0 : -1; });
    const center = (a) => { sc.scrollLeft = Math.max(0, a.parentElement.offsetLeft + a.offsetWidth / 2 - sc.clientWidth / 2); };
    const prev = sc.style.scrollBehavior; sc.style.scrollBehavior = "auto"; if (cur) center(cur); sc.style.scrollBehavior = prev;
    sc.addEventListener("keydown", (e) => {
      const i = links.indexOf(document.activeElement);
      if (i < 0) return;
      const j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "PageDown" ? i + 7 : e.key === "PageUp" ? i - 7 : e.key === "Home" ? 0 : e.key === "End" ? links.length - 1 : -1;
      if (j < 0) return;
      e.preventDefault();
      const k = Math.max(0, Math.min(links.length - 1, j));
      links[i].tabIndex = -1; links[k].tabIndex = 0; links[k].focus();
      const l = links[k].parentElement.offsetLeft, w = links[k].offsetWidth;
      if (l < sc.scrollLeft + 8) sc.scrollLeft = l - 8; else if (l + w > sc.scrollLeft + sc.clientWidth - 8) sc.scrollLeft = l + w - sc.clientWidth + 8;
    });
  }

  // ── Rows that read the same on every night ──────────────────────────────────────
  function resultRows(list) {
    return `<ul class="rows">${list.map((g) => {
      const homeWon = g.homeScore > g.awayScore;
      const win = homeWon ? g.homeTeam : g.awayTeam, lose = homeWon ? g.awayTeam : g.homeTeam;
      return `<li><a class="row" href="${gameHref(g)}"><span class="main">${city(win)} ${Math.max(g.homeScore, g.awayScore)}, ${city(lose)} ${Math.min(g.homeScore, g.awayScore)}${g.overtimePeriods ? " (OT)" : ""}</span><span class="side">Game details</span></a></li>`;
    }).join("")}</ul>`;
  }
  function upcomingRows() {
    return `<ul class="rows">${S.upcomingLarge.map((u) => {
      const h = FC.team(u.home), a = FC.team(u.away);
      return `<li><a class="row" href="${href("game.html", { id: u.gameId, date: u.date })}"><span class="main">${city(a)} at ${city(h)}<small>${fmtDate(u.date)}</small></span><span class="side called">${tri("up")}${city(h)} much more rested</span></a></li>`;
    }).join("")}</ul>`;
  }
  const isClear = (g) => g.restAdvantage && Math.abs(g.restAdvantage.differential) >= 3;
  const results = (games) => {
    const called = games.filter((g) => FC.isCalledSide(g.restAdvantage, g.neutralCity));
    return { called, won: called.filter((g) => g.homeScore > g.awayScore).length };
  };

  // Cards for the clear gaps, then one row per other game.
  function gamesBlock(games, d, o) {
    const sorted = games.slice().sort((a, b) => rank(a) - rank(b));
    let cards = sorted.filter(isClear);
    if (!cards.length) cards = sorted.filter((g) => g.restAdvantage).slice(0, 1);
    const rows = sorted.filter((g) => !cards.includes(g));
    let lead = `<div class="slate">${cards.map((g) => card(g)).join("")}</div>`;
    if (o.how) lead += o.how;
    let html = "";
    if (rows.length) html += `<section aria-labelledby="rest-h" style="margin-top:1.5rem"><h2 id="rest-h">${cards.length ? (rows.length === 1 ? "The other game" : `The other ${rows.length} games`) : o.allTitle}</h2>
      <p>${o.rowsIntro}</p><ul class="rows">${rows.map(gameRow).join("")}</ul></section>`;
    return { lead: dated(lead, d), rest: dated(html, d) };
  }

  function pageTonight() {
    document.title = "Tonight · FullCourt";
    const want = Q.get("date");
    const bad = want != null && want !== "" && !validDate(want);
    const sel = validDate(want) ? want : S.today;
    const nt = NT.night(S, sel);
    const how = `<div class="howrow">${explainer()}</div>`;
    const sampleLine = `<p class="note nightnote">Sample data. Every night is generated for this prototype from one sample schedule, so a team's days off, results and season agree on every page.</p>`;
    const badNote = bad ? `<p class="notice">That isn't a date we can read, so this shows tonight. Pick one below.</p>` : "";
    let o = "";

    if (nt.kind === "outside") {
      document.title = "Outside the season · FullCourt";
      o += `<div class="lede"><h1>No sample games for ${/^\d{4}-\d{2}-\d{2}$/.test(want || sel) && !isNaN(Date.parse(want || sel)) ? fmtDate(want || sel, { month: "long", year: "numeric" }) : esc(want || sel)}.</h1><p class="sub">${esc(nt.reason)} Pick a night between ${short(NT.first)}, 2026 and ${short(NT.last)}, 2027.</p></div>
        ${nightsNav(sel)}
        <p class="nightlinks"><a class="btn" href="${dayLink(NT.first)}">First night: ${short(NT.first)}</a><a class="btn" href="${dayLink(NT.last)}">Last night: ${short(NT.last)}</a><a class="btn" href="${href("index.html", { date: null })}">Back to today</a></p>`;
      shell(o + sampleLine); wireNav(); glueET(); return;
    }

    if (nt.kind !== "today") document.title = `${short(sel)} · FullCourt`;
    const isPast = nt.kind === "past", isFuture = nt.kind === "future";
    const when = nt.kind === "today" ? "tonight" : `on ${short(sel)}`;

    if (!nt.games.length) {
      const e = nt.kind === "today" ? S.empty : null;
      const nextD = NT.nextWithGames(S, sel, 1), prevD = NT.nextWithGames(S, sel, -1);
      const go = [nextD ? `The next games are on <a class="textlink" href="${dayLink(nextD)}">${long(nextD)}</a>.` : "", !nextD && prevD ? `The last games were on <a class="textlink" href="${dayLink(prevD)}">${long(prevD)}</a>.` : ""].filter(Boolean).join(" ");
      o += `<div class="lede"><h1>${nt.kind === "today" ? "No games today." : `No games on ${short(sel)}.`}</h1>
        <p class="sub">${nt.kind === "today" ? long(sel) + ". " : ""}${esc(nt.reason || "No sample games for this night.")} ${e ? `${e.nextCount === 1 ? "The next game is" : `The next ${e.nextCount} games are`} on ${fmtDate(e.nextDate, { weekday: "long", month: "long" })}.` : go}</p></div>${badNote}${nightsNav(sel)}${nt.kind === "today" ? how : ""}`;
    } else {
      const n = FC.nightCounts(nt.games);
      const cupAll = n.pending === nt.games.length && nt.games.every((g) => g.cupSchedulePending.home || g.cupSchedulePending.away);
      const lines = [];
      if (n.clearVisitorRested) lines.push(`${n.clearVisitorRested} more where the rested team ${isPast ? "was" : "is"} visiting.`);
      const cupN = nt.games.filter((g) => !g.restAdvantage && (g.cupSchedulePending.home || g.cupSchedulePending.away)).length;
      if (cupN && !cupAll) lines.push(`${plural(cupN, "game is", "games are")} waiting on the Cup schedule.`);
      if (n.pending - cupN) lines.push(`${plural(n.pending - cupN, "game is", "games are")} not measured.`);
      if (nt.kind === "today" && !n.pending && S.notice) lines.push(esc(S.notice));
      let h1, sub;
      if (cupAll) {
        h1 = `Rest gaps ${when === "tonight" ? "tonight" : "for " + short(sel)} are waiting on the NBA Cup schedule.`;
        sub = `${long(sel)}. ${plural(nt.games.length, "game", "games")}. The matchups are set and the rest answer follows once the schedule is final.`;
      } else if (nt.kind === "today") {
        h1 = n.clearHomeRested
          ? `${plural(n.clearHomeRested, "clear rest gap", "clear rest gaps")} tonight with the rested team at home.`
          : "No clear rest gap tonight with the rested team at home.";
        sub = `${long(sel)}.`;
      } else if (isPast) {
        h1 = n.clearHomeRested
          ? `There ${n.clearHomeRested === 1 ? "was" : "were"} ${plural(n.clearHomeRested, "clear rest gap", "clear rest gaps")} that night with the rested team at home.`
          : "There was no clear rest gap that night with the rested team at home.";
        sub = `${long(sel)}. ${plural(nt.games.length, "game", "games")}, all final.`;
      } else {
        h1 = n.clearHomeRested
          ? `${plural(n.clearHomeRested, "clear rest gap", "clear rest gaps")} projected for ${short(sel)} with the rested team at home.`
          : `No clear rest gap projected for ${short(sel)} with the rested team at home.`;
        sub = `${long(sel)}. ${plural(nt.games.length, "game", "games")}, worked out from the schedule so far.`;
      }
      o += `<div class="lede"><h1>${h1}</h1><p class="sub">${sub}</p>
        ${isFuture ? `<p class="proj"><span class="tag">Projected from the schedule</span></p>` : ""}
        </div>${badNote}`;
      if (nt.kind === "today" && S.firstVisit) o += how;
      const gb = gamesBlock(nt.games, sel, {
        kind: nt.kind, how: nt.kind === "today" && !S.firstVisit ? how : "",
        allTitle: nt.kind === "today" ? "Tonight's games" : isPast ? "The games" : "The games that night",
        rowsIntro: cupAll ? "Each opens with its matchup. The strips appear once the Cup schedule is set."
          : isPast ? "Small gaps, even games and games without a reading. Each opens with its strips."
          : "Small gaps, even games and games still waiting on a reading. Each opens with its strips.",
      });
      o += gb.lead;
      if (lines.length) o += `<p class="quiet">${lines.join(" ")}</p>`;
      o += `<p class="note why">Rest has shown up most reliably when the rested team is at home and the gap is big.</p>`;
      if (isPast) {
        const r = results(nt.games);
        o += `<section aria-labelledby="agg-h" class="agg"><h2 id="agg-h">How the rested home teams did</h2>
          <p>${r.called.length ? `More-rested home teams won ${r.won} of ${r.called.length}.` : "No home team had a rest gap that night."} One night proves nothing.</p></section>`;
      }
      o += gb.rest + nightsNav(sel);
    }

    if (nt.kind === "today") {
      if (S.upcomingLarge.length) {
        o += `<section aria-labelledby="up-h"><h2 id="up-h">Big gaps coming up</h2>
          <p>The next games where the home team is much more rested.</p>${upcomingRows()}</section>`;
      }
      if (S.lastNight.length) {
        const r = results(S.lastNight);
        o += `<section aria-labelledby="ln-h"><h2 id="ln-h">Last night</h2>
          <p>${r.called.length ? `More-rested home teams won ${r.won} of ${r.called.length} last night.` : "No home team had a rest gap last night."} One night proves nothing.</p>${resultRows(S.lastNight)}</section>`;
      }
    }
    shell(o + sampleLine);
    wireNav(); legendOnce(); glueET();
  }

  B2.pages.tonight = pageTonight;
})();
