# Redesign: what is removed, redirected or kept

Proposed, 2026-12-07, for [ADR 0017](../adr/0017-the-season-strip-redesign-replaces-earlier-ui-rules.md).
Nothing here has been removed. The owner confirms each row (write ✓, ✗ or a change in the last
column) before the port deletes or moves anything. URL changes are seen by real users, so every old
address keeps working through a redirect that carries its query.

Fates:

- **Keep:** the same URL.
- **Redirect:** the old URL sends the reader to the new place, with its query kept.
- **Replace:** rebuilt in the new form.
- **Remove:** no successor.

## Pages and URLs

| Today | Fate | New place | Why | Owner |
| --- | --- | --- | --- | --- |
| `/` (front door) | Replace | `/` becomes Tonight | The answer people come for is tonight's games; the four front-page findings move to where their figures live | |
| `/games` | Redirect | `/` (`date`, `game` kept) | Tonight is the night slate | |
| `/games/team` | Redirect | `/teams` (`team`, `season` kept) | The Teams tab | |
| `/schedule` | Redirect | `/league` (`season` kept) | League holds the schedule ranking | |
| `/season` | Redirect | `/league#so-far` (`season` kept) | League holds the season so far | |
| `/analysis` | Redirect | `/history` | Does rest matter? (the History tab) | |
| `/home-court` | Redirect | `/history#home-court` | Home court over time is a section of it | |
| `/explore` | Redirect | `/studies` | The Studies hub | |
| `/shooting` | Keep | `/shooting`, plus `?player=<key>` pages | Same screen, rebuilt | |
| `/shot-quality` | Redirect | `/shot-value` | The screen and its article are called Shot value | |
| `/availability` | Keep | `/availability`, titled Absences | Fewer redirects; the article slug is already `availability` | |
| `/playoffs` | Keep, content changes | `/playoffs` | The bracket's series picks and right-or-wrong marks are dropped | |
| `/officiating` | Keep | `/officiating` | Same screen, rebuilt | |
| `/behind-the-data` | Keep | the How it's measured hub | Same URL | |
| `/behind-the-data/{availability, data-and-limits, officiating, player-shooting, referees, rest-advantage, schedule-edge, shot-value, time-zones}` | Keep | same URLs | One article per topic | |
| `/behind-the-data/playoff-predictions` | Redirect | `/behind-the-data/playoffs` | The model's picks, probabilities and accuracy tables are dropped; the article keeps the series history | |
| `/behind-the-data/referees/archive` | Redirect | `/behind-the-data/referees#archive` | The archive is part of the referee article and the hub | |
| `/data-status` | Keep | `/data-status` | Same screen, rebuilt | |
| `/about` | Keep | `/about` | About and privacy | |
| `/how-it-was-built` | Redirect | `/about#how-it-was-built` | Every chapter moves into About, in its words | |
| `/privacy` | Redirect (owner decision O10) | `/about#privacy` | One page for who made it and what a visit records. The prototype's About carries the non-affiliation notice and the contact address; D-74 named a privacy page, so the owner decides | |
| `/referees` (redirect today) | Keep redirect | `/officiating` | Unchanged | |
| `/upcoming` (redirect today) | Retarget | `/` | `/games` itself redirects now | |
| `not-found.tsx`, `error.tsx` | Replace | same files | "A clear way back to tonight's games" | |
| `sitemap.ts`, `robots.ts`, `manifest.ts`, `opengraph-image.tsx`, icons | Replace | same files | New URLs and the new look | |
| Prototype "Site map" screen | Not ported | none | It was the owner's review page | |

## Components (`src/components`)

