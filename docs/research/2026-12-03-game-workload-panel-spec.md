# Game workload panel and team calendar: build spec

> **Retired the same day ([D-164](../DECISIONS.md)).** The panel and its daily publication were removed in v1.7.0, and the calendar lost its second-team comparison. This spec is kept as a record.

**December 3, 2026 · owner-approved for production ([D-162](../DECISIONS.md)).** This spec carries the
local prototype (`.local/codex-research-2026-12-02/`, gitignored) into the app. No new public route,
no database schema change.

## 1. Two-week calendar on Games · By Team (`/games/team`)

- Above the existing season list for the selected team: the next 14 Eastern dates starting today
  (`formatEasternDateKey()`), two Monday–Sunday rows.
- Each date cell shows the team's opponent, `@` for away, and a dash when off. Selecting a cell shows that date's
  matchup, venue, full days off before the game and back-to-back / 4-in-6 status. Pending Cup
  fixtures keep their TBD state.
- Optional second team: a select listing only the teams this team meets in the window. The selected team's
  badge appears under the first team's in the same cell. The readout names both teams.
- Cells are buttons with `aria-pressed`; the readout is `aria-live="polite"`. At 390 px, all seven
  columns fit without horizontal scroll.
- Data: the existing schedule/game rows already loaded for the page. No new query when an
  equivalent existing read can be reused.

## 2. “Who’s been playing” panel in the game explanation

Placed inside the existing per-game explanation (the matchup detail on the Games board). Both teams,
away first.

**Per team.** The team’s last ten completed regular-season fixtures before the game, split into
earlier five and recent five. Players: the four with the most court time across the recent five,
meaning the sum of recorded minutes in those five team fixtures. A note says how many players are shown out of
how many had an appearance.

**Per player row.**
- Name and appearances `n_earlier/5 → n_recent/5`.
- A ten-cell strip aligned to the team’s fixture dates. Bar height is minutes ÷ 48, capped. Distinct
  marks: did not play (DNP/DND/NWT) ×, not on the box ·, minutes missing ?, recorded 0:00 with
  participation evidence (baseline tick).
- Minutes per recorded appearance in each window, written `earlier → recent`, and the change (`+4.4`).
- Expandable details:
  - a cause line (`2 more appearances and longer appearances (+4.4 min each)`; “longer/shorter”
    needs |Δ| ≥ 1.0 min);
  - court time in each window;
  - minutes in the seven days before the game;
  - last recorded appearance, with full days off before this game;
  - both five-game logs.
- Header per team: full days off before this game, plus “fourth game in six nights” when true.

**Appearance rule.** Non-empty minutes and no DNP/DND/NWT status count as an appearance. Following
ADR 0013, a rounded 0:00 counts only when the box shows participation, such as a field-goal or
free-throw attempt or a positive stat. Otherwise it is “minutes missing”, which is excluded
and shown as `?`. DNPs, unlisted games and missing minutes never enter the denominator.

**Arithmetic.** Average = seconds ÷ appearances ÷ 60. Compute the change from unrounded values. A window
with no appearance shows `—` for its average and the change.

**Copy rules.** Minutes describe court exposure; physical fatigue is not measured. No good/bad colour
coding, no claim that a player is tired, and no results after the game’s tip in a pregame view.

**Regression fixture (2025–26, cutoff March 30, 2026, HOU vs NYK March 31).**
- Alperen Sengun, earlier window: 1 DNP and 1 unlisted, 3 appearances, 93:06, 31.0 min each.
- Recent window: 5 appearances, 177:24, 35.5 min each. Change +4.447 unrounded, shown as +4.4.
- March 23–29: 144:53. Last appearance March 29, so 1 full day off before March 31.
- Houston top four: Thompson, Smith Jr., Durant, Sengun.
- New York top four: Brunson, Anunoby, Bridges, Hart.

## Data path

A new daily JSON dataset produced in GitHub Actions alongside `shooting`. It is published to the
`data-publications` branch, read through `readDailyDatasetHistory`, listed in `DAILY_DATASETS` and
kept under `MAX_PUBLICATION_BYTES`. It is precomputed per upcoming game, at roughly 2 teams × 4 players × 10 cells.
Player boxes come from ESPN (cdn.nba.com returns 403 and stats.nba.com times out from CI). Reuse the
confirmed-appearance logic behind `scripts/build_player_appearance_context.py` (ADR 0013). Use stable
player IDs. A traded player’s earlier games stay with his earlier team.

## Performance

- No per-request upstream fetch and no new per-render database query.
- The panel loads lazily, like `team-schedule-lazy`.
- Each route keeps its static/ISR/dynamic mode; compare `pnpm build` output before and after.
- The payload stays small and is cached through the existing stamped cache.
