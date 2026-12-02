# The fourth stop on a road trip

**Verdict.** The association did not replicate under the registered seven-test rule.

Visitor margin on stop four or later minus visitor margin on stop one. Intermediate stops are excluded.

| Period | ET dates | Games / dates | Estimate | Marginal 95% CI | Raw p | Holm p |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Discovery | 2002-10-29 to 2018-04-11 | 12,110 / 2,525 | +0.815 | +0.249 to +1.381 | 0.0048 | 0.0335 |
| Holdout | 2018-10-16 to 2026-04-12 | 5,495 / 1,239 | -0.306 | -1.162 to +0.551 | 0.4840 | 1.0000 |

**What a fan would say.** Visiting teams did better late in a trip in the earlier seasons. The direction reversed in later seasons. A fourth stop alone is a poor reason to predict a loss.

## Design and interpretation

Away status includes physical neutral-site workload in the sequence. The published targets exclude neutral venues. The inclusive stored streak agreed with the independently ordered physical sequence on every eligible target. Opponent order and itinerary can differ.

- Pre-game predictors, a season reset for histories and no selection on wins. Team outcomes, including losses, enter the model. The denominator is the complete-case cohort for this specific contrast.
- Date-clustered sandwich standard errors. The displayed intervals are individual 95% intervals. Holm covers all seven primary questions separately in each period. Replication requires the same sign and both corrected p-values below .05.
- Historical discovery facts were frozen in `2e23dd0d` before fitting the holdout model. The original historical data have been studied for other questions. The 2026–27 minutes cohort had no previous minutes/outcome test in this thread.
- Observational estimates. Schedule assignment, season/roster changes and time-varying team strength limit causal interpretation. The historical artifact is tied to frozen bytes by the surviving model receipt; the current feature receipt is missing.

**Reproduce.** Run `python ml/schedule_studies.py discovery`, preserve the discovery commit, then `python ml/schedule_studies.py holdout` from the root using the research venv. The family producer writes this study’s own JSON and corrects its p-value with the six sibling tests. The inputs and offline cache steps are in the [inventory](2026-12-02-data-inventory.md) and [spread verification](2026-12-02-spread-verification.md).

[Pre-registration](../../ml/road_sequence_preregistration.md) · [Producer](../../ml/schedule_studies.py) · [Full estimates, model terms and coverage](../../ml/road_sequence_study_facts.json)
