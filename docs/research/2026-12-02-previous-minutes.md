# The tired team's previous five-player workload

**Verdict.** The association did not replicate under the registered seven-test rule.

Rested-side points beyond the close after above-median minutes for the tired team's top five in its immediately previous game. Contrast is heavy minus at-or-below.

| Period | ET dates | Games / dates | Estimate | Marginal 95% CI | Raw p | Holm p |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Discovery | 2007-11-09 to 2024-04-14 | 15,632 / 2,518 | +0.481 | +0.089 to +0.873 | 0.0162 | 0.0972 |
| Holdout | 2026-10-29 to 2026-12-01 | 182 / 32 | -2.411 | -5.910 to +1.088 | 0.1769 | 0.7077 |

**What a fan would say.** The historical heavy-minutes signal went the other way in the first fresh season sample. A minutes-based warning would get ahead of the evidence.

## Design and interpretation

Top five means the five most-used players in that prior game. The expanding median includes only earlier games of the same team-season and requires five usable observations. This is the previous game, which may have been several nights ago. Coaching, rotation changes, overtime, different books and the small current sample matter.

- Pre-game predictors, a season reset for histories and no selection on wins. Team outcomes, including losses, enter the model. The denominator is the complete-case cohort for this specific contrast.
- Date-clustered sandwich standard errors. The displayed intervals are individual 95% intervals. Holm covers all seven primary questions separately in each period. Replication requires the same sign and both corrected p-values below .05.
- Historical discovery facts were frozen in `2e23dd0d` before fitting the holdout model. The original historical data have been studied for other questions. The 2026–27 minutes cohort had no previous minutes/outcome test in this thread.
- Observational estimates. Schedule assignment, season/roster changes and time-varying team strength limit causal interpretation. The historical artifact is tied to frozen bytes by the surviving model receipt; the current feature receipt is missing.

## Fresh-season coverage

The frozen snapshot contained 307 finals. All 307 verified against ESPN names, ET dates, scores and labeled opposite-side closes. Of 614 potential team boxes, 610 passed player-score and total-minutes checks. There were 225 eligible rest edges and 182 with adequate trailing minutes. The high arm had 90 games. Integer ESPN minutes and the historical seconds-based cache can classify close calls differently. Excluding disputed game 118918 leaves the estimate unchanged because its stored gap is in the no-call band.

The previously examined 2024–26 period gave +0.103 (−1.171 to +1.376, 1,816 games) with this estimator. No verified pre-2007 closing-line archive exists in the available inputs. The new holdout therefore consists solely of 2026–27.

**Reproduce.** Run `python ml/schedule_studies.py discovery`, preserve the discovery commit, then `python ml/schedule_studies.py holdout` from the root using the research venv. The family producer writes this study’s own JSON and corrects its p-value with the six sibling tests. The inputs and offline cache steps are in the [inventory](2026-12-02-data-inventory.md) and [spread verification](2026-12-02-spread-verification.md).

[Pre-registration](../../ml/previous_minutes_preregistration.md) · [Producer](../../ml/schedule_studies.py) · [Full estimates, model terms and coverage](../../ml/previous_minutes_study_facts.json)
