# Rest advantage against the closing spread: results

Protocol: [ml/spread_preregistration.md](../../ml/spread_preregistration.md) (committed 7d0cc9e4
before any rest figure was joined to a line). Producers: `ml/build_closing_lines.py`,
`ml/spread_test.py`. Figures: `ml/spread_results.json`, join report `ml/spread_join_report.json`.
Decision: D-161. Plan: [research plan](2026-12-02-spread-research-plan.md).

## Short answer

The closing spread already prices rest advantage. Measured against it, rest advantage predicts
nothing more: +0.04 points of margin per point of rest advantage, 95% CI −0.03 to +0.11,
p = 0.23, over 20,209 games (2007-08 to 2023-24). The rested side covered 50.2% of the time.

Rest does predict the margin beyond the **opening** line (+0.15 per point, CI +0.08 to +0.23),
and lines move toward the rested team between open and close. The market starts out slightly
underpricing rest and corrects before tip-off.

## Data

| | |
| --- | --- |
| Lines 2007-08 to 2021-22 | SportsbookReviewsOnline season files, Internet Archive copy of 2023-01-23. Open and close. |
| Lines 2022-23 to 2025-26 | hoopR-nba-data, The Odds API consensus close, snapshot a median 9 minutes before tip. Close only. |
| Join | 99.5% to 100% of eligible games each season. Every joined row's final score equals the stored score; 12 rows with a score mismatch were excluded. |
| Cross-check | 2,296 games in both sources (2020-22): median absolute difference 0.0 points, 99.1% within one point. |
| Sanity | Mean home spread falls from −3.4 (2007-08) to −1.9 (2025-26), with −1.2 in 2020-21 (no crowds). Mean of actual margin minus expected margin is within ±0.5 of zero every season. |

Pre-2007 lines were not found in any verified source.

## Q1. Does the spread already price rest?

| Test | Discovery 2007-24 | Holdout 2024-26 |
| --- | --- | --- |
| H1: margin beyond the close, per rest point | +0.04 (−0.03, +0.11), p = 0.23 | +0.21 (−0.04, +0.46), p = 0.10 |
| H2: market slope / actual slope (with strength, season) | 0.30 / 0.34 | 0.28 / 0.49 |
| H2: difference (actual − market) | +0.04 (−0.03, +0.11) | +0.21 (−0.04, +0.46) |
| H3: close − open, per rest point (SBR seasons) | −0.11 (−0.12, −0.10) | no open lines |
| Rested side cover rate, pushes excluded | 50.2% (49.4, 51.0) of 16,165 | 51.5% of 1,884 |
| Robustness: beyond the opening line | +0.15 (+0.08, +0.23) | — |
| Robustness: spreads within ±15 | +0.04 (−0.03, +0.11) | +0.13 (−0.13, +0.39) |
| Era 2007-15 / 2015-24 | +0.06 / +0.03, both CIs include 0 | — |

Reading H2: the result fits a market that prices rest fully. A small underpricing isn't ruled
out: at the upper end of the interval, a five-point rest edge could be worth up to about
0.55 points the close doesn't carry. That is below the 52.38% cover rate needed to profit at −110.

Holdout: the slope is larger but its interval includes zero. All holdout seasons come from The
Odds API. On the two discovery seasons from the same source the slope is +0.11 (−0.13, +0.35)
(exploratory), so source alone doesn't explain it. Watch it as 2026-27 accrues.

Back-to-backs, exploratory: the market charges 1.75 points for a back-to-back gap (CI 1.66 to
1.85). The actual margin cost is 1.92 (1.58 to 2.26). The difference, +0.16, is not distinguishable
from zero.

## Q2. Where does the market misprice rest? (Holm across six)

Outcome: margin beyond the close, oriented to the rested side, games with |rest advantage| ≥ 0.5.

