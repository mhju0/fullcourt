# Research evidence

Dated results describe the dataset and protocol recorded at that time. They do not claim live
coverage. Current officiating figures come from the [publication pipeline](../OFFICIATING.md).

| Question | Record |
| --- | --- |
| Does rest advantage say anything the point spread doesn't? | [Results, 2026-12-02](2026-12-02-spread-results.md), [plan](2026-12-02-spread-research-plan.md) |
| Why is current-season Shot Value missing? | [Collection diagnosis, 2026-10-30](2026-10-30-shot-value-collection.md) |
| Can ESPN or hoopR replace the shot source? | [Measured source comparison, 2026-10-30](2026-10-30-shot-source-comparison.md) |
| Do stored fatigue scores and picks follow from the stored games? | [Recompute audit, 2026-10-11](2026-10-11-fatigue-recompute-audit.md) |
| Is NBA home advantage shrinking over time? | [Home advantage trend, data and research](2026-09-11-home-advantage-trend.md) |
| What fan questions motivated Officiating? | [Fan questions](2026-09-06-referee-fan-questions.md) |
| What did the initial season show? | [Season study](2026-09-06-l2m-season-study.md), [validation](2026-09-06-l2m-validation.md) |
| Does the result hold across three seasons? | [Three-season study](2026-09-06-l2m-three-season-study.md), [generated comparison](2026-09-06-l2m-three-season-comparison.md), [earlier-season validation](2026-09-06-l2m-earlier-seasons-validation.md) |
| What limits the interpretation? | [Source context](2026-09-06-officiating-source-context.md), [season context](2026-09-06-l2m-three-season-context.md) |
| What did secondary research find? | [Secondary analyses](2026-09-06-referee-season-secondary.md) |

Companion JSON, assignment-correction records, and duplicate-assessment reviews are inputs or
reproducibility evidence, not redundant exports to delete. Producers and protocols live in
[ml/](../../ml/README.md). Raw snapshots are local under `ml/data/l2m-research/`; the refresh
workflow also retains source artifacts for its configured retention period.

Selected late-game reviews cannot establish whole-game accuracy or individual-official blame.
Beneficiary summaries did not pass source-integrity checks, so helped/hurt rankings are not
published. Preserve those limitations when adding seasons.
