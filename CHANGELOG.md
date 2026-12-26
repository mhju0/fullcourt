# Release history

## 2.3.2 — 2026-12-26

- Error reports to Sentry now carry only what the privacy page says: the error, the page address and the browser type. Since October they had also carried details such as the visitor's IP address, city, language and time zone, because the installed Sentry version ignored the setting meant to keep them out.
- Sentry no longer counts visits. Nothing is sent to it unless something fails. No change to pages, game data or analysis.

## 2.3.1 — 2026-12-26

- Added a threat model, and a check that coding agents follow on the built site before they commit a visible change. No change to pages, game data or analysis.

## 2.3.0 — 2026-12-17

- Week strips show the last seven days with days off first and name each game's opponent. A Teams season sits on one row with a tally, and Teams and League keep the key in view. History charts use scales cut to their figures.
- Tonight, Game, Teams, League and History move less while they load. Teams keeps the current team on screen until the newly picked team or season arrives, and text no longer reflows when the site font loads late.
- Officiating reports load a smaller page script. Each night's slate takes four database statements instead of seven, and the completed-games stamp is reused for 60 seconds.
- The slate address refuses year 0000. Requests for unpublished publication hashes are limited.
- Production logs when the database connection does not verify TLS. A connection string that check cannot parse no longer stops database reads.
- Development moves to TypeScript 7 beside the 6.0 API, ESLint 10 and Node 26 types. Includes Sentry 11.27, Playwright 1.66 and the vite 8.1.7 security fix. Removed eight unused modules and a game search no page used.

## 2.2.2 — 2026-12-14

- Link the NBA rest guide from the repository README.

## 2.2.1 — 2026-12-14

- Published search engine ownership verification files. No change to game data or analysis.

## 2.2.0 — 2026-12-14

- A guide to NBA rest days links a dated matchup to the schedule and the historical comparison. Tonight now names the sport and topic in search results.

## 2.1.2 — 2026-12-14

- On phones, filters on Teams, League, Shooting, Shot value and Officiating are full height in Safari. Closing Find with Escape returns focus to the Find button. Tonight no longer scrolls sideways at 320 px with 200% text.
- Six more heavy reads respect the server-side time limit.
- Shot collection names a schedule that moved during the read and reads once more. Other validation failures log the function and line that refused the data.
- Schedule refreshes send 200 statements per round trip.
- Officiating no longer declares a cache lifetime it could not use. The CI PostgreSQL image is pinned by digest.
- Removed eight unused modules and the `@base-ui/react` dependency.

## 2.1.1 — 2026-12-14

- Schedule refreshes preserve recorded overtime when the provider skips or fails a lookup. Confirmed regulation games can still correct the count to zero.
- Historical fatigue and shot-grid queries respect a server-side time limit. Cron updates require authentication on every host.
- CI builds alongside tests and now checks historical corrections against disposable PostgreSQL fixtures. Publishing jobs discard checkout credentials and report failures without printing command output.
- Removed unused chart and icon dependencies.

## 2.1.0 — 2026-12-13

- Tonight pairs the selected game with its schedule comparison. Rest labels stay readable across lines, and changing games restores a team logo after an image failure.
- History shows the sample behind each group of 100 home games. Diamonds mark the difference between rounded counts. The percentage-point figure uses the underlying win rates.
- League links to each team’s season strip and shows only sections available for the selected season. Historical teams use season-specific names and abbreviations.
- Shot value keeps both seasons on the same scale and explains missing estimates. The regular-season shot collector now excludes the NBA Cup championship while checking the full calendar.
- Shooting keeps column headings in view. Absences distinguishes team-games from matched games. Method articles keep track of the section being read.
- Overlapping requests for the same season calendar share a pending read.

## 2.0.0 — 2026-12-10

