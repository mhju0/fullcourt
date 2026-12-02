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

## December 2, 2026 research handoff

[Spread verification](2026-12-02-spread-verification.md) · [Data inventory](2026-12-02-data-inventory.md) · [Literature](2026-12-02-literature.md) · [Candidate questions and planning power](2026-12-02-candidates.md) · [Product opportunities](2026-12-02-product-opportunities.md) · [Proposed decisions](2026-12-02-proposed-decisions.md)

| Confirmatory question | Pre-registration | Producer | Facts | Result |
| --- | --- | --- | --- | --- |
| Home after a long trip | [Protocol](../../ml/homecoming_preregistration.md) | [Family producer](../../ml/schedule_studies.py) | [Estimates](../../ml/homecoming_study_facts.json) | [Report](2026-12-02-homecoming.md) |
| Fourth road stop | [Protocol](../../ml/road_sequence_preregistration.md) | [Family producer](../../ml/schedule_studies.py) | [Estimates](../../ml/road_sequence_study_facts.json) | [Report](2026-12-02-road-sequence.md) |
| Four games in six nights | [Protocol](../../ml/schedule_density_preregistration.md) | [Family producer](../../ml/schedule_studies.py) | [Estimates](../../ml/schedule_density_study_facts.json) | [Report](2026-12-02-schedule-density.md) |
| Overtime turnaround | [Protocol](../../ml/overtime_turnaround_preregistration.md) | [Family producer](../../ml/schedule_studies.py) | [Estimates](../../ml/overtime_turnaround_study_facts.json) | [Report](2026-12-02-overtime-turnaround.md) |
| Altitude on consecutive nights | [Protocol](../../ml/altitude_turnaround_preregistration.md) | [Family producer](../../ml/schedule_studies.py) | [Estimates](../../ml/altitude_turnaround_study_facts.json) | [Report](2026-12-02-altitude-turnaround.md) |
| Shot mix and making | [Protocol](../../ml/shot_mix_preregistration.md) | [Family producer](../../ml/schedule_studies.py) | [Estimates](../../ml/shot_mix_study_facts.json) | [Report](2026-12-02-shot-mix.md) |
| Previous-game minutes | [Protocol](../../ml/previous_minutes_preregistration.md) | [Family producer](../../ml/schedule_studies.py) | [Estimates](../../ml/previous_minutes_study_facts.json) | [Report](2026-12-02-previous-minutes.md) |

Protocols are frozen in `1aea7bb8`; discovery-only estimates are frozen in `2e23dd0d`. From the repository root use the research interpreter in `.local/spread-research-2026-12-02/venv/bin/python` to run `ml/schedule_studies.py discovery` then `ml/schedule_studies.py holdout`. Reruns use the frozen historical hashes and the bounded fresh-season cache. The [schedule examples](../../ml/schedule_context_facts.json) and [producer](../../ml/schedule_context.py) are descriptive. The [independent spread reconstruction](../../ml/verify_spread.py), [parsing audit](../../ml/audit_spread_sources.py), [report audit](../../ml/spread_report_audit.py) and [fidelity replay](../../ml/replay_spread_fidelity.ts) have separate records linked in the verification report.

[December 3 owner follow-up: team schedules, player minutes and streaks](2026-12-03-team-and-player-direction.md) records the narrower product direction after the owner accepted the eight recommendations.
