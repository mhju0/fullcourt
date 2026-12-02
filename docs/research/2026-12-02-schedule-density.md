# Four games in six nights

**Verdict.** The association did not replicate under the registered seven-test rule.

Home margin for a one-unit change in away-minus-home four-in-six flags, adjusted for consecutive nights.

| Period | ET dates | Games / dates | Estimate | Marginal 95% CI | Raw p | Holm p |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Discovery | 2002-10-29 to 2018-04-11 | 19,341 / 2,571 | +0.283 | -0.012 to +0.579 | 0.0601 | 0.2403 |
| Holdout | 2018-10-16 to 2026-04-12 | 9,409 / 1,255 | +0.572 | +0.085 to +1.060 | 0.0214 | 0.1444 |

**What a fan would say.** A crowded week was associated with a modest shortfall in both periods. The evidence did not clear the seven-test threshold.

## Design and interpretation

Both indicators are pregame calendar features. Two teams in the same density state contribute zero to the contrast. Matchup ordering, travel and coaching can still differ.

- Pre-game predictors, a season reset for histories and no selection on wins. Team outcomes, including losses, enter the model. The denominator is the complete-case cohort for this specific contrast.
- Date-clustered sandwich standard errors. The displayed intervals are individual 95% intervals. Holm covers all seven primary questions separately in each period. Replication requires the same sign and both corrected p-values below .05.
- Historical discovery facts were frozen in `2e23dd0d` before fitting the holdout model. The original historical data have been studied for other questions. The 2026–27 minutes cohort had no previous minutes/outcome test in this thread.
- Observational estimates. Schedule assignment, season/roster changes and time-varying team strength limit causal interpretation. The historical artifact is tied to frozen bytes by the surviving model receipt; the current feature receipt is missing.

**Reproduce.** Run `python ml/schedule_studies.py discovery`, preserve the discovery commit, then `python ml/schedule_studies.py holdout` from the root using the research venv. The family producer writes this study’s own JSON and corrects its p-value with the six sibling tests. The inputs and offline cache steps are in the [inventory](2026-12-02-data-inventory.md) and [spread verification](2026-12-02-spread-verification.md).

[Pre-registration](../../ml/schedule_density_preregistration.md) · [Producer](../../ml/schedule_studies.py) · [Full estimates, model terms and coverage](../../ml/schedule_density_study_facts.json)
