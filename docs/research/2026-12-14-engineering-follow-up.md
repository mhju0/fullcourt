# Engineering follow-up, 2026-12-14

Nine items left open after 2.1.1. Every figure below was read on 2026-12-14 from production
(`pg_stat_statements`, response headers), GitHub Actions run data, or a disposable local
PostgreSQL 18. Nothing here was applied to the production database.

| Item | Result | Where |
|---|---|---|
| SQL profiling | Done. One index worth testing; the largest cost is a design question, not an index. | [below](#sql-profiling) |
| Timeout protection | Six more reads capped at 20 s. The cap added 0 to 27 ms to an uncached request. | #324, #326, D-191 |
| Provider failures | Cause named and made observable; one retry added. | #320, D-192 |
| Accessibility and mobile | Emulated-phone audit run; three defects fixed, one left open. No real device. | #323, [below](#accessibility-and-mobile) |
| Unused code | Eight modules and one dependency removed. | #321 |
| Schedule batching | About 1,300 round trips per season became 7. | #322 |
| Caching | One ineffective directive removed; the rest work. | #325, [below](#caching) |
| PostgreSQL image | Pinned by digest, with a test. | #319 |
| CI performance | Wall-clock down 37%; runner time up 15%; billed minutes are zero. | [below](#ci-performance) |

## SQL profiling

Source: `extensions.pg_stat_statements` on production (PostgreSQL 17.6), the Supabase performance
advisor, and `EXPLAIN (ANALYZE, BUFFERS)` on two read queries. The statistics have no recorded
reset time, so call counts cover an unknown window.

### Where the time goes

| Query | Calls | Mean | Worst | Total |
|---|---|---|---|---|
| Completed-games freshness fingerprint (`readCompletedInputFingerprint`) | 19,408 | 801 ms | 10.2 s | 15,539 s |
| Supabase Realtime change polling (`realtime.list_changes`) | 1,880,316 | 5 ms | 14.1 s | 9,815 s |
| Completed games with latest fatigue (`getCompletedGamesWithFatigue`) | 11,116 | 524 ms | 11.9 s | 5,824 s |
| Upcoming board (`getUpcomingGamesWithRA`, four statement shapes) | 10,154 | 450–750 ms | 11.6 s | 5,783 s |
| Schedule Edge season read | 12,108 | 196–252 ms | 8.1 s | 2,216 s |
| `SELECT name FROM pg_timezone_names` (Supabase dashboard and PostgREST) | 1,723 | 715 ms | 6.5 s | 1,232 s |

Three things follow.

1. **The fingerprint is the largest cost and no index can help it.** It hashes every completed
   game and every fatigue row to decide whether a cached answer is still fresh. The plan is two
   sequential scans of `games` and one of `fatigue_scores` (5,887 buffers, 1.9 s when measured).
   It reads the whole history by design. The only way to make it cheaper is to run it less often
   or to fingerprint something smaller, such as a per-table revision counter. That changes the
   freshness contract, so it is an owner decision and was not changed.
2. **Realtime polling is the second-largest cost.** The browser subscribes to live score changes
   through `useLiveGames`. Whether that feature earns 1.88 million polls is a product question.
3. **The remaining heavy reads scan the whole fatigue table to find the latest row per side.**
   This is the one place an index helps.

### Index worth testing

Every "latest fatigue per game and team" subquery orders by
`(game_id, team_id, computed_at DESC, id DESC)`. The existing
`fatigue_scores_game_team_computed_idx` stops at `computed_at`, so PostgreSQL walks
`fatigue_scores_game_id_idx`, fetches every heap row and sorts: 48,128 buffers per side, 97,356
for the query, on a table of 103,460 rows.

On a local PostgreSQL 18 table of the same shape and row count, in random physical order:

| | Plan for each side | Buffers | Time |
|---|---|---|---|
| Before | Index Scan on `game_id` + Incremental Sort | 199,493 | 238 ms |
| After | Index Only Scan, 0 heap fetches, no sort | 1,886 | 106 ms |

The index-only scan also held with the app's twelve-column subquery when the outer query reads
only `score`. Queries that read other fatigue columns still lose the sort but keep heap fetches.

This is local evidence on synthetic rows, not a production measurement. SQL for the Supabase SQL
editor, to be run by the owner. Run the three statements one at a time: `create index concurrently`
and `vacuum` both fail inside a transaction, and the editor wraps a multi-statement run in one.

```sql
-- Build without blocking writes. Run outside a transaction.
create index concurrently if not exists fatigue_scores_latest_idx
  on public.fatigue_scores (game_id, team_id, computed_at desc, id desc)
  include (score);

-- Index-only scans need a current visibility map.
vacuum (analyze) public.fatigue_scores;

-- Check: the plan should show "Index Only Scan using fatigue_scores_latest_idx".
explain (analyze, buffers)
select g.id, h.score
from public.games g
join (select distinct on (game_id, team_id) game_id, team_id, score
      from public.fatigue_scores
      order by game_id, team_id, computed_at desc, id desc) h
  on h.game_id = g.id and h.team_id = g.home_team_id
where g.status = 'final';
```

If the plan changes as expected, `fatigue_scores_game_team_computed_idx` (11 MB) becomes a strict
prefix of the new index and can be dropped in a later step. Do not drop
`fatigue_scores_game_id_idx` until `pg_stat_user_indexes` shows it idle.

Applied the same day. The index was built and the check query became an index-only scan (0 heap
fetches, 1,747 buffers, 116 ms); no production baseline was taken first.
`fatigue_scores_game_team_computed_idx` was then dropped, after the new index showed 8,419 scans
and the old one none since the build. `fatigue_scores_game_id_idx` stays: it is still scanned.

### Smaller findings

- **Two indexes duplicate a prefix of another index** and are nearly unused: `shot_grid_season_idx`
  (36 scans, 6.6 MB; covered by `shot_grid_season_team_idx`) and `shot_value_surface_season_idx`
  (3 scans, 736 kB; covered by `shot_value_surface_season_model_idx`). Dropping them saves write
  cost on the two largest tables. Low value; owner's call.
- **Advisor, six unindexed foreign keys** on `playoff_series`, `playoff_series_predictions` and
  `predictions` team columns. No query in `pg_stat_statements` filters on them. No action.
- **Advisor, row-level-security warnings** (per-row `auth` calls in "Allow service role all", and
  two permissive `SELECT` policies per table). The app connects as `postgres`, which bypasses RLS,
  so these affect only `anon` access through the Data API. Remediation:
  [auth_rls_initplan](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan),
  [multiple_permissive_policies](https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies).
- A `shot_grid`/`shot_value_surface` `EXISTS` query (709 calls, 14.9 s worst) no longer exists in
  the source; its statistics are history.

## Accessibility and mobile

What was run: `e2e/accessibility.spec.ts`, `layout.spec.ts`, `answer-first.spec.ts` and
`shell.spec.ts` against https://fullcourt.fyi with `playwright.mobile-audit.config.ts`, on emulated
iPhone 15 (WebKit 27.2) and Pixel 7 (Chromium). 476 tests per device: axe in both themes at phone
and desktop widths on all 24 routes, 44 px targets, 320 px at 200% text, reduced motion, clipped
text and unbroken figures.

| Device | Production before: passed / failed | #323 preview: passed / failed / skipped |
|---|---|---|
| iPhone 15, WebKit | 441 / 35 | 471 / 2 / 3 |
| Pixel 7, Chromium | 450 / 26 | 474 / 0 / 2 |

The two failures left are the WebKit figure breaks listed below. The skips are checks that cannot
apply to the device.

Product defects found, all fixed in #323:

- **Sideways scroll at 200% text.** At 320 px with 200% text, `/` scrolled 13 px sideways on both
  devices (WCAG 1.4.10). The selected matchup's headline could not break "Sacramento". It depends
  on the night's slate, which is why earlier runs passed.
- **Selects 24 px tall in WebKit.** Eleven filters on `/teams`, `/league`, `/shooting`,
  `/shot-value` and `/officiating` measured 24 px instead of 44. WebKit sizes a native select from
  `height` and ignores `min-height`.
- **Find lost focus on Escape in WebKit.** Safari does not focus a button on click, so closing Find
  returned focus to the page instead of the Find button.

Found and left open:

- **Two figures break across lines in WebKit only**: "1985-86." on `/game` at 320 px and
  "59.9 %" on `/behind-the-data/rest-advantage` at 390 px. Chromium keeps both whole at the same
  widths.

Not defects, fixed in the spec by #323:

- **24 failures per device were the spec's desktop assumption**: `shell.spec.ts` expected the tab
  label "Does rest matter?", and phones show the designed short label "History". The spec now
  expects the short labels under 640 px.
- **Two hover tests failed on both devices** because touch has no hover. They skip on touch.
- **"The first Tab lands on a skip link" failed on WebKit** because Safari does not Tab to links
  unless the user turns that on. The link is present and works. The test skips on WebKit.

The WebKit build is the macOS port driven with iPhone settings. It shares the engine with iOS
Safari, but iOS draws some form controls differently, so the select finding is confirmed for
WebKit and unconfirmed on a real iPhone.

Not done, and not claimed: any physical phone, VoiceOver, TalkBack, real touch scrolling, or
Safari's toolbar and input-zoom behavior. Emulation shares the engine, not the device. The
human checks in [UI/UX verification](../UIUX_CHECKLIST.md) stay open.

## Caching

Production response headers, three requests per route:

| Route | Directive | Served | Verdict |
|---|---|---|---|
| `/officiating` | `revalidate = 60` | `private, no-cache, no-store`; `x-vercel-cache: MISS` every time | Ineffective. Removed in #325. |
| `/studies` | `revalidate = 60` | prerendered; `HIT`, then `STALE` | Works. |
| `/data-status` | `force-dynamic` | `no-store`; `MISS` | Intended: it reports live status. |
| Nine API routes | `force-dynamic` with `CACHE.inSeason` | `HIT` with rising `age` | Works. |
| Static pages | none | prerendered; `HIT` | Works. |

`/officiating` reads `searchParams`, which makes Next render it on every request, so a segment
`revalidate` cannot cache it. Its data fetch keeps a 300-second cache of its own. Making the page
itself cacheable would mean moving five query parameters to the client.

## CI performance

Successful runs of `ci.yml`, from the jobs API. "Runner time" sums job durations; "minutes" rounds
each job up to a whole minute, the way GitHub bills private repositories.

| | Runs | Wall-clock | Runner time | Minutes |
|---|---|---|---|---|
| Before #318 (Dec 10–12) | 12 | 279 s | 337 s | 8.5 |
| After #318 (Dec 13–14) | 14 | 177 s | 389 s | 10 |

Medians. Splitting the build into its own job cut the wait by 37% and raised runner time by 15%:
the `build` job repeats checkout and install, and per-job rounding adds up to a minute per job.

The repository is public, so GitHub bills nothing: the timing API reports `total_ms: 0` for run
49136742283. The extra runner time costs no money. If the repository ever goes private, the
trade is about 1.5 more minutes per run for about 100 seconds less waiting.

## Provider failures

The last 53 scheduled `season-publications` runs:

| Module | Failures | Reason reported |
|---|---|---|
| Shot Quality | 7 (Nov 19, 21, 25; Dec 8, 10, 12, 13) | `validation-error` |
| Shooting | 2 runs (Nov 28: all three attempts; Dec 12: two of three) | `source-error` |
| Officiating | 0 | |

Every Shot Quality failure recovered on a later run without a code change. That includes Dec 12:
#316 merged at 17:59 UTC, two dispatches on that commit failed at 17:59 and 18:06, and a third on
the same commit published at 18:13. The reason code could not say which check refused the data.

The cause is unknown. No failing run recorded where it failed, and the one diagnostic run on
Dec 12 (49008172910, 18:09 UTC) passed every stage. One candidate was a game ending mid-run: the
collector refuses a cohort whose set of final games changed between its first read and its closing
recheck, and GitHub starts the 21:50 UTC schedule hours late (observed starts between 00:04 and
04:38 UTC), inside game time. The timing argues against it as the only cause. The Dec 12 failures
came at 1 PM Eastern and the Nov 21 failure started at 17:47 UTC, both before any game that day
could end, and most runs that start inside game time pass. A provider that briefly serves
inconsistent data fits those two days better. Neither is shown.

#320 makes the next failure answer the question. A moved schedule now reports `source-changed` and
is read once more. The retry covers that reason only, so it will not help if the cause is
elsewhere. Any other validation failure records the function and line that refused the data.
Separately, `maintenance-health` failed on Dec 2 and Dec 3 with "Daily scheduled run is
missing", which is the same scheduling delay seen from the other side.

Open: the Shooting `source-error` on Nov 28 exhausted all three attempts and is still unexplained.
