-- 0016_drop_redundant_policies_and_indexes.sql
-- Remove eight RLS policies that never applied to anyone, and two indexes that duplicated the
-- leading column of another index.
-- HAND-APPLY in the Supabase SQL editor. Do NOT run drizzle-kit push/generate.
-- APPLIED 2026-12-14. Supabase's linter went from 48 warnings and 7 notes to 0 warnings and 7 notes.
--
-- WHY (audit, 2026-12-14):
--   1. "Allow service role all" (FOR ALL USING (auth.role() = 'service_role')) was on all eight
--      tables. service_role and postgres both have BYPASSRLS, and no table forces row security, so
--      the policy was never what let them in. It was created for role public, so it was still
--      evaluated for anon, per row, beside "Allow public read". That is what the linter flagged:
--      8 x auth_rls_initplan and 40 x multiple_permissive_policies.
--      "Allow public read" stays on every table. Realtime checks it for anon on games, and a table
--      with row security and no policy is its own finding.
--   2. shot_grid_season_idx (6.6 MB, 36 scans since June) is the first column of
--      shot_grid_season_team_idx. shot_value_surface_season_idx (736 kB, 3 scans) is the first
--      column of shot_value_surface_season_model_idx. No constraint used either.
--
-- CHECKED BEFORE: rolbypassrls is true for service_role and postgres; relforcerowsecurity is false
--   on all eight tables; anon holds only SELECT on games (0013); nothing in scripts/ or ml/
--   recreates either index.
-- CHECKED AFTER: each table has exactly one policy, "Allow public read"; a season-only read of
--   each shot table uses the two-column index; 20 production routes return 200.
--   Not checked: a live read with the anon key.
--
-- NOT CHANGED, on purpose:
--   - Six foreign keys to teams without a covering index (playoff_series x3,
--     playoff_series_predictions x1, predictions x2). teams has 30 rows that are never deleted or
--     re-keyed, which is the only time such an index is used. Adding them would trade one linter
--     note for "unused index".
--   - fatigue_scores_team_id_idx and shot_grid_team_id_idx: rarely scanned, but they cover a
--     foreign key, so dropping them adds the note above.

-- ── 1. Policies: one transaction, fails fast instead of queueing behind a long read ─────────────
begin;
set local lock_timeout = '3s';
drop policy "Allow service role all" on public.teams;
drop policy "Allow service role all" on public.games;
drop policy "Allow service role all" on public.fatigue_scores;
drop policy "Allow service role all" on public.predictions;
drop policy "Allow service role all" on public.playoff_series;
drop policy "Allow service role all" on public.playoff_series_predictions;
drop policy "Allow service role all" on public.shot_grid;
drop policy "Allow service role all" on public.shot_value_surface;
commit;

-- ── 2. Indexes: run each statement BY ITSELF (CONCURRENTLY cannot run in a transaction) ─────────
drop index concurrently if exists public.shot_grid_season_idx;
drop index concurrently if exists public.shot_value_surface_season_idx;

-- ── 3. Statistics: teams had never been analyzed; games and predictions carried dead rows ───────
vacuum (analyze) public.games, public.predictions, public.teams, public.playoff_series;

-- ── ROLLBACK ─────────────────────────────────────────────────────────────────
-- create policy "Allow service role all" on public.<table> for all using (auth.role() = 'service_role');
-- create index concurrently if not exists shot_grid_season_idx on public.shot_grid (season);
-- create index concurrently if not exists shot_value_surface_season_idx on public.shot_value_surface (season);
