# Pre-registration: rest advantage against the closing spread

Committed before any rest-advantage figure was joined to a betting line. Plan and motivation:
[research plan](../docs/research/2026-12-02-spread-research-plan.md). Decision: D-161.

Only the join-quality checks in "Data" may run before this file is committed. They compare
sources with each other and with stored scores, and never read `rest_advantage`.

## Data

**Games.** `ml/data/fatigue_model_table.csv` (receipt-checked chain from
`scripts/export_fatigue_features.ts` and `ml/prepare_fatigue_dataset.py`), joined to
`ml/data/fatigue_features.csv` for scores, team abbreviations, NBA game ID, neutral site and
back-to-back flags. Regular season, final, both scores present. Neutral-site games excluded
(this also removes the 2020 bubble). `rest_advantage` is used as stored. No refit.

**Lines.** One closing home spread per game, sign convention: negative when the home team is
favoured.

| Seasons | Source |
| --- | --- |
| 2007-08 to 2021-22 | SportsbookReviewsOnline season files, Internet Archive capture 2023-01-23 (`ml/data/odds/sbr-wayback-20230123/`). Close column; open column for H3. |
| 2022-23 to 2025-26 | hoopR-nba-data `closing_lines_odds_api.parquet`, The Odds API consensus close (`home_point`), joined via hoopR schedules on ESPN game ID. |

2020-21 and 2021-22 exist in both sources. They are used only to measure agreement. If the
median absolute difference between the two closes exceeds 1.0 point, the analysis stops and
the disagreement is reported instead.

**Join acceptance.** SBR rows join on ET date plus home and away team. A matched SBR final score
must equal the stored score; mismatches are excluded and listed. Each season reports eligible,
matched and excluded counts. A season below 95% matched is reported and kept out of the tests.

## Outcome and seasons

`R = home_margin + home_spread`: actual home margin minus the market's expected home margin.

Discovery seasons: 2007-08 to 2023-24. Holdout: 2024-25 and 2025-26, run once after the
discovery results are written. 2026-27 accrues later as live out-of-sample.

## Q1. Does the closing spread already price rest?

- **H1 (primary).** OLS `R ~ rest_advantage`, standard errors clustered by game date.
  Two-sided test of slope = 0 at α = 0.05. Reported per point of rest advantage and per five.
- **H2.** On the same games, fit `-home_spread ~ rest_advantage + d_strength + season` and
  `home_margin ~ rest_advantage + d_strength + season` (season fixed effects). Report both rest
  slopes and their difference with a 95% interval from 1,000 bootstrap resamples of game dates.
  Equal slopes mean the market prices rest in full.
- **H3.** In SBR seasons, `close - open` home spread `~ rest_advantage`. A negative slope means
  the line moves toward the more-rested home team between open and close.

Secondary, reported with intervals and no significance claims beyond them:

- S1. Cover rate of the more-rested side in games with |rest_advantage| ≥ 0.5, pushes excluded,
  against 50% and against the −110 break-even of 52.38% (exact binomial).
- S2. Mean R in the called group (`isCalledSide()` logic: rest advantage ≥ 0.5, home rested,
  not neutral) and by edge size (small 0.5 to <3, medium 3 to <5, large ≥5, oriented to the
  rested side).
- S3. H1 split by era: 2007-08 to 2014-15 and 2015-16 to 2023-24.
- Robustness: H1 using the opening line; H1 excluding |spread| > 15.

## Q2. Where does the market misprice rest? (six interactions)

Population: discovery games with |rest_advantage| ≥ 0.5. Outcome `Rr`: R oriented to the
rested side (R when home is rested, −R otherwise). The "tired team" is the less-rested side.

Model per feature: `Rr ~ F + |rest_advantage| + season`, F standardized (binary features left
0/1), standard errors clustered by date. The test is the coefficient on F. Holm correction across
the six at α = 0.05.

| ID | Feature, measured before tip-off |
| --- | --- |
| F1 | Rested side is the closing favourite (binary) |
| F2 | Tired team's depth: share of team minutes outside its top seven players, previous 10 games |
| F3 | Tired team's pace: mean possessions (FGA − OREB + TOV + 0.44·FTA), previous 10 games |
| F4 | Tired team's three-point attempt rate (3PA / FGA), previous 10 games |
| F5 | Tired team's missing minutes (`ml/data/availability_by_game.csv`) |
| F6 | Tired team is on the second night of a back-to-back (binary) |

F2 to F4 need box scores (1996-97 on) and at least five previous games that season; games
without them drop out of that feature's model only. Anything beyond F1 to F6 is exploratory.

## Q3. Mechanisms (exploratory, no hypothesis tests)

Labelled exploratory everywhere they appear. Associations, not advice.

- Tired team's game stats minus its previous-10 average, by edge size: eFG%, 3P%, free-throw
  rate, turnover rate, offensive rebound rate, opponent eFG%.
- Quarter by quarter (SBR quarter scores): rested-side margin by quarter, by edge size.
- Total: `total points − closing total` against |rest_advantage|.
- Minutes: tired team's top-five minutes in its previous game (above versus below that team's
  season median) and Rr.
- Star out: games where the tired team has `star_out`, mean Rr.

## Reporting

Everything above is reported whether or not it is significant. Holdout results are reported
next to discovery results, unchanged. A null H1 is the expected result and is publishable
under ADR 0009.
