# Rest advantage against the closing spread: results

Protocol: [ml/spread_preregistration.md](../../ml/spread_preregistration.md) (committed 7d0cc9e4
before any rest figure was joined to a line). Producers: `ml/build_closing_lines.py`,
`ml/spread_test.py`. Figures: `ml/spread_results.json`, join report `ml/spread_join_report.json`.
Decision: D-161. Plan: [research plan](2026-12-02-spread-research-plan.md).

**Correction, 2026-12-02.** Independent reconstruction reproduced H1, H2, S1 and the six implemented Q2 contrasts. The audit corrected the baseline, the adjusted back-to-back contrast, the pre-game status of missing minutes, and the scope of several interpretations, and three rounded box-score cells. The original owner HTML is archived. [Verification and correction ledger](2026-12-02-spread-verification.md)

## Short answer

After accounting for the closing spread, the estimated association was +0.04 points of home margin per signed rest point (95% CI −0.03 to +0.11, p = 0.23) over 20,209 games in 2007–08 through 2023–24. The interval includes zero and small positive effects. The rested side covered in 50.2% of non-push games with a rest edge.

The opening-line residual was larger, +0.15 points per rest point (95% CI +0.08 to +0.23). The opening and closing observations establish the direction of average movement across the interval. The timing of any adjustment and the information driving it are unknown.

## Data

| | |
| --- | --- |
| Lines 2007-08 to 2021-22 | SportsbookReviewsOnline season files, Internet Archive copy of 2023-01-23. Open and close. |
| Lines 2022-23 to 2025-26 | hoopR-nba-data, The Odds API consensus close, snapshot a median 9 minutes before tip. Close only. |
| Join | 99.5% to 100% of eligible games each season. Every joined row's final score equals the stored score; 12 rows with a score mismatch were excluded. |
| Cross-check | 2,296 games in both sources (2020-22): median absolute difference 0.0 points, 99.1% within one point. |
| Sanity | Mean home spread falls from −3.4 (2007-08) to −1.9 (2025-26), with −1.2 in 2020-21 (attendance restrictions). Mean residuals round to within ±0.5 every season at one decimal. The exact means were −0.532 in 2009–10 and −0.515 in 2021–22. |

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

On the registered five-point scale the closing residual was +0.215 margin points (−0.133 to +0.563) in discovery and +1.043 (−0.201 to +2.288) in holdout. A margin coefficient alone does not give a probability of covering.

The holdout slope is larger, with a wider interval that crosses zero. The two discovery seasons from the same provider gave +0.11 (−0.13, +0.35), an exploratory check. Source and era overlap, so the reason for the shift is unresolved.

For a back-to-back gap, the exploratory adjusted association was 1.754 points of market-implied margin and 1.923 points of actual margin. The difference under the same adjustment was +0.169 (−0.158 to +0.496). A separate unadjusted residual regression gave +0.161 (−0.163 to +0.486). [Audit estimates](../../ml/spread_report_audit_facts.json)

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

- No-edge favourites had a mean closing residual of −0.52 (−0.91 to −0.12), an exploratory comparison. Rested and tired favourites averaged −0.26 and −0.71 respectively. This design cannot attribute the whole F1 contrast to a general favourite effect.
- F4 passed Holm in discovery. Its holdout interval includes zero. F2, F3, F5 and F6 also have insufficient replication evidence.
- F3 in the original table averages both sides’ possession estimates. Using the registered tired side’s own possessions gives +0.319 in discovery and +0.287 in holdout. F5 uses the completed game’s minutes to identify absences. It is retrospective. Reserving its place in the six-test family and using literal F3 preserves the substantive replication verdict. [Recomputed family](../../ml/spread_report_audit_facts.json)

## Q3. Mechanisms (exploratory)

**Box score.** Tired team's game stats minus its own previous-10 average:

| Edge size | eFG% | 3P% | FT rate | OREB% | Opponent eFG% |
| --- | --- | --- | --- | --- | --- |
| All available team-games (baseline) | +0.1 | +0.1 | −0.2 | −0.0 | +0.1 |
| Small | −0.1 | −0.2 | −0.4 | −0.2 | +0.4 |
| Medium | −0.6 | −0.4 | −0.6 | −0.4 | +0.8 |
| Large | −0.5 | −0.2 | −0.8 | −0.7 | +1.7 |

Units are percentage points (FT rate ×100). The reference row uses all available team-games, including dates outside discovery. Opponent eFG rose by 1.745 pp for the tired team in large-edge games relative to its own trailing reference. FT and offensive-rebound rates fell. These box scores do not identify effort, defender proximity or who changed shot quality.

**Quarters.** SBR coverage extends through January 16, 2023. The rested side’s quarter shares of aggregate margin in large-edge games were 29/28/26/17%. The designated home side in no-edge games had shares of 31/36/15/18%. The denominator is the mean full-game quarter sum for each group. These groups were defined before examining any lead.

**Totals.** The scoring residual slope was +0.08 points per point of absolute rest advantage (−0.06 to +0.21).

**Minutes.** The rested-side mean closing residual was +0.36 (+0.09 to +0.63) after the tired team’s five most-used players logged above-usual minutes in its *previous game*, and −0.13 (−0.40 to +0.15) otherwise. The expanding reference uses earlier games only. The season-wide median used future games. The corresponding old holdout means were +0.43 and +0.30. A newly registered adjusted contrast went the other way in 182 fresh games and did not replicate. [New minutes study](2026-12-02-previous-minutes.md)

**Star absence.** The retrospective box-score flag gave a rested-side mean of +0.31 (−0.11 to +0.72), versus +0.07 otherwise. Missing participation does not document an injury, a team decision or advance notice.

## Protocol deviations

1. The current feature receipt is missing. A fresh
   export on 2026-12-02 failed its fidelity check on one 2026-27 game (118918, team 21, stored 7.25,
   computed 7.04) and therefore did not replace the CSV. The study ran on the existing export with
   `--accept-stale-receipt`; the reason is recorded in both JSON outputs. The exporter recorded no fatigue-score mismatches in the historical study seasons. The stored 7.25 matches a projection while the previous game was still in progress. Replaying its final 22-point margin gives 7.04. [Provenance replay](../../ml/spread_fidelity_facts.json)
2. The holdout ran in the same session as discovery, after discovery code was final but before
   the discovery write-up, not "after the discovery results are written".
3. The favourite context, the Odds-API-only H1, the leak-free minutes split and the quarter shares
   were added after the pre-registered results were read. All are exploratory.
4. The pre-registered minutes split uses a season median that includes later games. The leak-free
   version is reported beside it.

5. H1 uses date-clustered intervals, H2 uses a date bootstrap, S1 uses an exact binomial interval, and the descriptive group means use ordinary mean ±1.96 standard errors.
6. The historical JSON’s holdout S3 row is labeled 2015–16 to 2023–24 although the code accepts later seasons and, within the holdout frame, uses the later dates. The opening-line series has no holdout coverage. The verification ledger records additional reporting gaps, including the availability timing.

## What this means for the product

FullCourt can explain a matchup’s schedule with the stored rest score, the venue baseline and the underlying workload. The closing comparison belongs in an offline methods record. This observational study supports neither a betting recommendation nor an inference that the market ignored or completely absorbed rest.

[Independent estimates](../../ml/spread_verification_facts.json) · [Original estimates](../../ml/spread_results.json) · [Join coverage](../../ml/spread_join_report.json)