| Feature (tired team unless stated) | Effect per SD (or 0→1) | Holm p | Holdout |
| --- | --- | --- | --- |
| F1 Rested side is the favourite | −0.96 (−1.35, −0.57) | < 0.001 | −0.24 (−1.50, +1.02) |
| F2 Rotation depth | −0.05 (−0.26, +0.16) | 1.00 | −0.13 |
| F3 Pace | +0.29 (+0.01, +0.56) | 0.16 | +0.19 |
| F4 Three-point attempt rate | −0.48 (−0.82, −0.15) | 0.02 | −0.37 (−0.99, +0.25) |
| F5 Missing minutes | −0.12 (−0.32, +0.08) | 0.68 | +0.09 |
| F6 On a back-to-back | +0.10 (−0.35, +0.56) | 1.00 | −0.03 |

- **F1 is a general market bias, not a rest effect.** Exploratory check added after F1 was read:
  favourites miss the close by about half a point in every kind of game, −0.52 (−0.91, −0.12)
  when there is no rest edge. Rested favourites miss by −0.26, tired favourites by −0.71. The F1
  gap is mostly that ordinary favourite effect.
- **F4** passes Holm in discovery and keeps its direction in the holdout, but the holdout interval
  includes zero. Tired teams that take many threes hold up slightly better than the line expects.
  Not replicated.
- Depth, pace, missing players and back-to-back status do not change how well the line prices rest.

## Q3. Mechanisms (exploratory)

**Box score.** Tired team's game stats minus its own previous-10 average:

| Edge size | eFG% | 3P% | FT rate | OREB% | Opponent eFG% |
| --- | --- | --- | --- | --- | --- |
| All team-games (baseline) | +0.1 | +0.1 | −0.2 | −0.0 | +0.1 |
| Small | −0.1 | −0.2 | −0.4 | −0.3 | +0.4 |
| Medium | −0.6 | −0.4 | −0.7 | −0.4 | +0.8 |
| Large | −0.5 | −0.2 | −0.8 | −0.7 | +1.8 |

Percentage points (FT rate ×100). The biggest change is opponent eFG%. That can't separate a
tired team defending worse from a rested team shooting better. The tired team also gets to the
line less and rebounds its own misses less. Turnovers don't change.

**Quarters (2007-23).** The rested side's margin is spread across all four quarters with less in
the fourth, as for any leading team: shares 29/28/26/17% for large edges against 31/36/15/18% for
the home team in no-edge games. No sign of a rest-specific late fade.

**Totals.** Rest advantage does not predict scoring beyond the closing total: +0.08 points per rest
point (−0.06, +0.21).

**Minutes.** When the tired team's top five played more than their usual minutes in the previous
game, the rested side beat the close by +0.36 (+0.09, +0.63), against −0.13 (−0.40, +0.15)
otherwise. "Usual" here is the median of earlier games only; the pre-registered season median used
later games and gave the same result. The holdout points the same way with wide intervals:
+0.43 against +0.30.

**Star out.** Tired team resting a star: rested side +0.31 (−0.11, +0.72) against +0.07. Not
distinguishable.

## Protocol deviations

1. The fatigue-artifact receipt was stale because exporter sources changed on `main`. A fresh
   export on 2026-12-02 failed its fidelity check on one 2026-27 game (118918, team 21, stored 7.25,
   computed 7.04) and therefore did not replace the CSV. The study ran on the existing export with
   `--accept-stale-receipt`; the reason is recorded in both JSON outputs. The study seasons had no
   mismatches.
2. The holdout ran in the same session as discovery, after discovery code was final but before
   the discovery write-up, not "after the discovery results are written".
3. The favourite context, the Odds-API-only H1, the leak-free minutes split and the quarter shares
   were added after the pre-registered results were read. All are exploratory.
4. The pre-registered minutes split uses a season median that includes later games. The leak-free
   version is reported beside it.

## What this means for the product

- Rest advantage is a real effect on the floor, about a third of a point of margin per rest point
  and nearly two points for a back-to-back gap. The betting market already knows it.
- FullCourt's value is explaining where a game's rest edge comes from, not finding hidden
  value against the line. Any claim of an edge against the line would be false for the closing line.
- The opening line is where rest is still underpriced. Comparing calls against openers would show
  an edge that exists only because early lines are less efficient.
