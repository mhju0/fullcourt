# Coming home after four road stops

**Verdict.** The association did not replicate under the registered seven-test rule.

Home margin on the first game home after at least four away appearances, compared with other home games.

| Period | ET dates | Games / dates | Estimate | Marginal 95% CI | Raw p | Holm p |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Discovery | 2002-10-29 to 2018-04-11 | 19,341 / 2,571 | -0.241 | -0.933 to +0.451 | 0.4952 | 1.0000 |
| Holdout | 2018-10-16 to 2026-04-12 | 9,409 / 1,255 | -1.080 | -2.113 to -0.048 | 0.0402 | 0.2011 |

**What a fan would say.** The long trip home made a worse home result plausible in recent seasons. The earlier seasons gave little support for a repeatable letdown.

## Design and interpretation

Scheduled away appearances do not establish where players slept. A home opener with no prior road streak is in the comparison arm. Different opponents on a homecoming remain a concern.

- Pre-game predictors, a season reset for histories and no selection on wins. Team outcomes, including losses, enter the model. The denominator is the complete-case cohort for this specific contrast.
- Date-clustered sandwich standard errors. The displayed intervals are individual 95% intervals. Holm covers all seven primary questions separately in each period. Replication requires the same sign and both corrected p-values below .05.
- Historical discovery facts were frozen in `2e23dd0d` before fitting the holdout model. The original historical data have been studied for other questions. The 2026–27 minutes cohort had no previous minutes/outcome test in this thread.
- Observational estimates. Schedule assignment, season/roster changes and time-varying team strength limit causal interpretation. The historical artifact is tied to frozen bytes by the surviving model receipt; the current feature receipt is missing.

**Reproduce.** Run `python ml/schedule_studies.py discovery`, preserve the discovery commit, then `python ml/schedule_studies.py holdout` from the root using the research venv. The family producer writes this study’s own JSON and corrects its p-value with the six sibling tests. The inputs and offline cache steps are in the [inventory](2026-12-02-data-inventory.md) and [spread verification](2026-12-02-spread-verification.md).

[Pre-registration](../../ml/homecoming_preregistration.md) · [Producer](../../ml/schedule_studies.py) · [Full estimates, model terms and coverage](../../ml/homecoming_study_facts.json)