- Tonight opens with the number of clear home rest gaps. Open a matchup to see each team's last ten days and the past results against home court. Teams, League and History use the same strip language across games and seasons.
- All screens share five tabs, Find and device-aware light and dark themes. Dates, teams, players, seasons and reports can be opened from shared links. Legacy page addresses carry their queries to the new screens.
- Studies brings together shooting by rest, shot value, completed playoff series, absences and NBA close-game reviews. Shot value compares two seasons. Officiating links to the underlying play assessments. The Playoffs study shows completed series results.
- How it's measured brings the source articles, win-total check and referee archive together. Data status reports coverage and refreshes, and About contains the engineering walkthrough and privacy notice.
- Long source names in method notes wrap on narrow screens with enlarged text. Includes the dependency updates merged after 1.7.1 (Next.js 16.5.1, Sentry 11.23, Playwright 1.65.2).

## 1.7.1 — 2026-12-03

- The footer no longer jumps on phones while a page loads: the main area is at least one screen tall, so the footer starts below the fold (CLS on /officiating at 375px goes from 0.30 to 0, /shooting from 0.06 to 0, Games · By Team from 0.19 to 0).
- The publication manifest no longer accepts the retired workload dataset.
- FRONTEND.md describes the one-team calendar.

## 1.7.0 — 2026-12-03

- Remove Who's been playing from the game explanation, along with its daily player-minutes publication (D-164).
- The Games · By Team calendar shows one team. Each date shows the opponent's logo and abbreviation, `@` for an away game, `*` for a neutral site (named when you select the date) and "No game" on an off day. The legend line and the second-team comparison are gone.

## 1.6.1 — 2026-12-03

- Who's been playing now appears for 2026–27 games. The daily player-minutes file keys games by their stored ID, which is `espn-<id>` this season, and the first publication was rejected for expecting the ten-digit NBA form.

## 1.6.0 — 2026-12-03

- Open an upcoming game on Games and see who has been playing. For each team, the four players with the most court time in its last five games, compared with the five before: appearances, minutes per appearance, the change, and each of the last ten games. Minutes show court exposure, not fatigue, and a game shows only while it is the team's next one.
- Player minutes now publish once a day from ESPN box scores alongside the other daily datasets.

## 1.5.0 — 2026-12-03

- Games · By Team opens with the team's next 14 Eastern dates as two rows of seven. Select a date to read the matchup, home or away, full days off and back-to-back or fourth-game-in-six-nights status. Pick one of the team's opponents in the window to see its schedule beneath, date by date. Pending NBA Cup fixtures keep their TBD state.
- Name each By Team opponent link from its visible text, so a speech-control user can say the abbreviation a phone prints. Screen readers still hear the full name and the date.

## 1.4.0 — 2026-11-26

- Browse daily league fatigue within one season on Schedule Edge. See each completed slate’s mean fatigue and game count, with verified All-Star breaks marked on the timeline.
- Player Shooting opens with at least 50 attempts in each rest group. Switch to All players to include smaller samples or apply a separate total-attempt filter.

## 1.3.19 — 2026-11-18

- Expand Season Report team records into one continuous table, with the collapse control below all teams. Collapsing returns focus and the reading position to the table.

## 1.3.18 — 2026-11-17

- Shorten the repository overview, link current methods and data status, and describe rest results against their venue baselines.

## 1.3.17 — 2026-11-17

- Handle canceled page cross-fades when a browser tab is hidden, while keeping navigation and genuine navigation-error reporting intact.

## 1.3.16 — 2026-11-16

- Align scores and rest advantage in Season Report's widest-gap rows, and fit its team records table on phones while preserving counts and screen-reader explanations.
- Keep table headings, player names and officiating badges readable across screen widths. Shooting's difference heading wraps on phones; Games hides city text when it would crowd the team name.
- Grade finished predictions in the daily update, warn when a successful daily run starts late, and enforce the shared release gate in CI.

## 1.3.15 — 2026-11-08

- Name the Games date buttons and match rows from their own content, so a speech-control user can say the visible day or team name. Screen readers hear the same names as before.
- Upgrade Playwright to 1.65 and axe-core to 4.14, and pnpm/action-setup to 6.1.1 in CI.

