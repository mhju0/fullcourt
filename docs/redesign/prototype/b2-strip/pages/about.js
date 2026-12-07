/* b2-strip page: About and privacy. Copy follows today's /about and /privacy pages. */
(function () {
  "use strict";
  const { href, shell } = B2;
  const RECIPIENTS = [
    ["Vercel", "Hosts the site", "Like any web host, it logs each request with an IP address and browser type. Its analytics count page views without cookies and do not follow you to other sites."],
    ["Supabase", "Stores the game data", "On the games pages your browser opens a connection to Supabase so scores can update while you watch. Supabase sees that connection's IP address."],
    ["ESPN", "Serves the team logos", "Logo images load from ESPN's image server, so ESPN receives a request for each logo your browser shows."],
    ["Sentry", "Receives error reports", "If a page fails, a report with the error, the page address and your browser type is sent so the fault can be fixed. It carries no cookies, and FullCourt has set it not to record your IP address."],
  ];
  // Folded in from today's /how-it-was-built page (src/app/how-it-was-built/page.tsx). Copy kept as written there.
  const FLOW = [
    ["Collect", "NBA and other documented sources feed Python and TypeScript pipelines."],
    ["Calculate and validate", "PostgreSQL records, offline models and generated research artifacts."],
    ["Inspect", "Next.js pages with filters, comparisons, source records and shareable views."],
  ];
  const DECISIONS = [
    ["Calculate schedule load before a visitor opens a page", "A single game depends on both teams' recent games, travel and rest. Repeating that work for every visitor would tie page delivery to historical calculations.", "The pipeline computes fatigue scores on the write path. Game pages read stored scores and attach the schedule facts needed to explain them.", "Reads stay simpler. A change to the calculation requires a deliberate data rebuild, and missing stored scores must remain visibly unavailable."],
    ["Choose delivery around how the data changes", "A game slate, a historical player table and an NBA report do not need the same loading strategy.", "Database-backed views serve games and season comparisons. Shooting and other research views use generated artifacts. Officiating fetches each report's detail when it is opened.", "Published research remains reproducible, with smaller initial report payloads. Refreshing it requires validation and deployment rather than an invisible live replacement."],
    ["Make the evidence travel with the link", "A shared finding is hard to inspect if its season, filters and selected game disappear when someone opens it.", "Selected views use URL state. Reports retain NBA source links and verdict text. Method articles preserve section anchors and open linked evidence.", "URLs require validation and reliable browser-history behavior. The payoff is a view that another person can inspect and revisit."],
  ];
  const REPO = "https://github.com/mhju0/fullcourt";
  const FILES = [["src/lib/fatigue.ts", "Read the fatigue engine"], ["src/components/officiating-report.tsx", "Read report loading"], ["e2e/officiating.spec.ts", "Read sharing and recovery tests"]];
  const FINDINGS = [
    ["A schedule-density approximation", "It was presented as an exact game count. The label now distinguishes the underlying facts."],
    ["Altitude carryover", "The code charged it at any gap after a visit to altitude, where the methodology said the next night. It measured no effect, so it was removed."],
    ["Mobile month controls", "The controls worked, but the selected month was outside the visible area."],
  ];
  const ext = (url, text) => `<a class="textlink" href="${url}" target="_blank" rel="noopener">${text}<span class="vh"> (opens in a new tab)</span> ↗</a>`;
  const CHECKS = [
    ["Calculations and artifacts", "Unit and Python contract tests check calculations and published artifacts."],
    ["Browser behavior", "Browser tests exercise filters, keyboard behavior, deep links and failure recovery. The suite runs separately against a populated environment."],
    ["Every change", "CI runs lint, types, tests, the production build and a dependency audit."],
  ];
  const LIMITS = [
    ["Historical comparisons", "They include differences in team strength, venue and other conditions."],
    ["Player rest splits", "They can be noisy."],
    ["NBA officiating reports", "They cover selected late-game situations."],
  ];
  function render() {
    document.title = "About and privacy · FullCourt";
    shell(`<div class="lede"><h1>FullCourt compares rest, travel and workload, then shows what happened.</h1>
        <p class="sub">A public research project for NBA fans. Every result comes with its sample and a comparison.</p></div>
      <figure class="aboutfig"><svg viewBox="0 0 320 64" role="img" aria-label="A strip: eight earlier games as dots on a line, today as a ring at the right edge, and a triangle marking the more rested team."><line x1="6" y1="36" x2="288" y2="36" class="s-base"/>${[16, 52, 88, 112, 160, 196, 232].map((x) => `<circle cx="${x}" cy="36" r="5" class="s-dot" style="fill:var(--ink)"/>`).join("")}<line x1="112" y1="36" x2="88" y2="36" class="s-pair" style="stroke:var(--ink)"/><circle cx="296" cy="36" r="8" class="s-ring" style="stroke:var(--rest)"/><circle cx="296" cy="36" r="3" style="fill:var(--rest)"/><path d="M296 10l6 10h-12z" style="fill:var(--rest)"/><text x="6" y="60" class="gr">Earlier</text><text x="314" y="60" text-anchor="end" class="gr">Tonight</text><text x="276" y="14" text-anchor="end" class="gr">more rested</text></svg><figcaption class="note">Every screen reads rest as days before a game, a line of time with tonight at the right.</figcaption></figure>
      <section aria-labelledby="ab-h" class="prose"><h2 id="ab-h">What it is</h2>
        <p>Start with a game, a team or a player, and follow any finding back to its sample and sources.</p>
        <p>Home court and team strength matter too. These comparisons describe patterns from past games. They do not show that rest caused a win, and they are not betting advice.</p>
        <p>FullCourt is independent. It is not affiliated with or endorsed by the NBA or its teams. Team names and logos belong to their owners.</p>
        <p><a class="textlink" href="${href("methods.html")}">How it's measured</a></p></section>
      <section aria-labelledby="bl-h"><h2 id="bl-h">How it was built</h2>
        <p class="prose-p">"They looked tired" is easy to say after a loss. Checking that idea requires schedules, results and a fair comparison group. FullCourt brings those records together so a fan can inspect the conditions and see how much the historical pattern actually supports.</p>
        <p class="prose-p scope"><strong>Scope.</strong> This is a research application. Its comparisons do not isolate what rest caused, and its fatigue score is not a complete forecast of a winner.</p>
        <p class="prose-p">A public NBA research application by Michael Ju.</p>
        <h3 class="sub-h">How a record reaches the screen</h3>
        <ol class="flow">${FLOW.map(([t, d], i) => `<li><span class="fstep" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join("")}</ol>
        <p class="prose-p solo"><a class="textlink" href="${href("method.html", { topic: "data-and-limits" })}">Sources and coverage</a></p>
        <h3 class="sub-h">Three implementation decisions</h3>
        <ol class="decisions">${DECISIONS.map(([t, pb, b, tr], i) => `<li><h4>${t}</h4><dl><dt>Problem</dt><dd>${pb}</dd><dt>Built</dt><dd>${b}</dd><dt>Tradeoff</dt><dd>${tr}</dd></dl><p>${ext(`${REPO}/blob/main/${FILES[i][0]}`, `${FILES[i][1]}, <code>${FILES[i][0]}</code>`)}</p></li>`).join("")}</ol>
        <h3 class="sub-h">What gets checked</h3>
        <ul class="recipients">${CHECKS.map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join("")}</ul>
        <p class="prose-p">Passing automated tests is only part of verification: visible claims still need to match the source records. ${ext(`${REPO}/blob/main/docs/TESTING_AND_CICD.md`, "Verification workflow")}</p>
        <h3 class="sub-h">A lesson from reviewing the product</h3>
        <p class="prose-p">A usability review found three problems.</p>
        <dl class="limits">${FINDINGS.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join("")}</dl>
        <p class="prose-p">A passing calculation test or accessibility scan cannot establish that a sentence is accurate or a control is easy to use. Check the complete path from record to interpretation.</p>
        <h3 class="sub-h">What remains uncertain</h3>
        <dl class="limits">${LIMITS.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join("")}</dl>
        <p class="prose-p">FullCourt keeps those limits beside the findings and preserves tests that did not support a clear effect.</p>
        <p class="prose-p scope"><strong>Next check.</strong> Observation: can a first-time visitor find a game, interpret a comparison and locate its source without help?</p>
        <p class="links-row"><a class="textlink" href="${href("methods.html")}">Read the evidence and limits</a> ${ext(REPO, "Source repository")}</p></section>
      <section aria-labelledby="pr-h" class="prose"><h2 id="pr-h">What FullCourt records about you</h2>
        <p>No sign-in, no cookies, no ads. Nothing is saved in your browser: every view you can share lives in the page address.</p>
        <p>The only measurement is a count of page views, kept in total, not per person.</p></section>
      <section aria-labelledby="rc-h"><h2 id="rc-h">Services that receive a request when you visit</h2>
        <p>FullCourt does not sell data or share anything with advertisers.</p>
        <ul class="recipients">${RECIPIENTS.map(([n, r, d]) => `<li><h3>${n}</h3><p>${r}. ${d}</p></li>`).join("")}</ul></section>
      <section aria-labelledby="ct-h" class="prose"><h2 id="ct-h">Contact</h2>
        <p>Write with a privacy question or a figure you think is wrong. If you write, your message and address are kept only to answer you. The live site shows the address.</p>
        <p class="note">Privacy text last updated October 6, 2026.</p></section>`);
  }
  B2.pages.about = render;
})();
