# Recent workload and next-game rest: result

**December 3, 2026 · result of the [preregistered check](../../ml/workload_preregistration.md).**
Outcome: **underpowered, so not supported.** A standalone player-workload page stays off (D-162).

## What was run

Only the step the registration allows before any join: counting regular-season player-games whose
box-score `comment` contains `Rest`, per season, in `ml/data/shooting/player_boxscores_YYYY.csv`
(game IDs starting `002`). No player's recent minutes were joined to a later game.

| Season | Player-games | `Rest` comments |
| --- | ---: | ---: |
| 1996-97 to 2012-13 | — | 0–24 per season |
| 2013-14 | 31,380 | 24 |
| 2014-15 | 31,413 | 37 |
| **2015-16** | 31,423 | **60** |
| **2016-17** | 31,564 | **67** |
| 2017-18 | 30,980 | 31 |
| 2018-19 | 30,808 | 17 |
| 2019-20 | 26,538 | 7 |
| 2020-21 | 28,859 | 39 |
| 2021-22 | 31,321 | 13 |
| 2022-23 | 31,542 | 4 |
| 2023-24 | 32,385 | 9 |
| 2024-25 | 32,515 | 42 |
| 2025-26 (holdout) | 32,179 | 29 |

## Applying the registered rule

- Season list, fixed before any model: 2015-16 and 2016-17 (at least 50 `Rest` comments each).
- These two seasons have at most 127 rest outcomes before the rotation and baseline filters.
  The rule requires at least 200, so the check is underpowered and therefore not supported.
- The holdout, 2025-26, has 29 and would not have met the season threshold either.

No model was fit, so no odds ratio exists to report. The secondary and sensitivity analyses were
not run either. No decision depended on them.

## What this says

Box scores rarely label a rest absence as rest: in every season, about 0.2% of player-games or fewer carry
the word. Rest days mostly appear as `DNP - Coach's Decision`, injury designations or an absence from the box.
The question cannot be answered from box-score comments. A future attempt would need a dated
source for rest designations, such as injury reports, and a new registration before any join.
