/* b2-strip page: site map. How the season strip carries across every screen, and what the owner must confirm. */
(function () {
  "use strict";
  const { S, esc, href, shell, stripSvg, overviewSvg, teamGames, KEY, sampleNote } = B2;

  // The strip at four time scales. Each is drawn from sample data, so it is labelled as such.
  function tenDays() {
    const g = S.slate.find((x) => x.awayFatigue && x.homeFatigue) || S.lastNight.find((x) => x.awayFatigue);
    return g ? stripSvg(g.awayFatigue, true, "map" + g.id) : `<svg viewBox="0 0 240 48" aria-hidden="true"><line class="s-none" x1="6" y1="32" x2="234" y2="32"/></svg>`;
  }
  function season() {
    const games = teamGames("DEN");
    return overviewSvg(games, games.findIndex((g) => g.status !== "final"));
  }
  // Days of a season: a tick per day, its height the number of games that day (illustrative, fixed pattern).
  function days() {
    let o = `<svg viewBox="0 0 328 32" preserveAspectRatio="none" aria-hidden="true" focusable="false"><line class="t-mid" x1="0" y1="30" x2="328" y2="30"/>`;
    for (let i = 0; i < 164; i++) {
      const n = (i * 7 + (i % 5) * 3) % 13;
      const h = n < 2 ? 0 : 4 + n * 2;
      if (h) o += `<rect class="${n > 10 ? "t-up" : "t-eq"}" x="${i * 2}" y="${30 - h}" width="1.2" height="${h}"/>`;
    }
    return o + `<line class="t-now" x1="${86 * 2}" y1="0" x2="${86 * 2}" y2="32"/></svg>`;
  }
  // Seasons: one tick per season, 1985-86 to 2025-26.
  function seasons() {
    let o = `<svg viewBox="0 0 328 32" preserveAspectRatio="none" aria-hidden="true" focusable="false"><line class="t-mid" x1="0" y1="16" x2="328" y2="16"/>`;
    for (let i = 0; i < 41; i++) o += `<circle class="s-dot" cx="${4 + i * 8}" cy="16" r="2.6"/>`;
    return o + "</svg>";
  }

  const SCALES = [
    { svg: tenDays, name: "10 days", where: "Tonight cards, Game", says: "Why one team is more tired tonight: games, back-to-backs and flights in the days before." },
    { svg: season, name: "One season", where: "Team, League", says: "Each game of a team's season, with the rest gap from that team's side. Up is more rested, down is more tired." },
    { svg: days, name: "Days of the season", where: "Date picker on Tonight, league load by day", says: "Pick any night, or see which days were crowded across the league." },
    { svg: seasons, name: "Seasons", where: "Does rest matter?, Shooting, Absences, Officiating", says: "How a figure moved across years, one mark per season." },
  ];

  // Every feature in INVENTORY.md (numbered as there) and where it lives now.
  const MAP = [
    { area: "Tonight", screens: [
      { page: "index.html", name: "Tonight", answer: "How many clear rest gaps tonight have the rested team at home, then each game's answer and its strips.", strip: "10 days per team; days of the season as the date picker", features: [1, 3, 9] },
      { page: "game.html", name: "Game", answer: "Who is more rested and why, then what history says, read against home court.", strip: "10 days per team, tap to zoom into the season", features: [2] },
    ] },
    { area: "Teams", screens: [
      { page: "team.html", name: "Team", answer: "The team's next game and its rest gap, then every game of its season.", strip: "One season; the 10-day strip zooms into it", features: [4] },
    ] },
    { area: "League", screens: [
      { page: "league.html", name: "League", answer: "Which teams got the friendliest schedule, with travel, time zones and rested-at-home records, the season so far, and the crowded days.", strip: "30 season strips stacked; days of the season for league load", features: [5, 6] },
    ] },
    { area: "Does rest matter?", screens: [
      { page: "evidence.html", name: "Does rest matter?", answer: "When rest has gone with more wins over 41 seasons, always against what home teams win anyway.", strip: "Seasons, for home court over time", features: [7, 8] },
    ] },
    { area: "Studies", screens: [
      { page: "studies.html", name: "Studies", answer: "Five questions, each with its one-line finding and sample size.", strip: "A small preview where the study is about time", features: [] },
      { page: "shooting.html", name: "Shooting by rest", answer: "Did these players shoot better or worse with 2+ days off than on no rest? Filter, sort, or open any of 2,837 players.", strip: "Seasons, on each player's page", features: [10] },
      { page: "shot-value.html", name: "Shot value", answer: "Where shots came from and what they were worth, under two models and across two seasons.", strip: "None. It is a court, so it is drawn as one.", features: [11] },
      { page: "playoffs.html", name: "Playoffs", answer: "Home-court teams in later rounds against an opponent coming off a long series.", strip: "None. It is a comparison of two groups.", features: [12] },
      { page: "absences.html", name: "Absences", answer: "How missing a best player compares with home court and a back-to-back.", strip: "Seasons, for how often best players sat", features: [13] },
      { page: "officiating.html", name: "Officiating", answer: "Of the errors in reviewed close-game endings, how many were missed calls, by team, down to each game's reviewed plays.", strip: "Seasons", features: [14] },
    ] },
    { area: "Footer", screens: [
      { page: "methods.html", name: "How it's measured", answer: "How the rest reading is built, what we never claim, the archived studies, and every Behind the data article.", strip: "Strip glyphs explain each input", features: [15, 16] },
      { page: "method.html", extra: { topic: "rest-advantage" }, name: "Behind the data: one topic", answer: "How one number is made, with its limits and sources: rest advantage, schedule edge, time zones, each study, the referee archive, and the data's limits.", strip: "None", features: [16] },
      { page: "data-status.html", name: "Data status", answer: "How current each dataset is, and which ones are still filling in.", strip: "Days, for the rest readings", features: [17] },
      { page: "about.html", name: "About and privacy", answer: "What FullCourt is, how it was built, what it records about you, and who receives a request.", strip: "None", features: [18] },
      { page: "sitemap.html", name: "Site map", answer: "This page.", strip: "All four scales", features: [] },
      { page: "404.html", name: "Not found and errors", answer: "A clear way back to tonight's games.", strip: "None", features: [19] },
    ] },
  ];
  const FEATURE = { 1: "Night slate", 2: "Game explanation", 3: "Upcoming big gaps", 4: "Team season", 5: "Schedule edge", 6: "Season record", 7: "Does rest matter? / model results", 8: "Home court over time", 9: "Home front page", 10: "Shooting by rest", 11: "Expected shot value", 12: "Playoff rest", 13: "Absences", 14: "Officiating", 15: "Referee archive", 16: "Methods", 17: "Data status", 18: "About, how it was built, privacy", 19: "Shell, 404 and error pages" };

  // Changes from today's site. The owner said yes to all 13 on 2026-12-07.
  const DECIDED = [
    { what: "The front page is Tonight", why: "The answer people come for is tonight's games. The four front-page cards moved to where their figures live: the big-gap lift to Does rest matter?, season to date and the friendliest schedules to League, and shooting coverage to Data status.", kind: "Moved", page: "index.html" },
    { what: "No playoff series picks", why: "FullCourt never picks, so the Playoffs study keeps the finding and drops the bracket's picks and right-or-wrong marks.", kind: "Dropped", page: "playoffs.html" },
    { what: "No won or lost marks on single games", why: "Browsing any past night on Tonight replaces the game explorer. Only totals are shown, with \"one night proves nothing\".", kind: "Dropped", page: "index.html" },
    { what: "The referee archive lives in How it's measured", why: "It is archived, not live.", kind: "Moved", page: "methods.html", hash: "#referees" },
    { what: "The win-total market check lives in How it's measured", why: "It is a check on the method, not an answer fans need.", kind: "Moved", page: "methods.html", hash: "#market" },
    { what: "How it was built is part of About", why: "One page for who made it, how, and what is recorded about you. Every chapter of today's page is there, in its words.", kind: "Moved", page: "about.html", hash: "#bl-h" },
    { what: "Top tabs and a menu replace the phone bottom bar", why: "Five sections fit one row of tabs, and a menu when the screen or text size leaves no room. Same on every page.", kind: "Changed", page: "index.html" },
    { what: "No \"5 widest gaps and whether the rested team won\"", why: "It scored single games as rest wins or losses. League keeps the season's totals, read against home court.", kind: "Dropped", page: "league.html" },
    { what: "Shooting: filters, sort and the career estimate", why: "Filter by team, position and volume, and sort any way. Every player has a page, with the career estimate where there are 150 shots in each rest group. The data cannot tell players apart, so that estimate is the same +0.4 points for everyone. Real figures.", kind: "Built", page: "shooting.html" },
    { what: "Officiating: by team, and each game's reviewed plays", why: "A by-team table for each season, and for each game its crew, every reviewed play with its grade, the NBA's reasoning and a link to the video. No per-official figures. Real reports.", kind: "Built", page: "officiating.html" },
    { what: "Shot value: both models and a two-season compare", why: "The zone model, the location model, where they differ, and two seasons side by side. Sample figures until the real map is exported.", kind: "Built", page: "shot-value.html" },
    { what: "League: travel, time zones, worth in wins, rested at home", why: "Each team's row carries travel miles, time-zone games, what its schedule edge is worth in wins, and its rested-at-home record against home court. Sample figures from the same schedule as Team and Tonight.", kind: "Built", page: "league.html" },
    { what: "Find a team, player or page", why: "A Find button on every page, also on ⌘K or Ctrl K and the / key. It searches the 30 teams, 2,837 players and every page.", kind: "Built", page: "sitemap.html", find: true },
  ];

  function render() {
    document.title = "Site map · FullCourt";
    const featureList = (ns) => ns.length ? `<p class="feat">${ns.map((n) => `<span>${n}. ${esc(FEATURE[n])}</span>`).join("")}</p>` : "";
    const placed = new Set(MAP.flatMap((a) => a.screens.flatMap((s) => s.features)));
    const missingN = Object.keys(FEATURE).map(Number).filter((n) => !placed.has(n));
    shell(`<div class="lede"><h1>One idea on every screen: rest is about the days before.</h1>
        <p class="sub">The strip is a line of time with now at the right edge. It works at four scales, from 10 days to 41 seasons. Here is where each one lives, where every feature of today's site ends up, and the 13 changes you approved.</p></div>

      <section aria-labelledby="sc-h"><h2 id="sc-h">The strip at four scales</h2>
        <p>Same marks everywhere: a dot is a game, a ring is now, up is more rested and down is more tired.</p>
        <ul class="scales">${SCALES.map((s) => `<li><div class="scale-fig">${s.svg()}</div><div><h3>${s.name}</h3><p>${s.says}</p><p class="where">Used on ${s.where}</p></div></li>`).join("")}</ul>
        <ul class="legend legend-inline">
          <li>${KEY.game}<span>A game</span></li><li>${KEY.b2b}<span>Back-to-back</span></li><li>${KEY.now}<span>Now</span></li>
          <li>${KEY.arc}<span>500+ miles flown</span></li><li>${KEY.road}<span>Road trip</span></li><li>${KEY.alt}<span>Altitude</span></li><li>${KEY.tz}<span>Time zones</span></li></ul>
        ${sampleNote("The strips on this page are drawn from sample data.")}</section>

      <section aria-labelledby="map-h"><h2 id="map-h">Every screen</h2>
        <p>Five tabs on every page, plus four pages in the footer and Find in the header. Each screen answers first, in one sentence.</p>
        ${MAP.map((a) => `<div class="area"><h3 class="area-h">${esc(a.area)}</h3><ul class="screens">${a.screens.map((s) => `<li>
          <a class="screen" href="${href(s.page, s.extra)}"><span class="sname">${esc(s.name)}</span><span class="sans">${esc(s.answer)}</span>
          <span class="sstrip"><span class="k">Strip</span> ${esc(s.strip)}</span>${featureList(s.features)}</a></li>`).join("")}</ul></div>`).join("")}
        <p class="note">${missingN.length ? `Not placed yet: ${missingN.join(", ")}.` : `All 19 features of today's site have a place. The changes are listed under "Decided". Numbers match INVENTORY.md.`}</p></section>

      <section aria-labelledby="cf-h"><h2 id="cf-h">Decided: 13 changes from today's site</h2>
        <p>You said yes to all 13 on December 7, 2026. Each one is in this prototype; follow its link to see it.</p>
        <ol class="confirm">${DECIDED.map((c, i) => `<li><span class="kind k-${c.kind.toLowerCase()}">${c.kind}</span><div><h3>${i + 1}. ${esc(c.what)}</h3><p>${esc(c.why)}</p>
          ${c.find ? `<p><button class="textlink linkbtn" type="button" data-find>Try Find</button></p>` : `<p><a class="textlink" href="${href(c.page, null, c.hash)}">See it<span class="vh">: ${esc(c.what)}</span></a></p>`}</div></li>`).join("")}</ol></section>`);
  }
  B2.pages.sitemap = render;
})();
