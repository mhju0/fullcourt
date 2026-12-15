# API reference

Read routes are defined in `src/app/api/`. `src/lib/api-route.ts` validates inputs with Zod,
formats the `{ data, error }` envelope, and applies explicit cache policies. Response types live
in `src/types/index.ts`; Season Report also uses its domain module types. Those definitions
are authoritative for individual fields, optional values, and units.

## Read endpoints

| GET endpoint | Input | Result | Cache policy |
| --- | --- | --- | --- |
| `/api/games/[date]` | Path date in `YYYY-MM-DD` form, interpreted as Eastern calendar date | Regular-season, regime-filtered (`publishableGames()`) games for that date: teams, scores, stored fatigue scores plus schedule-density flags (`is3In4`, `is4In6`, `gamesInLast30Days`) computed live from the schedule, and `projectedFatigue`; each game carries `tipOffEt` (clock string), `tipOffUtc` (ISO instant), per-team `seasonOpeners` from the regular-season schedule, `neutralCity` (null unless the game is at a neutral site, where the host is scored as a road team), and `recentDays` for the week strip: per side, each game in the 7 days before (`date`, `opponent` abbreviation, `home`, `neutralCity`, `miles` flown into it by the fatigue model's leg rule, `played`, `overtime` for a final that went to overtime) and `tonightMiles`, read from the physical schedule like the density flags | No explicit edge-cache policy |
| `/api/games/dates` | Required browsable `season`; optional integer `month` 1–12 | Date index for Games: per date, `gameCount` (publishable games) and `clearHomeRested`, the games the board marks (`restEdgeSize`: `isCalledSide` and a gap of 3 or more), from the same rest advantage the board shows | `inSeason` |
| `/api/games/team` | Required browsable `season`; required `team`, one of the thirty current abbreviations (case-insensitive) | One team's regular-season games (`publishableGames()`), in slate order, from that team's side: opponent, home/away/neutral, the team's and opponent's scores, `tipOffEt`, `tipOffUtc`, `projectedFatigue`, and the home-relative `restAdvantage` the board shows (D-99) | `seasonCachePolicy(season)` |
| `/api/games/upcoming` | Optional browsable `season`, nonnegative `minRA`, integer `limit` 3–30, `order=strongest|soonest` | Called games only (rested team at home, `isCalledSide`) that have an open prediction, are not final and have not tipped off. Rested visitors never appear | `CACHE.inSeason` |
| `/api/game/[id]` | Positive integer database ID | Game and contextual detail; 404 if absent | No explicit edge-cache policy |
| `/api/analysis` | Optional nonnegative `seasonMinRA` (no published page sends it since D-102) | Historical backtest, per-season home counts, venue baselines, evidence dates and completion state. `gapRanges` splits the called games into small 0.5–3, medium 3–5 and large 5+, each game in one range; `eras` groups complete seasons in fives, each with its own home win rate and the same three ranges (D-102). `thresholds` retains cumulative 3+ and 5+ rates. `seasonMinRA` narrows the rested-home annual rows only; top-level baselines and threshold buckets keep their full historical population. The homepage separately pools all completed eligible seasons (D-127) and shows current-season observations separately. The Games guide links to Model Results for historical comparisons | `inSeason` (the population includes current finals) |
| `/api/home-court` | None | Annual home-court study evidence. Each `seasonWinRates` row retains the ordinary home/rested-home fields and adds `largeRestGap: { games, restedTeamWins, winPct }` for the rested home team at 5+. Both groups derive from one eligible-game snapshot and completion set. Zero large-gap games means zero counts and `winPct: null`, not 0%. Large-gap percentages use raw wins/counts; the optional chart view retains the actual counts and a general sample-size note (D-114 amendment) | `inSeason`, with stamped origin cache |
| `/api/games/search` | Optional `season`, 2–3 letter uppercase `team`, nonnegative `minRA`, `gap` (`small`, `medium`, `large`), `side` (`home`, `away`, `either`), `result` (`all`, `correct`, `incorrect`), `page`, `limit` | Paginated historical game evidence. Without `side` both venues are returned, rested visitors included, although the model does not call those games; any `side` drops neutral-site games, and `home` is exactly the called games. `gap` keeps one disjoint range on the rounded gap (D-102). `correct` / `incorrect` mean the rested team won / lost, not that a call was right; page defaults to 1, limit to 20 and caps at 100 | `inSeason` |
| `/api/season-report` | Optional browsable `season` | Completed results, team records, notable games, and schedule/workload data with source-basis labels | `inSeason` |
| `/api/season-report-publication` | No parameters | Ordered seasons with a published valid final and both fatigue sides; result-page discovery only | `inSeason` |
| `/api/season-readiness` | Required browsable `season` | `{ season, ready, expectedAfterDate }`; operational current-season availability, independent of fatigue evidence and publication coverage | `inSeason` |
| `/api/schedule-disparity` | Optional rankable `season` | Relative team schedule measures and pricing; separate fixture coverage and unsettled-result status | Current/upcoming: `inSeason`; historical: `historical` |
| `/api/playoffs` | Optional `season` | Bracket, series, stored prediction records, and latest published season. No page reads it since D-175; kept read-only by owner decision (D-183) | `inSeason` |
| `/api/officiating/[season]` | Path `season` with published L2M reports; optional pinned `publication` hash | That season's reviewed games from the validated daily publication, with bundled fallback. `/officiating` carries every season's totals and fetches only the selected season's list. 400 for a season with no reports; 404 for a missing pinned publication | `inSeason` |
| `/api/shot-quality` | Optional `season`; optional `model` (`gbm-v1`, `baseline-zone-v1`) | Validated daily observed grids or historical database surfaces, display-model hint, publication health, and latest published season | `inSeason` |

Shared numeric rest-advantage parameters default to zero. Season validation uses the calendar
helpers in `src/lib/nba-season.ts`; browsable seasons include a released-but-unplayed season
when allowed by that helper. Schedule Edge applies its own rankable-season exclusions.
`CACHE.inSeason` and `CACHE.historical` define exact TTLs in source; the names do not mean that
all returned games have been played.

Without an explicit season, `/api/playoffs` and Expected Shot Value resolve their latest usable
publication from database records. They do not advance to an empty research season merely
because the calendar changed. A valid explicit season remains authoritative, including an
empty result; a failed publication lookup remains an error. See [season rollover](SEASON_ROLLOVER.md).
The Expected Shot Value page explicitly requests the current display season on initial entry,
so its unavailable-data guide can appear even when the API's latest publication is historical.

Games and upcoming-game endpoints are read fresh instead of from a long-lived edge snapshot, so an
authoritative fetch can show a stored final score. No in-game score is stored. A game normally
moves from `scheduled` to `final`; explicit `postponed` and `cancelled` values suppress clock-based
LIVE/PENDING and scores. Legacy `live` remains readable. Unknown feed states do not reopen holds.
Upcoming picks require scheduled pre-tip games and a complete fatigue pair. Heavy domain reads also use the stamped server cache, including coalesced
in-flight requests and absolute loader-start maximum ages. Season stamps include fixture lifecycle
and derived-fatigue content so holds, missing pairs and recovery cannot reuse the old origin cache.
The default upcoming response
retains its date ordering; `limit` selects strongest absolute rest gaps after tip filtering,
with date and game ID ties. Each candidate includes nullable `tipOffUtc` for client clock filtering.
Current/upcoming origin max age is 300 seconds, historical 3,600 seconds. CDN policies add
60+60 seconds (current) or 3,600+300 seconds (historical TTL+SWR) separately; provider/query
failures and an already-open client can extend observed staleness. Do not infer an endpoint's cache semantics from the page's navigation group.

## Response semantics

Games and game-detail responses include the finished game's `overtimePeriods` and `records`
with home/away regular-season wins and losses entering that game. A future target uses only
already completed results; the aggregate excludes Cup finals and postseason and is independent
of fatigue publication exclusions. Older cached payloads may omit these additions.

The 2026-27 Cup readiness check can return `cupSchedulePending: { home, away }`. A pending
side's fatigue is null and either pending side makes the paired rest advantage null. A single
snapshot supplies the physical schedule and stored fatigue used to check completeness and
output agreement; the scorer's coefficients are unchanged. This state is separate from the
general `projectedFatigue` flag. Team schedules include `overtimePeriods` and a paired
`cupSchedulePending` boolean. Upcoming edge picks omit pending matchups.

A failed query is an error, not an empty successful dataset. Missing fatigue stays null and must
not rank as zero. Before completed data exists, Season Report can return schedule-based workload
while result-derived fields remain empty; the fatigue calendar remains completed-game evidence.
The UI gives schedule workload to Schedule Edge, despite sharing this server response.

Unfiltered analysis retains a season's home baseline even when no rested-home games qualify.
Each season's `isComplete` is false while a published game remains unfinished; this describes
the recorded schedule, not independent proof that the league dataset is exhaustive. Pending
season state participates in the historical cache stamp. Reads remain sequential.

Season Report returns `homeRate` from the same eligible finals before rest filtering, so its
selected-season baseline does not depend on the all-history endpoint. Its `seasonComplete`
field describes the recorded season rows. Observed rates are available from the first eligible
game with numerator/denominator and Wilson interval bounds; zero eligible games have no rate.
The additive `days` field lists the measured ET slate dates in chronological order, with each
date's completed-game count and mean of both fatigue scores. It uses the same eligible finals as
`weeks`, which retains its published shape and aggregation. Dates with no eligible game are absent.
`availableFinalGames` and `missingFatigueGames` distinguish source results from analytical coverage. Versioned query URLs on the new displays
avoid consuming older edge-cached response shapes during deployment.

The rest-advantage headline counts `isCalledSide()` games (rested home teams) against venue
baselines. Rested visitors are reported separately. Game dates use America/New_York, and
published regular-season reads obey `publishableGames()`.

## Artifact-backed surfaces

Shooting merges validated daily observations with `public/data/player-rest.json`; Availability
uses pinned generated facts; the historical referee archive uses committed referee artifacts.
Officiating loads validated daily publications with `src/data/officiating.json` as its bundled
fallback. Daily report expansions use the matching pinned `/api/officiating/report` publication;
bundled reports retain their `/data/officiating/<season>/<report>.json` detail paths.
These publications do not query the application database. `/referees` redirects to
`/officiating`; the old analysis lives at `/behind-the-data/referees#archive`.

## Operational endpoints

`GET /api/health` executes `select 1` and returns its own shape, outside the data/error envelope:
`{ status: "ok", db: "up", timestamp }` with HTTP 200, or `error`/`down` with HTTP 503. It does
not verify source freshness, row coverage, or scheduled ingest.

The human-readable `/data-status` page presents coverage and available refresh evidence.
Unknown producer refresh times remain unknown; a successful database check is not a publication
timestamp. The footer links to this page while the machine probe retains its existing contract.

`GET /api/cron/update` is an authenticated write operation despite its HTTP method. It requires
the configured cron secret and updates recent scores/status from ESPN. Never use it as a
read-only health probe. Its implementation owns authorization, time windows, timeout, and
stored-final reconciliation rules. See [Data pipeline](DATA_PIPELINE.md) and
[live-season verification](LAUNCH_DAY.md).

### Quiet season availability

`/api/season-readiness` remains a compatibility/diagnostic endpoint; it no longer controls
result-tab publication. Each page follows its own observation and artifact availability.
See [publication policy](EARLY_SEASON_PUBLICATION.md). `/api/player-rest` overlays verified
current ESPN observations on historical NBA rows without merging identities by name.
Officiating game lists pin their content-addressed publication hash; `/api/officiating/report`
serves the matching detail. Source check failures preserve fallback data with its actual dates.

The Games strip requests `/api/games/upcoming?minRA=5&order=soonest&limit=6` and displays
the earliest three unstarted fixtures. `soonest` sorts the full qualifying set before limit.
Known tip-offs sort before unknown times on the same ET date; game IDs break equal tips.
The default bounded API result retains strongest-first behavior for existing callers.

Shot Value responses also include `previousPublishedSeason`, the latest usable publication
strictly below `latestPublishedSeason`, or null. The field is optional for older cached
responses. Clients never guess an earlier edition or link back to held current results.