| Component | Fate | Successor or reason | Owner |
| --- | --- | --- | --- |
| `home-content.tsx`, `home.module.css`, `home-season-to-date.tsx` | Remove | Front page becomes Tonight; its findings move to History, League and Data status | |
| `matchup-table.tsx`, `matchup-parts.tsx` | Replace | Tonight cards and rows; `restEdgeSize()` and the gap logic move to `src/lib` unchanged | |
| `fatigue-bar.tsx` | Replace | The 10-day strip | |
| `edges-ahead.tsx` | Replace | "Big gaps coming up" on Tonight | |
| `board-guide.tsx`, `summary-line.tsx`, `games-view-tabs.tsx` | Replace | Tonight's answer line, legend and date picker | |
| `game-slate-refresh-notice.tsx`, `game-slate-route-observer.tsx` | Replace | The same behaviour on Tonight (stale notice, URL sync) | |
| `explore-game-detail-modal.tsx` | Replace | The Game screen | |
| `team-schedule-content.tsx`, `.module.css`, `team-schedule-lazy.tsx` | Replace | Team | |
| `team-calendar.tsx` | Replace | Team's season strip and its 10-day zoom carry the two-week calendar (D-164) | |
| `schedule-disparity-content.tsx`, `schedule-disparity-lazy.tsx`, `schedule-workload.tsx`, `daily-fatigue-timeline.tsx` | Replace | League | |
| `season-report-content.tsx`, `season-report-lazy.tsx`, `season-data-guide.tsx` | Replace | League's season so far | |
| `win-total-market-check.tsx` | Replace | The win-total check in the How it's measured hub | |
| `analysis-content.tsx`, `analysis-lazy.tsx`, `analysis-loading.tsx` | Replace | History (Does rest matter?) | |
| `home-court-study.tsx`, `.module.css` | Replace | History's home-court section | |
| `player-rest-content.tsx`, `player-rest-lazy.tsx`, `player-rest.module.css` | Replace | Shooting list and player pages | |
| `shot-quality-content.tsx`, `shot-quality-lazy.tsx`, `court-mark.tsx` | Replace | Shot value; the court drawing is reused if it fits | |
| `playoffs-content.tsx`, `playoffs-lazy.tsx`, `playoff-rest-sections.tsx`, `playoff-grind-gap.tsx` | Replace | Playoffs, without the bracket picks | |
| `availability-content.tsx`, `availability-trend.tsx` | Replace | Absences | |
| `officiating-content.tsx`, `officiating-report.tsx`, `officiating.module.css` | Replace | Officiating | |
| `referee-effect-content.tsx`, `referee-legends-content.tsx`, `referee-parts.tsx`, `referee-style-content.tsx` | Replace | The referee article and the hub's archive table | |
| `behind-the-data-parts.tsx`, `behind-the-data-shell.tsx`, `reading-rail.tsx`, `reading.module.css`, `reference-details.tsx`, `reference.css`, `method-link.tsx` | Replace | The hub and article layout; "How … is measured" links | |
| `study-link.tsx`, `study-link.module.css`, `study-season-guide.tsx` | Replace | Studies hub cards | |
| `about-content.tsx` | Replace | About and privacy | |
| `nav-bar.tsx`, `bottom-nav.tsx` | Replace / Remove | Five top tabs and a menu; the phone bottom bar is removed | |
| `command-palette.tsx`, `command-palette-mount.tsx`, `page-search-button.tsx` | Replace | Find (teams, players, pages) | |
| `page-header.tsx` | Replace | The answer-first lede | |
| `season-selector.tsx` | Replace | The season control in the new form | |
| `copy-finding-button.tsx` | Remove | Not in the approved design; the URL is the share link | |
| `transition-link.tsx`, `lazy-content.tsx` | Keep or replace | Kept if the season-strip view transition and lazy loading reuse them | |
| `season-readiness-notice.tsx` | Remove | Already unmounted | |
| `ui/button.tsx`, `ui/message-card.tsx`, `ui/skeleton.tsx`, `ui/keep-together.tsx`, `ui/scroll-cue.tsx` | Keep, restyled | Shared pieces; `MessageCard`/`errMsg` stays the error pattern | |
| `ui/data-table.tsx` | Keep, restyled | Tables stay tables | |
| `ui/rank-badge.tsx`, `ui/stat-tile.tsx` | Remove | No ranks-as-badges or stat tiles in the new design | |
| `src/components/__tests__/` logic tests (`matchup-parts-rest-edge-size`, `matchup-flags`, `availability-effect-signs`, `analysis-deviation`, `early-result-publication`, `season-publication-holds`, `shot-quality-update-status`, `referee-effect-content`) | Keep, moved with their logic | They test rules the port moves, not deletes; each is read before moving, since some import a component | |
| `src/components/__tests__/schedule-sticky-stacking.test.ts`, `game-status-row.test.ts` | Replace | They test old CSS and markup; their behaviour (pinned column, FINAL/OT label) is re-tested in the new screens | |

## API routes losing their only page

| Route | Fate | Why | Owner |
| --- | --- | --- | --- |
| `/api/games/search` | Remove | It feeds the `/analysis` game explorer, which is dropped (change 3) | |
| `/api/season-readiness` | Remove | Its notice is already unmounted | |
| Every other `/api` route | Keep | The new screens read them | |

## End-to-end tests (`e2e/`)

The old specs encode the old layout. Each one is replaced by a test for the new invariants, and
its data checks move with it. A spec is deleted only in the same PR that adds its successor.