## 1.3.14 — 2026-11-08

- Run CI on Node 24, the runtime Vercel already uses, and drop two dependency overrides that no longer change any resolved version.
- Upgrade TypeScript to 6.0, Vitest to 5 and postgres.js to 4. The database correction tools now reject a connection without an explicit TCP host, user and database.

## 1.3.13 — 2026-11-08

- Open the Games board on the right game day on the two mornings the clocks change. The board now moves to the new day at 6 AM on the Eastern clock; it had moved at 5 AM in November and 7 AM in March.
- State a shot location's attempt count once in the Shot attempts view, and use the singular for one attempt or one game.
- Stop reporting Node's own process warnings to Sentry as errors. They were logged at every server cold start and made up the project's largest issue.
- Apply patch and minor dependency updates: Next.js 16.4.5, Sentry 11.11, Supabase JS 2.119, lucide-react 1.70, shadcn 4.23, Tailwind 4.3.5.

## 1.3.12 — 2026-11-06

- Join current-season players to their historical careers in Player Shooting by Rest, so opening a player in 2026-27 shows every season, not only the current one. A player joins when the name matches exactly one player seen in the last eight seasons; rookies and ambiguous names stay as one-season records, and career estimates still read historical seasons only.

## 1.3.11 — 2026-11-02

- Name unlabelled shot-map locations with fixed court-area rules shared across seasons. Preserve source-provided zone labels and keep display areas separate from model inputs.

## 1.3.10 — 2026-11-02

- Update Sentry's transitive glob dependency to clear the production dependency audit.
- Let unavailable Expected Shot Value model views open their explanation when selected, while preserving the season and return to observed shot attempts.
- Rename the Player Shooting by Rest comparison column to “eFG% Difference with Rest”.

## 1.3.9 — 2026-10-31

- Restore current-season observed shot collection from validated official NBA game pages, with explicit feed provenance and separate accounting for team attempts without coordinates. Preserve historical publications and unavailable model estimates.
- Show an unavailable-model guide for raw-only Expected eFG% and Model Difference links, and keep copied findings consistent with the displayed data.

## 1.3.8 — 2026-10-31

- Add a read-only release verification command for canonical deployment identity, CI, live database health and publication integrity. Report recorded source failures separately from verification errors.

## 1.3.7 — 2026-10-30

- Request ESPN scoreboards with the explicit game limit already used by Shooting, recovering date URLs that returned empty bodies. Keep invalid-response rejection, daily failure reporting and publication safeguards.

## 1.3.6 — 2026-10-30

- Record safe collection failure reasons in staged candidates and GitHub Actions summaries, including Shot Value timeouts, HTTP failures, empty responses and rejected data. Preserve publication statuses, retry budgets and last-good snapshots.

## 1.3.5 — 2026-10-30

- Include stored event identity and tip time in daily score synchronization so guarded future tip corrections can run.
- Reuse validated ESPN scoreboards within one daily invocation. Retry failed dates and incomplete snapshots without using older runs' data.
- Skip context UPDATEs when their effective values are unchanged, preserving overtime, timestamp and neutral-site semantics.
- Overlap Data Status publication reads with its sequential database checks, and calculate historical coverage with a compact SQL aggregate over the existing population.

## 1.3.4 — 2026-10-30

- Update the pinned Python setup Action and install only the Chromium headless shell used by the browser gate. Preserve all release checks and data publication schedules.
- Document the measured ESPN/hoopR shot-source comparison and its unresolved accounting and coordinate differences. Keep the production shot source unchanged.

## 1.3.3 — 2026-10-30

- Open Expected Shot Value on the current season, with its unavailable-data guide when no shot grid is published. Keep explicitly selected historical seasons and map views.
- Remove technical refresh-check notices from the shot chart. Format visible publication times in Eastern time to the minute; keep operational diagnostics on Data Status.
- Use validated Shooting publications for the homepage's player coverage.
- Reconcile confirmed upcoming tip-time changes under the existing fixture locks, invalidate affected fatigue and open predictions together, and recover them through the locked scorer. Include tomorrow's fixtures in score polling.

