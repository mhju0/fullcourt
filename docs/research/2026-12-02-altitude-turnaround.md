# A back-to-back at altitude

**Verdict.** The association did not replicate under the registered seven-test rule.

Extra home-margin association when a visitor arrives on consecutive nights at a flagged altitude venue.

| Period | ET dates | Games / dates | Estimate | Marginal 95% CI | Raw p | Holm p |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Discovery | 2002-10-29 to 2018-04-11 | 19,341 / 2,571 | +0.646 | -0.781 to +2.072 | 0.3749 | 1.0000 |
| Holdout | 2018-10-16 to 2026-04-12 | 9,409 / 1,255 | -0.510 | -3.550 to +2.531 | 0.7425 | 1.0000 |

**What a fan would say.** There were too few short-turnaround altitude games to pin down an extra penalty. A fan can still see both conditions on the schedule.

## Design and interpretation

Physical venue and the stored visiting multiplier identify exposure. Where altitude is constant within home franchise its main effect is absorbed by the franchise intercept. This is a modifier test; it does not test the altitude main effect.

- Pre-game predictors, a season reset for histories and no selection on wins. Team outcomes, including losses, enter the model. The denominator is the complete-case cohort for this specific contrast.
- Date-clustered sandwich standard errors. The displayed intervals are individual 95% intervals. Holm covers all seven primary questions separately in each period. Replication requires the same sign and both corrected p-values below .05.
- Historical discovery facts were frozen in `2e23dd0d` before fitting the holdout model. The original historical data have been studied for other questions. The 2026–27 minutes cohort had no previous minutes/outcome test in this thread.
- Observational estimates. Schedule assignment, season/roster changes and time-varying team strength limit causal interpretation. The historical artifact is tied to frozen bytes by the surviving model receipt; the current feature receipt is missing.

**Reproduce.** Run `python ml/schedule_studies.py discovery`, preserve the discovery commit, then `python ml/schedule_studies.py holdout` from the root using the research venv. The family producer writes this study’s own JSON and corrects its p-value with the six sibling tests. The inputs and offline cache steps are in the [inventory](2026-12-02-data-inventory.md) and [spread verification](2026-12-02-spread-verification.md).

[Pre-registration](../../ml/altitude_turnaround_preregistration.md) · [Producer](../../ml/schedule_studies.py) · [Full estimates, model terms and coverage](../../ml/altitude_turnaround_study_facts.json)