| Spec | Fate | Successor | Owner |
| --- | --- | --- | --- |
| `release-smoke.spec.ts` (CI smoke) | Replace | New smoke: every route answers, redirects resolve | |
| `navigation.spec.ts`, `page-headers.spec.ts`, `season-navigation.spec.ts` | Replace | `shell.spec.ts`: tabs, menu, Find, footer, answer-first h1 on every route | |
| `mobile-first-screen.spec.ts` | Replace | `answer-first.spec.ts`: the answer visible at 390×844 on every route and state | |
| `accessibility.spec.ts`, `a11y-closeout.spec.ts`, `control-accessibility.spec.ts`, `motion-accessibility.spec.ts` | Replace | `accessibility.spec.ts`: axe in both themes, 44 px targets, 320 px at 200%, reduced motion | |
| `layout-integrity.spec.ts`, `alignment-audit.spec.ts`, `alignment-law.spec.ts`, `line-breaks.spec.ts`, `control-consistency.spec.ts` | Replace | `layout.spec.ts`: no overflow, no clipped text, figures aligned | |
| `font-loading.spec.ts` | Keep or remove, by O9 | Kept if the port keeps self-hosted Geist | |
| `pwa.spec.ts` | Keep | Manifest and icons, updated | |
| `games.spec.ts`, `games-empty-days.spec.ts`, `games-cup-pending.spec.ts`, `games-overtime-records.spec.ts`, `game-status.spec.ts` | Replace | `tonight.spec.ts` and `game.spec.ts`: empty days with reasons, Cup TBD, overtime, LIVE/PENDING | |
| `games-by-team.spec.ts`, `games-team-calendar.spec.ts`, `team-schedule-headers.spec.ts`, `team-records-legend.spec.ts` | Replace | `team.spec.ts` | |
| `schedule-disparity.spec.ts`, `season.spec.ts`, `audit-season-schedule.spec.ts`, `result-season-policy.spec.ts` | Replace | `league.spec.ts`: publication holds, abnormal seasons, unmeasured "—" | |
| `analysis.spec.ts`, `analysis-gap-ranges.spec.ts`, `home-court.spec.ts`, `home-win-refinements.spec.ts` | Replace | `history.spec.ts`: three gap sizes, eras, home-court seasons, baselines | |
| `home.spec.ts` | Replace | Covered by `tonight.spec.ts` (`/` is Tonight) | |
| `shooting.spec.ts`, `shooting-current-season.spec.ts`, `shooting-early-season.spec.ts` | Replace | `shooting.spec.ts`: filters, player pages, current-season "—", pooled career wording | |
| `shot-quality.spec.ts`, `shot-quality-early-season.spec.ts` | Replace | `shot-value.spec.ts` | |
| `playoffs.spec.ts`, `playoff-labels.spec.ts` | Replace | `playoffs.spec.ts`: no pick, probability or accuracy content | |
| `availability.spec.ts` | Replace | `absences.spec.ts` | |
| `officiating.spec.ts`, `referees.spec.ts` | Replace | `officiating.spec.ts`: no per-official figure without the chance baseline | |
| `behind-the-data.spec.ts` | Replace | `methods.spec.ts`: hub lists every article, each study links to its own | |
| `architecture-contracts.spec.ts` | Keep, updated | Route and API contracts | |
| `client-state-regressions.spec.ts` | Replace | Folded into each screen spec | |
| `uiux-defects.spec.ts`, `independent-audit.spec.ts`, `audit-recommendations.spec.ts`, `recruiter-polish.spec.ts`, `redesign-release.spec.ts` | Replace | Their still-true checks move into the specs above; the rest describe the old layout | |
| (new) `truths.spec.ts` | Add | On every route: no probability or pick words, no rate read against 50%, "—" not 0, every rate with its count, no teal mark on a road game or a small gap | |
| (new) `redirects.spec.ts` | Add | Every old URL in the table above lands on its new place with its query | |

## Docs

| Doc | Fate | Owner |
| --- | --- | --- |
| `docs/FRONTEND.md` | Rewritten in the port: page ownership, tokens, motion | |
| `docs/UIUX_CHECKLIST.md` | Replaced by the invariants in ADR 0017 and `truths.spec.ts` | |
| `docs/ADDING_A_SURFACE.md` | UI steps rewritten | |
| `docs/design/*` | Kept as history, with a note at the top pointing to ADR 0017 | |
| `docs/adr/0010-…` | Status becomes "superseded by ADR 0017" when the owner says go | |
| `README.md` screenshot | Retaken after the port | |
| `AGENTS.md` "light-only except `/`" | Changed in the port | |