## 1.3.2 — 2026-10-26

- Retry Shooting collection and validation within a bounded time budget. Keep the twice-daily automatic recalculation schedule.
- Fail the data workflow when this run's Shooting update is not actually published, while preserving the last good data and allowing other datasets to advance. Verify the remote manifest and immutable blob after publication.

## 1.3.1 — 2026-10-26

- Keep current-season shooting updates running when ESPN reports unavailable player minutes as `--`. Preserve uncertain participation and missing duration instead of rejecting every game or inventing a rest classification.

## 1.3.0 — 2026-10-26

- Show regular-season records entering each matchup beside the team names. Future games use completed results available now; historical games keep their own cutoff.
- Mark overtime results as FINAL/OT or FINAL/2OT on Games, game details and team schedules, using the finished game's stored overtime count.
- Withhold Cup-dependent rest, travel and fatigue estimates while schedule inputs are incomplete or stored outputs disagree with complete inputs. Keep confirmed fixtures, scores and records visible, with one pending explanation.
- Resolve the 2026 Cup final at Hinkle Fieldhouse as a neutral physical game. Published model coefficients and stored game data are unchanged (D-146).

## 1.2.10 — 2026-10-26

- Show every date within the published regular season on the Games calendar, including days with no games, and stop navigation at the season boundaries.
- Explain known off days, including Election Day, holidays, the All-Star break and the NBA Cup Championship. Distinguish pending Cup matchups from a confirmed zero-game slate.
- Keep unavailable rest metrics as dashes on empty dates (D-145).

## 1.2.9 — 2026-10-26

- Write rates first with "wins / games" beneath them in the Rest Advantage method tables and the Schedule Edge market check.
- Colour the clear better/worse comparisons on the method pages green and red: Rest Advantage's gap columns, the Playoff calibration verdict, and the model's accuracy by round against the home-court rule.
- Show a dash for a missing Time Zones strength edge instead of zero, sign the Playoff record edge, and print the Availability coefficient change as a negative shrink. Figures are unchanged (D-144).

## 1.2.8 — 2026-10-26

- Take the hand-typed game counts out of the Data and limits page and the 2019-20 Season Report note, describing the exclusions by their dates instead. The Rest Advantage method page now computes the gap between the home and road baselines (19.8 points) instead of saying "twenty". Figures are unchanged.

## 1.2.7 — 2026-10-26

- Write rates first and counts as "wins / games" in Season Report's team records and Home Court's season data, with the count under the rate in one cell. Home Court's table drops from six columns to four.
- Show a dash for a group with no games, with one line under the table explaining it, instead of words in the cell. Figures are unchanged (D-143).

## 1.2.6 — 2026-10-25

- Inspect charts on the chart itself, with values in a fixed panel beside it instead of a floating tooltip. Model Results' gap-size, era and home-win charts, Availability and Schedule's weekly fatigue now take hover, tap, ← → and Home/End on the chart.
- Move across Shot Quality courts with the arrow keys in place of the location slider. Figures are unchanged (D-142).

## 1.2.5 — 2026-10-24

- Put Shooting's rested-minus-no-rest difference beside the player as "With rest", with eFG% and shots grouped under each rest state. Sort by the difference by default.
- Shade differences on fixed bands that mean the same size in every season. A difference stays grey until both rest groups have 50 shots, and the short count is marked.
- Fold the zero-rest workload table into the shots sort and shorten the current-season coverage note to one line. Figures, groups and career estimates are unchanged (D-141).

## 1.2.4 — 2026-10-24

- Use one green/red pair for better or worse than a baseline on Shooting, Model Results and Season Report. Rose and teal stay reserved for fatigued and rested teams. Figures are unchanged (D-140).

## 1.2.3 — 2026-10-24

