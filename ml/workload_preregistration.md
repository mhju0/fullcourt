# Pre-registration: recent player workload and the next game

Committed before any player's recent minutes were joined to what happened in the team's next
game. Decision: D-162. A standalone workload page is reconsidered only if this check supports it.

Only the checks in "Data" may run before this file is committed. They count comment categories and
reconcile box minutes per season. They never link a player's recent minutes to a later game.

## Question

When a rotation player's recent minutes per appearance run above his own season norm, is he more
likely to be held out for rest in the team's next game?

This is descriptive. It does not measure physical fatigue, and a positive result would mean only
that teams act as if recent minutes matter.

## Data

**Boxes.** `ml/data/shooting/player_boxscores_YYYY.csv` and `team_boxscores_YYYY.csv` (start-year
file names), regular season only, publishable games only (`games()` in `ml/deep_dive_data.py`).
A game whose summed player minutes differ from the team total by more than one second per listed
player is excluded for both of its teams. The excluded count is reported per season.

**Team fixtures.** Each team's regular-season games in date order from `ml/data/fatigue_features.csv`.
A player's games belong to the team he played for on that date. A traded player starts a new
team spell. Windows never cross a spell boundary.

**Seasons.** Before any join, count player-games whose `comment` contains `Rest` in each season.
A season enters the sample if it has at least 50 such player-games. 2025-26 is the holdout. The
remaining eligible seasons are the development sample. The season list is written into the results
file before the first model is fit.

## Units and definitions

One row per player and team fixture *t*, where the five team fixtures before *t* are available
within the same spell.

- **Recorded appearance**: non-empty `minutes` and a `comment` not starting with DNP, DND or NWT.
  A recorded 0:00 counts. DNPs, unlisted games and missing minutes are not appearances.
- **Rotation player at *t***: at least 3 recorded appearances in the five team fixtures before *t*.
- **Baseline**: median minutes per recorded appearance over the player's earlier appearances in
  the same season and spell, before the five-fixture window. At least 10 such appearances are required.
- **Exposure X**: minutes per recorded appearance in the five-fixture window minus the baseline, in
  minutes. Computed from seconds and never rounded before modelling.
- **Primary outcome Y**: at fixture *t* the player is listed with a `comment` containing `Rest`.
  A recorded appearance is Y = 0. Any other DNP, DND or NWT is Y = 0 for the primary model.
  A player unlisted at *t* is dropped from the primary model. The dropped count is reported.

## Primary analysis

Logistic regression of Y on X, scaled per +3 minutes, with:
- the team's full days off before *t* (0, 1, 2, 3+ as categories)
- home or away at *t*
- calendar month at *t* (to absorb end-of-season resting)
- season fixed effects

Standard errors are clustered by player. The estimand is the odds ratio per +3 minutes above the
player's norm, with a 95% interval.

**Decision rule, fixed now.** The check supports a standalone workload page only if all three hold:
1. The development sample has at least 200 rest outcomes.
2. The development 95% interval lies entirely above 1.
3. The holdout point estimate is above 1.

If fewer than 200 rest outcomes exist, the result is reported as underpowered, and that counts as not supported.

## Secondary and sensitivity (reported, no decision)

- S1. Outcome: any DNP, DND or NWT coded injury or illness at *t*.
- S2. Outcome: minutes at *t* minus baseline, among recorded appearances (linear model, same controls).
- S3. Exposure: recorded appearances in the window (3, 4 or 5) instead of minutes per appearance.
- S4. Exposure: court time across the five fixtures (sum of recorded minutes) minus five times the baseline.
- Sensitivity: exclude *t* that are the second night of a back-to-back; exclude the final 14 days
  of each regular season; restrict to players with baseline ≥ 28 minutes.

Every outcome above is reported whatever its direction. No other exposure, outcome or threshold
is added after the join without being labelled exploratory.

## Out of scope

No change to `src/lib/fatigue.ts` coefficients, no production or database write, no odds data,
no player rating. Results go to `docs/research/` with the code and the season list, and the
decision is logged in `docs/DECISIONS.md`.
