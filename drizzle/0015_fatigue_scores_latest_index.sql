-- 0015_fatigue_scores_latest_index.sql
-- Covering index for "latest fatigue row per (game, team)" with the id tie-break.
-- HAND-APPLY in the Supabase SQL editor. Do NOT run drizzle-kit push/generate,
-- and do NOT sync schema.ts to this index (schema.ts intentionally lags the live DB).
--
-- WHY (profile, 2026-12-14): the latest-fatigue reads order by
--        game_id, team_id, computed_at DESC, id DESC
--      and 0009's index stops at computed_at, so the planner still sorts on id.
--      getCompletedGamesWithFatigue ran 11,116 times at a 524 ms mean and read 97,356 buffers.
--      On synthetic PostgreSQL 18 rows this index took the read from 199,493 buffers to 1,886
--      and from 238 ms to 106 ms (index-only scan, no sort). Not measured on production:
--      step 1 and step 4 are that measurement.
--      Record: docs/research/2026-12-14-engineering-follow-up.md.
--
-- APPLIED 2026-12-14 from the Supabase SQL editor (concurrently, then vacuum analyze).
--      Step 4 afterwards: Index Only Scan using fatigue_scores_latest_idx, 0 heap fetches,
--      1,747 buffers, 116 ms. Step 1 was not run first, so there is no production baseline.
--
-- RLS/GRANTS: none needed. An index on an existing table is orthogonal to row-access policies.
--
-- ── APPLY (Supabase SQL editor) ──────────────────────────────────────────────
--   Run each statement BY ITSELF. CREATE INDEX CONCURRENTLY and VACUUM both fail inside a
--   transaction block. If the editor forces a transaction, use the fallback below.
--
--   1. Baseline. Note the buffers and whether the plan sorts.
--        explain (analyze, buffers)
--        select g.id, h.score
--        from public.games g
--        join (select distinct on (game_id, team_id) game_id, team_id, score
--              from public.fatigue_scores
--              order by game_id, team_id, computed_at desc, id desc) h
--          on h.game_id = g.id and h.team_id = g.home_team_id
--        where g.status = 'final';
--   2. Run the CREATE INDEX CONCURRENTLY statement below (alone).
--   3. Run: vacuum (analyze) public.fatigue_scores;
--      Index-only scans need a current visibility map.
--   4. Re-run step 1. Expect "Index Only Scan using fatigue_scores_latest_idx" and fewer buffers.
--      If the plan did not change, drop the index (ROLLBACK): it would only cost writes.
--
-- DONE 2026-12-14: fatigue_scores_game_team_computed_idx (0009, 11 MB) was a strict prefix of
--      this index and was dropped with DROP INDEX CONCURRENTLY, after pg_stat_user_indexes
--      showed 8,419 scans on this index and none on 0009's since the build. To restore it, run
--      0009's CREATE statement. Leave fatigue_scores_game_id_idx: it is still scanned.

CREATE INDEX CONCURRENTLY IF NOT EXISTS fatigue_scores_latest_idx
  ON public.fatigue_scores (game_id, team_id, computed_at DESC, id DESC)
  INCLUDE (score);

-- ── NON-CONCURRENT FALLBACK (only if the editor forces a transaction) ─────────
-- Blocks writes to fatigue_scores for the few seconds the build takes; avoid the nightly job.
-- CREATE INDEX IF NOT EXISTS fatigue_scores_latest_idx
--   ON public.fatigue_scores (game_id, team_id, computed_at DESC, id DESC) INCLUDE (score);

-- ── ROLLBACK ─────────────────────────────────────────────────────────────────
-- DROP INDEX CONCURRENTLY IF EXISTS public.fatigue_scores_latest_idx;