- Draw the season-to-date point hollow on Home Court, with its game count, and keep it out of the axis range and the season lines so a few games cannot stretch the scale. Officiating outlines its season-to-date bar and prints the reviewed-game count.
- Sign the Availability effects by direction: home court is positive and green, and the conditions that lower the margin are negative. The estimates are unchanged (D-139).

## 1.2.2 — 2026-10-23

- Give Shooting separate sortable attempt and eFG% columns for each rest group, one header row, and pinned player names while the table scrolls on phones. Show zero attempts explicitly and keep unavailable rates as dashes.
- Label the rested group “2+ days rest” and keep its exact interval and long-absence filter in Methods. The underlying groups, observations and career estimates are unchanged.

## 1.2.1 — 2026-10-23

- Replace the Officiating report’s self-navigation link with “Copy report link”. Copy the full filtered report URL, announce success, and offer selectable text when clipboard access fails.

## 1.2.0 — 2026-10-23

- Publish current-season observations as soon as each module has validated data; remove the shared ten-game and descriptive hundred-game holds.
- Show denominators, missing cohorts, Wilson win-rate intervals and corrected weighted eFG sampling variation. Keep current ESPN players separate from historical career estimates.
- Publish daily content-addressed snapshots independently of application releases, with per-module failure retention and checked source coverage.
- Open the first current-season L2M reports, expose raw shot maps independently of model availability, and keep historical studies and completed-season findings scoped to their evidence.

## 1.1.6 — 2026-10-23

- Step the phone Games date arrows one day at a time instead of one week. The Sunday-to-Saturday
  strip follows the selected date, so a step past Saturday shows the next week (D-78 amendment).

## 1.1.5 — 2026-10-22

- Keep Games dates and shared URLs consistent during same-page navigation; bound calendar
  loading and release cancelled navigation state immediately.
- Apply Officiating filters immediately and keep the last loaded team schedule visible when
  a background refresh fails, with a retry action.
- Refuse ambiguous historical seed matches and existing fixture/result changes. Insert missing
  games atomically; reject incomplete upcoming schedules and create missing cache directories.
- Preserve published figures, model coefficients and database schema. No production seeder run
  is part of this release. The full code/performance review is in the dated review report.

## 1.1.4 — 2026-10-21

- Open the daily update on ESPN's published regular-season dates, three days either side,
  instead of the NBA schedule file that answers 403. October through April remains the
  fallback, and the provider probe now fails when the gate falls back.
- Document the deploy on or after October 1 that adds the new season to season lists.

## 1.1.3 — 2026-10-21

