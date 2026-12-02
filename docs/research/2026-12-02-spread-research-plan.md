# Rest advantage against the betting line: research plan

Status: **superseded by the pre-registration and results.** Pre-registration:
[ml/spread_preregistration.md](../../ml/spread_preregistration.md). Results:
[2026-12-02 results](2026-12-02-spread-results.md). Kept as the record of the original plan.

## Why

**Correction, 2026-12-02.** The original plan attributed 59.8% to rested teams at home. That figure belongs to a counterfactual that called either venue. The actual rested-at-home group won 17,182 of 28,117 games (61.1%) against a 59.9% home baseline. Win rate alone cannot separate rest, venue and team strength. [Published splits](../../ml/rest_split_facts.json) · [Verification](2026-12-02-spread-verification.md)

An outside reader (Roland, 2026-12) suggested the stronger test: does rest advantage tell us
anything the closing point spread doesn't already price? The spread is the market's best
estimate of the margin, built from strength, injuries, home court and schedule. If rest
advantage still predicts margin *beyond* the spread, it measures something the market misses.
If it doesn't, that is a clean null of the kind ADR 0009 publishes.

He asked two more questions:

1. What would a team on the short-rest side do differently to improve its chances?
2. Do rested home teams that win share characteristics?

Both are worth answering, but as written they select on the outcome. This plan reframes them
as interactions and mechanisms (sections Q2 and Q3).

## Scope boundary

The odds feed was excluded from product scope (ROADMAP item 18, D-110). This plan proposes an
**offline research dataset** only: raw files under `ml/data/odds/` (gitignored), no database
write, no daily pipeline, and no odds shown on any product page. That still reverses part of a
settled decision, so it needs a new D-entry before data collection. The existing
`home_moneyline`/`away_moneyline` columns (migration 0003, unread, not in `schema.ts`) stay
untouched.

## Source probe (2026-12-02)

ESPN `summary?event=` `pickcenter`, five games from one mid-season date per season. Raw JSON in
`ml/data/odds/espn-probe-2026-12-02/`.

| Seasons | What ESPN returns |
| --- | --- |
| 2007-08 to 2011-12 | Nothing |
| 2012-13 to 2022-23 | `consensus` (unknown method) plus numberfire and teamrankings, which are prediction sites, not books. No open/close. |
| 2023-24 to 2024-25 | Nothing |
| 2025-26 to 2026-27 | DraftKings with open and close lines |

ESPN alone gives about 1.3 seasons of real closing lines. Too few for a study.

Candidates for earlier seasons, found by search and **not yet opened or verified**:

- SportsbookReviewsOnline per-season spreadsheets, 2007-08 to 2022-23. The original site now
  returns 404; copies survive on the Internet Archive, Kaggle and GitHub mirrors.
- hoopR-nba-data: consensus closing spread and total from The Odds API, from the 2020 restart
  onward, keyed by ESPN game ID. The repo already uses hoopR releases.
- Odds Warehouse (paid): 2006-2026, opening and closing spreads.

Before trusting any of them: check the licence, check per-season completeness, and compare ~20
overlap games against the ESPN DraftKings close (2025-26) to confirm the "closing" label.

## Q1. Does the spread already price rest? (primary)

**Sign convention.** `home_spread` is negative when the home team is favoured. Market-expected
home margin is `-home_spread`.

**Primary outcome:** the ATS residual `R = home_margin + home_spread` (actual margin minus the
market's expected margin). It is continuous, so it has far more power than cover/no-cover.

**Predictor:** the ratified `rest_advantage` as stored. No refit and no new weights
(`src/lib/fatigue.ts` rule, ADR 0006).

**Cohort:** regular-season `publishableGames()`, neutral sites excluded, games joined on ESPN
ID where possible, otherwise ET date plus both teams (`formatEasternDateKey()`). Each season
reports unmatched rows; none are dropped silently.

**Tests:**

1. `R ~ rest_advantage`, standard errors clustered by game date. H0: slope = 0.
2. The same slope inside the called group (`isCalledSide()`) and in each edge size (small,
   medium, large, from the glossary).
3. Does the market move with rest? Fit `-home_spread ~ rest_advantage + strength` and
   `home_margin ~ rest_advantage + strength` on the same games. Equal rest slopes mean the
   market prices rest fully. A smaller market slope means it underprices rest, and so on.
   `strength` is the existing `d_strength` from the model table.
4. Where open lines exist: does the line move toward the rested side between open and close?
   That would show rest information (rest days, rest announcements) arriving late.
5. Secondary: cover rate for the rested side against 50% and against 52.38% (the −110
   break-even). Pushes excluded.

**Holdout:** choose the analysis seasons now. Keep the two most recent complete seasons
(2024-25, 2025-26) untouched until the main result is written, then run once as a confirmation.
2026-27 accrues as a live out-of-sample season.

**Expected result, stated in advance:** most likely the market prices back-to-backs and travel
well, and the residual slope is small or zero. That is still the answer to Roland's question,
and it is publishable as a measured null.

## Q2. Which situations does the market misprice? (interactions)

"Characteristics of rested home teams that win" conditions on winning. The honest version:
across *all* rest-edge games, does the ATS residual depend on these team features, measured
before tip-off?

Fixed list, each as `R ~ rest_advantage × feature`:

| Feature | Source |
| --- | --- |
| Strength gap / favourite vs underdog | `d_strength`, spread sign |
| Rotation depth (minutes share outside the top 7, trailing 10 games) | hoopR player box scores |
| Pace (trailing possessions) | team box scores |
| 3PA rate (shooting-dependent teams may fade more when tired) | team box scores |
| Missing players / availability | `ml/availability_*` |
| Which fatigue term drives the edge: back-to-back vs travel vs density | model-table components |

Six interactions, Holm correction across them. Anything outside this list is labelled
exploratory and reported as such.

## Q3. What could a tired team do? (mechanisms, not prescriptions)

The data is observational, so it can't say "do X and you'll win." It can say *where* tired
teams lose ground, which is what a coaching staff would act on:

- **Which box-score lines deteriorate** with rest advantage, after the spread: eFG%, 3P%,
  free-throw rate, turnovers, offensive rebounding, opponent eFG%. The Shooting surface
  already measures eFG with rest at player level. This is the team-level version.
- **Minutes management:** do short-rest teams that spread minutes (starters below their
  average, deeper bench) beat the residual more than teams that don't? Previous-game starter
  minutes are known before tip-off, so this is a pre-game variable, not an outcome.
- **Load management:** when a star sits on the second night of a back-to-back, does the market
  already account for it (it should), and what does the rest of the roster do?

Results are reported as associations with their confounders named, never as advice to coaches.

## Order of work

1. Owner decisions (below).
2. Fetch and verify the chosen source; build `ml/data/odds/closing_lines.csv` with a
   provenance receipt like the fatigue export chain.
3. Join report only: match rate per season, unmatched rows, spread sanity checks (mean home
   spread by era against known home-court values). Outcomes not opened.
4. Pre-registration file `ml/spread_preregistration.md` fixing Q1 and Q2 exactly, committed
   before the first outcome join.
5. Q1 producer `ml/spread_test.py`, report and JSON. Then Q2, then Q3.
6. Publication decision afterwards (Behind the Data section, per ADR 0009).

## Owner decisions needed

1. Record the odds-scope change as research-only (new D-entry, ROADMAP item 18 update).
2. Pick the source and seasons (free SBR mirror plus hoopR consensus, or paid).
3. Whether a result, null or not, is published on the site or stays a research record.