- Fix the Season Report verdict at band edges, the body-clock daylight-saving date, a blank
  ESPN final overwriting a stored score, the Schedule Edge per-game average and impossible
  game dates or ids reaching the database (#205, #206).
- Run the historical correction suites in CI, isolate per-row score-sync failures and split
  the officiating refresh into read-only collect and write-only propose steps.
- Ship Officiating totals with the page and load one season's games on demand; load the live
  score client only when needed, resize team logos to 72px and compile out unused Sentry code
  (#207).
- No published figure, fatigue coefficient or applied database schema changes; `drizzle/0013`
  and `drizzle/0014` are written for the owner to apply.

## 1.1.2 — 2026-10-21

- Align upcoming large rest edges on phones into equal-width rows with the full date
  on the left, matchup centered and a consistent rest-advantage badge on the right.
- Remove repeated PROJ labels from this strip; preserve game selection and refresh behavior.

## 1.1.1 — 2026-10-21

- Make Explore study cards fit their content on phones, with tighter spacing, a short
  introduction and concise descriptions for Playoff Rest, Shot Value, Officiating and Model Results.
- Preserve desktop cards, study order and destinations, and Research & sources links.

## 1.1.0 — 2026-10-21

- Put complete matchups and schedule rankings earlier on phones; simplify Shooting to
  a four-column rest comparison with player search and expandable advanced filters.
- Default result studies to their latest usable published season across desktop and mobile;
  keep an explicit new-season selection in Awaiting until its own results are ready.
- Link Home Court season selection to its graph and raw 5+ comparison, add explicit
  game browsing from chart selections and annual Availability readouts, and compare
  shot models on one court while retaining the selected location.
- Clarify all Behind the Data method pages, preserve per-input playoff signs, explain
  projected-fatigue and Worth boundaries accurately, and fit formulas/tables on narrow phones.
- Bundle licensed UI fonts locally to remove intermittent build-time font downloads while
  preserving extended player-name glyphs.
- Preserve published figures, fatigue coefficients, database schema and historical predictions.

## 1.0.12 — 2026-10-20

- Keep season labels, "5+ points" and win/game counts whole at phone widths on Season
  Report, Availability, the board guide and Home Court; reword the chart's key help.
- Refresh browser specs that expected an empty Shooting default to have players, copy
  replaced in v1.0.6 and later, or classic scrollbars. No published figure changes.

## 1.0.11 — 2026-10-20

- Read Season Report's other-seasons rested-home rate beside those seasons' home win rate,
  and state Schedule Edge method tiles in points against the home baseline.
- Rename workload columns to MILEAGE and TIME ZONES, show playoff sweeps as "swept 4–0",
  label the zero-rest GAMES column as a season total, and count the referee foul-share
  table's own chance cells. No published figure changes.

## 1.0.10 — 2026-10-20

- Count the social card's backtest seasons from the measured sample, not the season list
  that adds the upcoming season on 1 October.
- Correct stale and misleading copy: missed playoff picks, the non-model entry-rest column,
  the Availability trend's first season, overtime coverage, methods history, Data Status
  scope, the ALT legend and the board's ET check time.
- Correct post-v1.0.9 repository documentation and refresh the Availability input hash;
  no published figure changes.

## 1.0.9 — 2026-10-20

- Reject stale or failed local research exports before dependent analyses; bind successful
  inputs to the complete arena dependency closure and exact player/team cache inventory.
- Preserve prior research outputs and audit receipts while validating current intermediates
  against the accepted arena correction, without refitting or changing publications.

## 1.0.8 — 2026-10-20

- Resolve historical arena moves and individually sourced alternate homes while preserving
  arena-to-arena Mileage, ratified coefficients and graded prediction history.
- Include all five canonical shooting aliases; correct Data Status coverage, referee
  source dates, the L2M canonical link and two historical conference metadata cells.
- Make prediction verification preservation-aware and the legacy reset command report-only.
- Render methods-page ablation rates from generated facts and fix team-logo fallback
  text contrast while preserving official fills.
- Recalculate dependent publications from the reviewed local correction; production
  application uses the owner-approved manifest and retains exact before/after evidence.

## 1.0.7 — 2026-10-20

- Confirm the remaining historical overtime source gap with retained NBA box scores
  and reviewed supporting records; correct 346 game inputs while preserving exact
  multi-overtime counts and earlier fixture corrections.
- Recalculate fatigue and dependent win-rate, schedule and methodology publications
  with the existing coefficients. Preserve resolved predictions and playoff records.
- Clarify that the playoff coefficient table is a separate regularized interpretation
  fit, while displayed series probabilities use unregularized fits.

## 1.0.6 — 2026-10-20

- Restore the homepage large-rest-gap comparison to all eligible completed regular
  seasons, with the home baseline, sample counts and period covering the same history.
- Audit every Behind the Data topic and the referee archive; correct stale coverage,
  cohort, travel, evaluation, uncertainty and formula descriptions against current producers.

## 1.0.5 — 2026-10-20

- Use an unpipelined node-postgres application pool for Supabase transaction pooling,
  avoiding the session-client limit across concurrent Vercel workers.
- Preserve atomic refresh/status writes, transaction-local timeouts and API row shapes;
  recover the pool after failed transaction starts and interrupted connections.
- Support CA-verified database TLS through `DATABASE_SSL_CA` and document the required
  serverless transaction-pool connection settings.

## 1.0.4 — 2026-10-20

- Calculate Player Shooting rest and workload from confirmed competitive appearances
  before selecting regular-season shooting results, including played zero-shot games.
- Add source-evidenced Cup appearances and historical game-ID aliases; keep the raw
  shooting outcome cohort, comparison thresholds and career estimation protocol.
- Restore five omitted regular fixtures to Availability's source joins and guard
  against silently shortened team/player history windows.
- Distinguish unknown participation from absence and unknown minutes from zero;
  withhold only affected comparisons and publish source-coverage metadata.
- Carry exact integer shooting numerators into season/career displays to prevent
  intermediate-rounding disagreements, retaining legacy payload compatibility.
- Correct one primary-confirmed historical player team assignment without changing
  shot totals or the stored game score.
- Regenerate the player/career and Availability studies together, with clearer
  methodology describing their different history scopes. Annual absence rates retain
  missing-season gaps and sample counts, without an unsupported league-wide trend claim.


## 1.0.3 — 2026-10-20

- Correct current home/away streak resets and use actual arena endpoints for
  alternate homes, temporary venues and accepted historical exceptions.
- Backfill confirmed overtime, neutral-site and postseason metadata corrections,
  plus revised upcoming tip times, through a controlled all-season recalculation.
- Restore missing Cup-final/play-in workload context and the bounded 2020 restart’s
  campus geography while preserving regular-season publication rules.
- Refresh analysis caches when underlying fatigue or venue inputs change.
- Correct known Japan, date-line and historical daylight-saving inputs while
  retaining ratified fatigue coefficients.
- Regenerate affected win-rate evidence and dependent analytics together; keep
  resolved historical prediction records intact.
- Correct stale playoff inputs under a new data revision, preserving previous model outputs.
- Deliver a guarded maintenance cutover, full-domain change checks and tested conditional rollback.

Released in PR #182 at `0f30d34594e7abb50e9881fff25315ab6208f1a2`. The exact
Vercel deployment `dpl_AB8Fc1sBfoHNptroC9Z8jDW6kM8c` is verified on fullcourt.fyi;
12 API checks match the corrected local data, and scheduled writers are restored.

## 1.0.2 — 2026-10-19

- Home-court history uses direct hover, tap and keyboard season inspection, with the
  large-gap toggle retained and the duplicate season dropdown removed.
- Model Results adds a game-weighted five-season home win-rate average beside annual
  results, replacing the flat historical-average line and its confusing caption.
- Playoff series lead with the historical model pick; the fit using known results is
  available inside details with its retrospective limits explained.
- Season Report adds a league-centered color key and plain labels to team home/rest
  gaps. Team differences are calculated from wins and games before rounding.

## 1.0.1 — 2026-10-19

Player Shooting now opens the current season and shows “Awaiting results” when
that edition is unavailable. It no longer automatically displays the previous
season’s player table beneath a current-season notice. Earlier publications remain
available through the season selector and previous-results link. Current-season
readiness and pooled-career safeguards remain in place.

## 1.0.0 — 2026-10-19

FullCourt officially released on October 19, 2026, by owner decision. This is the
baseline for subsequent versioned releases at https://fullcourt.fyi.

The release includes Games, Season Report, Schedule Edge, Home-court history,
Player Shooting by Rest, Expected Shot Value, Playoff Rest, Availability Cost,
Officiating, and source/methodology pages. It includes the recent-ten-season
homepage comparison, optional large-rest-gap history, and publication-aware
season-data guides.

The product baseline is production commit `114617dc91927382c804a40aff0a54d81461476a`
(PRs #177 and #178). The `v1.0.0` tag identifies that baseline plus its version and
release records. Release designation does not close outstanding operational
checks: first completed-slate verification, physical-device testing, new-season
source publication, canonical game-ID reconciliation, or later schedule additions.

## Versioning from this release

For each subsequent production release, increment `package.json` and add a dated
entry here. Use patch versions for fixes, minor versions for backward-compatible
features, and major versions for breaking changes. Create a matching immutable
`vX.Y.Z` Git tag and GitHub release on the verified release commit. Never move a
published version tag to include later work.
