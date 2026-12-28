# FullCourt — Decision Ledger

Chronological. Each entry records **what was decided, what it replaced, why, what changed
afterwards, and where the state is now.**

This file exists because the most expensive knowledge in this project is not what the code does —
Git shows that — but **why it does it, and what was tried and undone.** Several decisions here
were reversed, and a reader who only sees the current code will re-propose the reversed version.

**Status vocabulary**

| Status | Meaning |
| --- | --- |
| **ACTIVE** | in force now |
| **REVERSED** | shipped, then deliberately undone |
| **SUPERSEDED** | replaced by a later decision |
| **DEFERRED** | decided to postpone, with a condition for revisiting |
| **EXPERIMENTAL** | run to learn; result kept, change not shipped |
| **ABANDONED** | tried, found wrong, dropped |
| **UNKNOWN** | the record does not settle it |

**Evidence markers.** `path/file.ts`, `PR #n`, `ADR 000n`, or **(conversation-only)** where the
rationale exists nowhere in the repo. The formal ADRs in [`adr/`](adr/) carry detailed rationale
for the ten decisions they cover; this file places them in sequence and carries everything that
never got an ADR. Current source/tests and Git take precedence when establishing implementation
state (D-48).

---

## June – July 2026 · foundations

### D-01 · Rest days are computed from `games`, not stored or sourced separately — **ACTIVE**
The alternative was a separate rest/travel feed. Rejected because `games` already carries the ET
date and the venue, so any second source is a synchronization liability with no new information.
*Evidence:* ADR 0001.

### D-02 · hoopR over basketball-reference and `stats.nba.com` — **ACTIVE**
**Previous approach:** scraping basketball-reference directly.
**Why changed:** B-Ref's ToS §5(i)/(ii)/(j) forbids automated bulk access; `stats.nba.com` times
out from every datacenter tried. hoopR/sportsdataverse is a licensed redistribution that is
reachable and stable.
**Current:** B-Ref is used **by hand only**, never by a script.
*Evidence:* ADR 0002.

### D-03 · Fatigue inputs are limited to the ESPN era — **ACTIVE**
Earlier seasons lack tip-off times, so a back-to-back's *turnaround* cannot be measured. Rather
than silently degrade, the model bounds its own inputs.
*Evidence:* ADR 0003.

### D-04 · The playoff ingest gates on the `004` id prefix — **ACTIVE**
Playoff rows were arriving tagged `regular`. Fixed 2026-06-29; verified at **0 tag mismatches**.
The durable lesson: **validate ingest isolation on `002`-prefix counts**, not on totals.
*Evidence:* `scripts/fetch_playoffs.py`; **(conversation-only)** for the validation method.

### D-05 · Play-in games have their own row type — **ACTIVE**
The original conversation-only entry claimed tagging was deferred. The takeover audit found
that claim contradicted by both source and Git history: `scripts/fetch_play_in.py` ingests
`005`-prefix games with `game_type='play_in'`. They provide the previous-game context for
playoff entry rest; they are not series-model targets.
*Evidence:* `scripts/fetch_play_in.py`, `ml/compute_series_features.py`, commit `05c5b23`.

### D-06 · Shot Quality: plain logistic regression → gradient boosting — **SUPERSEDED**
**Decided (SQ-4):** an xeFG% logit over shot features.
**Result:** it **lost to the zone baseline** — an honest negative, recorded rather than buried.
**Superseded (SQ-4b):** a GBM beat the zone baseline by 0.81% log-loss and became the shipped
model.
*Evidence:* `docs/archive/SHOT_QUALITY_DESIGN.md`; **(conversation-only)** for the SQ-4 loss.

### D-07 · Git history was reportedly rewritten to strip Claude trailers — **SUPERSEDED**
The historical record describes a `filter-branch` rewrite on 2026-07-27. The procedure itself
is **conversation-only**. Its accompanying commit-attribution preference is not inherited by
the clean-slate takeover (D-48).

---

## Late July 2026 · the model gets its rules, and four modules ship

### D-08 · The fatigue coefficients are ratified and frozen — **ACTIVE**
**Decided 2026-07-29.** Eight rules, hand-set coefficients, ratified **before** the backtest ran.
**Why:** tuning the coefficients against the backtest the site publishes would make the published
result circular. This is the single most important integrity rule in the project.
**What changed since:** exactly one constant has moved — D-19. The file's *interface* is not
frozen (ADR 0005 reshaped it deliberately); only the numbers are.
*Evidence:* `src/lib/fatigue.ts`, ADR 0005, `CLAUDE.md`.

### D-09 · Season exclusions belong to the module that objects, not to ingest — **ACTIVE**
**Previous approach:** one global exclusion window applied at ingest — 2019-20 (the COVID bubble)
was simply not ingested.
**Why changed:** different modules have different tolerances, and ingest deleting data forecloses
every module's choice. **Ingest records what was played.**
**Current:** 2019-20 is in `NBA_SEASONS` (admitted 2026-07-30); each module decides what it may
read. Three rules replaced the one window.
*Evidence:* ADR 0004 + two follow-ups.

### D-10 · The win-total market check is published as a NULL, on purpose — **ACTIVE**
Backtest across 884 team-seasons returned **r = −0.016**. It shipped anyway, as a result rather
than a failure. This is the first instance of what later became ADR 0009.
*Evidence:* `scripts/fetch_win_totals.ts`, `/behind-the-data`.

### D-11 · Referee Effect was built, then held back from publishing — **REVERSED**
**Decided 2026-07-30:** the module was complete but `/referees` was stubbed with an "in progress"
card, and `CLAUDE.md` carried a hard ban on publishing it.
**Why:** an editorial gate, not an engineering one — the per-official figures needed a caveat
frame before they could be quoted.
**Reversed 2026-08-22** (D-33). The `inProgress` nav flag and the IN PROGRESS tag existed only
for this one entry and were **deleted with it** rather than left unused.
**Current:** `/referees` is live. **Restoring the in-progress card is now the mistake.**
*Evidence:* PR #49, `src/lib/primary-navigation.ts`.

### D-12 · Schedule Disparity ships as the fourth module, and never ranks across eras — **ACTIVE**
`/schedule` publishes net rest edge with **two season lists** and no cross-era ranking, because
schedule structure changed too much for a 1987 team and a 2024 team to share a leaderboard. The
NBA Cup makes it 80-of-82 for affected teams.
*Evidence:* `/schedule`, ADR 0008.

### D-13 · The RA threshold float boundary is left unfixed — **SUPERSEDED by D-87**
Published `RA ≥ N` counts sit about one game below a naive SQL check, because
`2.76 − 0.76 = 1.9999999999999998`. Site-wide. **Deliberately not fixed**, and it does **not**
break the `/analysis` ↔ `/season` invariant.
*Evidence:* **(conversation-only)**.

### D-14 · A brand kit and a "GPT-taste" dark restyle were both declined — **ABANDONED**
Proposed during the 2026-07-28 nav/design pass; the owner declined both. Not a deferral.
*Evidence:* **(conversation-only)**.

### D-15 · `pnpm-workspace.yaml` is the home for dependency overrides — **ACTIVE**
Settled by the 2026-07-30 security audit. All CVE pins live there, each commented with its
advisory.
*Evidence:* `pnpm-workspace.yaml`.

### D-16 · The `/season` spec was approved and pushed before being implemented — **SUPERSEDED**
Approved 2026-07-30 (commit `8c23161`) as a spec only. Three findings shaped it: per-season RA ≥ 5
is only ~46 games; "win% when rested" is a standings table; single-season player rest splits are
noise. Implemented later; the page now exists.
*Evidence:* `/season`, **(conversation-only)** for the three findings.

---

## August 2026 · the measurement decisions

### D-17 · Light → dark → light — **REVERSED**
The app was light, went dark, and came back to light ("Broadcast"). **Do not reintroduce a dark
token set** without reading `docs/FRONTEND.md`. The single exception is `/`, and since 2026-08-28
the header joins that dark **on `/` only**, via the scoped `fc-chrome-front` class — never a
global re-theme.
*Evidence:* `docs/FRONTEND.md`, `src/app/globals.css`.

### D-18 · `isCalledSide` — the model only calls a game when the fresher team is home — **ACTIVE**
**Previous approach:** every game where one team was fresher counted toward the headline,
including games where the rested team was the *visitor*.
**Why changed:** those are a different bet, and pooling them mixed two populations.
**Effect on the headline:** 55.5% → 61.2%.
**Current:** rested-visitor games are published as their own row, in full, never pooled.
*Evidence:* `src/lib/rest-advantage-evidence.ts` (2026-08-02).

### D-19 · `ALTITUDE_MULTIPLIER` 1.15 → 1.29 — the one ratified constant that moved — **ACTIVE**
**Decided 2026-08-02**, approved by the owner. The first ratified coefficient ever changed on
measured evidence.
**Why:** the absolute scale of a fatigue score is arbitrary — only ratios between terms carry
meaning. Measured on **final margin** across 35,458 games, altitude is 1.358 points and a
back-to-back 1.759, a ratio of 0.772; in the model the ratio was 0.405. Altitude was charging
about half what it should.
**What keeps it non-circular:** it was fitted against **final margin**, not against the win rates
the site publishes.
**Deliberately not moved with it:** `ALTITUDE_CARRYOVER_MULTIPLIER`, measured at 0.003.
**Knowingly still wrong:** the *shape*. A multiplier means thin air costs a busy team more than a
rested one, where the measurement says the effect is flat. Fixing that means making altitude
additive — the model rewrite ADR 0006 declined on its own evidence.
*Evidence:* `src/lib/fatigue.ts` (the constant's own docblock), ADR 0006.

### D-20 · Fitted fatigue weights — measured, and the model was **not** changed — **EXPERIMENTAL**
**Decided 2026-08-02:** suspend the coefficient ban once, deliberately, to find out whether
fitted weights beat the ratified ones.
**Result:** **they do not, by enough to matter.** The initial conditional fit gave travel,
rest and workload zero or negative weights; that was not evidence that those terms contributed
nothing to the shipped model's call selection.
**What shipped:** nothing. The harness was kept; the model was left alone.
**Later correction:** the 2026-08-02 amendment to ADR 0006 **retracted** the initial
"travel carries nothing" reading: travel adds little independent information once correlated
terms are known, but contributes useful calls. The ratified model remains in place.
**How to use this:** answer questions of this shape with the harness, never a database recompute.
The middle step (`ml/prepare_fatigue_dataset.py`) is **not optional** — skipping it fails
*silently* against a stale `fatigue_model_table.csv` left on disk from this very run.
*Evidence:* ADR 0006, `ml/`.

### D-21 · Availability Cost ships with no database table — **ACTIVE**
`/availability` (2026-08-02) established the **"facts JSON" pattern**: a committed generated
artifact + typed TS constants + a test pinning the two together. Headline: a missing best player
costs **2.86 points ≈ home court**.
*Evidence:* `src/lib/availability-facts.ts` and its test.

### D-22 · Every published rate is read against a venue baseline — **ACTIVE**
**Previous approach:** rates plotted against a **50% coin-flip zero line**.
**Why changed:** home teams win ~59.9% of all games regardless of rest, so a 61.2% headline
against 50% credited the model with roughly **ten points of home court it did not produce**.
**Current:** `AnalysisResponse.venueBaseline` carries it, and the season chart uses **each
season's own**, because home court ran from 67.9% (1987-88) to 54.3% (2023-24).
**Never reintroduce a 50% zero line.**
*Evidence:* 2026-08-06; `src/lib/rest-split-facts.ts`.

### D-23 · Two published absolutes were retired — **REVERSED**
*"Rest alone never outweighs home court at any magnitude"* and *"no threshold rescues it"* were
both published claims. Measured and **retired 2026-08-06**: each was an absolute resting on a
pooled 41-season rate. **Do not restate either.** `src/lib/rest-split-facts.ts` and its test hold
what replaced them.

### D-24 · "What the schedule was worth" ships; the actual/difference columns were refused — **ACTIVE**
Added to `/season` and `/schedule` on 2026-08-07. The **swing column carries a venue confound**,
and the proposed "actual" and "difference" columns were **refused** because they would have read
as attribution the data cannot support.
*Evidence:* **(conversation-only)** for the refusal.

### D-25 · The "Front Office" design direction — **ACTIVE**
Adopted 2026-08-09 from a set of mocked directions: light, professional, data-focused. **The
playful direction was rejected.** Established the poles-vs-chrome color grammar (rose/teal poles
with a second **text-grade** cut for AA contrast).
*Evidence:* `docs/design/BRAND_GRAMMAR.md`, `docs/FRONTEND.md`.

### D-26 · The first-visit onboarding guide was removed — **REVERSED**
Removed 2026-08-11. Two things went with it rather than being left orphaned: the
`guideDescription` sentences on every nav entry, and Playwright's `storageState` fixture (which
existed only to dismiss the modal).
*Evidence:* `src/lib/primary-navigation.ts`, `playwright.config.ts`.

### D-27 · The two-rail / one-scale alignment law — **ACTIVE**
Shipped 2026-08-11 into `docs/FRONTEND.md`. A badge-height revert candidate was noted and not
taken.
*Evidence:* `docs/FRONTEND.md`.

### D-28 · `/` becomes the marketing front door; `/about` is absorbed; `/games` is the board — **ACTIVE**
**Previous approach:** `/` was the games board and `/about` was a separate page.
**Why changed:** the front door and the daily tool are different jobs with different audiences.
**Current:** `/about → /` and `/upcoming → /games` are **307** redirects in `next.config.ts`; the
first nav tab is `/games`, not `/`, so a returning visitor typing the bare domain reaches the
board in one click. The h1 inversion trap here bit twice.
*Evidence:* PRs #22–#24, `next.config.ts`, `src/lib/primary-navigation.ts`.

### D-29 · Unused exports were measured and deliberately left undeleted — **ACTIVE (deliberate non-action)**
Scanned 2026-08-12. Deleting them was judged not worth the churn. Recorded so the scan is not
repeated as if it were new.
*Evidence:* **(conversation-only)**.

### D-30 · Docs ship in the same PR as the code — **ACTIVE**
**Why:** the rule was violated across **all six PRs of 2026-08-13** (fixed retroactively in #42)
and again by the redesign round (ROADMAP.md, caught 2026-08-30). `FRONTEND.md` and
`TESTING_AND_CICD.md` are the two that get missed.
*Evidence:* PR #42; **(conversation-only)**.

### D-31 · The front-door scroll animation shipped, then was retired — **REVERSED**
**Shipped 2026-08-14** (PR #44, issue #29): a GSAP pin with scrubbed scroll animation.
**Two bugs it shipped with:** `gsap.from` left **six cards invisible**, and the inline resting
state broke `prefers-reduced-motion`.
**Retired 2026-08-20** (PR #48) in favour of "front door calm" — the pin and the scrubs are gone.
The process that produced the replacement (grill → prototype → implement) is itself worth
reusing, and it produced the **hairlines-below-text** rule.
**Current:** motion is limited to five sanctioned moments (ADR 0010) and a route cross-fade via a
**manual `document.startViewTransition` wrapper** (`src/lib/route-transition.ts`) — deliberately
*not* Next's experimental flag.
*Evidence:* PRs #44, #48; ADR 0010.

### D-32 · The UI/UX checklist replaces re-surveying — **ACTIVE**
A field survey of major US/KR sports properties (2026-08-15) produced four adoptions and
`docs/UIUX_CHECKLIST.md` (PR #45). **The rule is: extend the checklist, do not re-survey.**
Refusals are recorded with reasons — notably `maximum-scale` on the viewport (refused; ESPN, NBA,
Naver and KBL all preserve pinch-zoom), and a VoiceOver walkthrough refused 2026-08-30 with an
explicit *"do not silently reopen this row"*.
*Evidence:* `docs/UIUX_CHECKLIST.md`.

### D-33 · `/referees` is published — **SUPERSEDED by D-60** (the module is published as `/officiating`; `/referees` redirects)
**Decided 2026-08-22**, on the owner's explicit instruction, after being held back since
2026-07-30. Publishing or unpublishing a route is a deliberate product act, **never a side effect
of a docs change** — if a stale doc says otherwise, the doc is wrong.
**The caveat that made publication possible, and which must travel with every figure:** quote a
per-official number only beside the count chance produces at the same bar, and keep the note that
**three officials work every game** and the data credits all three, so a per-official figure cannot
isolate one official's effect. (Amended 2026-10-15, D-91: the earlier "about a third of the effect"
had no derivation anywhere in the repo.)
Enforced by `referee-legends.test.ts` and `referee-timing.test.ts`.
*Evidence:* PR #49.

### D-34 · The referee pre-registration was overturned by its own addendum — **SUPERSEDED**
ADR 0007 pre-registered the referee axes and initially reported axis A as null. The **2026-08-22
addendum overturns that null.** Read the addendum, not just the ADR body.
*Evidence:* ADR 0007.

### D-35 · The time-zone / circadian test came back null and was published — **ACTIVE**
Pre-registered, returned null, and **published at `/behind-the-data/time-zones`** on 2026-08-22.
**The large raw east/west split is a strength confound, not a circadian effect** — that is the
finding, and it is the reason the page exists.
*Evidence:* `src/lib/timezone-null.ts`, ADR 0009.

### D-36 · The nightly pipeline was dead for half a season while showing green — **ACTIVE (fix unproven)**
**What happened:** `daily_update.py`'s first network call was to `cdn.nba.com`, which 403s. It
raised before updating a score, reading overtime, or recomputing fatigue. **Every in-season run
from at least 2026-05-11 failed there**, while the offseason runs either side showed green
because the season gate short-circuited first.
**Fix (2026-08-18):** rewritten onto ESPN, matching on **(ET date, away, home)** rather than on
ids. Verified historically — 0 writes over already-correct dates, and a perturbed row correctly
repaired.
**Still unproven:** it has never run on a live slate. `docs/LAUNCH_DAY.md` was written 2026-08-27
for exactly this check.
**A second, related trap:** moving a cron's clock invalidates any date it derives from "now" —
`/api/cron/update` wrote nothing for four days after one such move.
*Evidence:* `scripts/daily_update.py`, `docs/LAUNCH_DAY.md`; **(conversation-only)** for the cron
trap.

### D-37 · 2026-27 is seeded from ESPN with `espn-` ids, and the `002…` path was abandoned — **ACTIVE**
1,200 games ingested 2026-08-18 and cross-checked against Fox Sports. Both NBA-owned sources were
re-probed the same day and are still blocked from outside the US **and** from CI runners, so the
`002…`-id ingest path **was not taken and is no longer needed**.
**The known consequence, accepted:** Shooting-by-Rest joins hoopR box scores on `external_id LIKE
'002%'` and will carry no 2026-27 data until those rows are re-keyed —
`scripts/rekey_season_from_hoopr.ts`, built and validated, **waiting on games**.
**Cadence approved 2026-09-05:** monthly from January 2027, plus a final pass after the regular
season ends. Refresh the cache and review a dry run before each application; see
`docs/SEASON_ROLLOVER.md` §9.
**A discovery worth keeping:** a Mozilla user-agent trips Akamai on these endpoints.
*Evidence:* `docs/SEASON_ROLLOVER.md` §9.

### D-38 · Projected fatigue: 2026-27 gets real rest advantage before it is played — **ACTIVE**
**Projected ≠ unplayed** — opening night is *measured*, not projected. The distinction drives the
season-report basis, which reports on a `"schedule"` basis when no game is final yet.
*Evidence:* 2026-08-18; `/season`.

### D-39 · The REST/"Second Key" brand direction shipped, then was withdrawn the next day — **REVERSED**
**Shipped:** direction A1 (PR #51), from a five-direction study.
**Withdrawn the next day:** revert PR #52.
**Current:** the wordmark is **plain full-color W4, on purpose.** **Never re-add the hollow U**
from the direction artifacts.
Of the five directions, C ("THE REST") remains the umbrella answer if the question is ever
reopened; A kept FULLCOURT.
*Evidence:* PRs #51, #52; **(conversation-only)** for the study.

### D-40 · The Split Ink mark and the FULLCOURT optical kerning table — **ACTIVE**
Mark shipped 2026-08-19 (S2/W4/C1/P-D chain, **one geometry source**). Optical kerning adopted
2026-08-24 (PR #64) as **one table in `wordmark-kern.ts` feeding three renderers**. The bench
record notes a C·O variable-font trap. The social-preview upload landed 2026-08-30 and is
verified.
*Evidence:* PR #64, `docs/design/BRAND_GRAMMAR.md`.

### D-41 · The UI redesign was decided at the bench, not in review — **ACTIVE**
Six stages built overnight 2026-08-28→29, merged as a rehearsed queue #69 → #70 → #71 → #72
(a ruling) → #73, with two union-only e2e breaks healed during the rehearsal.
*Evidence:* ADR 0010, PRs #69–#73.

---

## September 2026 · the checkpoint audit and after

### D-42 · An accessibility guard now exists, because three defects shipped without one — **ACTIVE**
**Previous approach:** the 2026-08-24 accessibility pass was a **one-off local script**;
`axe-core` was **not a dependency**, and its report lived in the gitignored `docs/audit/`. The
checklist's "all 20 routes, zero violations" was true when written and stopped being true four
days later with nothing able to say so.
**What it missed:** `design-contrast.test.ts` pins **token** ratios and cannot see a **composited**
one — which is exactly the gap an `opacity: 0.4` rule fell through.
**Current (PR #75):** `e2e/accessibility.spec.ts` (`@axe-core/playwright`, now a devDependency)
and `e2e/layout-integrity.spec.ts`, each walking **all 20 routes at two viewports** — 80 of the
suite's ~250 tests. **Both ran red on the unfixed code first**, by exactly the amounts the audit
measured.
**The durable rule, now in FRONTEND.md:** *a selector that says "any hidden span" is one that is
waiting for the next one.*
*Evidence:* PR #75.

### D-43 · `/api/games/search` is cached at `inSeason` — after the first answer was wrong — **ACTIVE**
**First decision:** `CACHE.historical`, reasoning that it reads the same settled backtest
population `/api/analysis` does.
**Why that was wrong:** `/api/analysis` returns a 41-season aggregate where last night is
invisible among ~39,000 games; this route is `orderBy(desc(games.date))` and paginated, so **page
1 is last night**, and `seasonParam` admits the season in progress as soon as it has one final
game. A day of `stale-while-revalidate` would open the explorer on a list missing the most recent
slate.
**The rule that generalizes:** **the population does not pick the cache policy; the ordering
does.**
*Evidence:* PR #75, `docs/API.md`.

### D-44 · Dropping `shadcn` to `pnpm dlx` — tried, and it is wrong — **ABANDONED**
The audit recommended it to take 38 dev-tree advisories out, on the reading that a scaffolding CLI
ships nothing. **It ships a stylesheet:** `globals.css` line 2 is `@import "shadcn/tailwind.css"`,
so removing the package fails the build with `Can't resolve 'shadcn/tailwind.css'`. Measured,
reverted, and **recorded rather than deleted, because the recommendation reads as sound and the
next person will have the same idea.**
**The generalizable trap: a grep that skips `*.css` will call a build input unused.**
*Evidence:* PR #75.

### D-45 · No index on `games(season)` — measured, and declined — **ABANDONED**
The audit recommended one; the measurement retired the recommendation. A season-scoped scan of all
51,695 rows costs **8.418 ms with `Buffers: shared hit=1123`** — every page already cached, no
disk read to save — inside a `searchRegularSeasonGames({season})` that runs **113 ms**. The index
targets 7% of the *fastest* case. The **slow** case is the unfiltered search (38,955 rows,
~600 ms) and it has **no season predicate for an index to use**.
**The rule: an index on the selective filter cannot speed up the query that omits it.**
If reopened, the cost is the two `latestFatigueSubquery` joins that dedupe all of
`fatigue_scores`, not the scan on `games` (`queries.ts:84-108`).
**Declining is a result, not a deferral** — and a schema change is manual SQL applied by the
human, never by an agent, which is why the measurement had to come before the handoff.
*Evidence:* PR #75.

### D-46 · The ⌘K palette is fetched on first summon — **ACTIVE**
`cmdk` plus the sixteen `@radix-ui/*` packages behind `@radix-ui/react-dialog` were in the chunk
loading on **all twenty routes**, rendering nothing until a key was pressed.
`command-palette-mount.tsx` is the ~1KB doorbell that stays; the palette is a `next/dynamic`
import. Measured on a production build: **48,507 bytes raw / 16,325 gzipped**, absent from the 23
JS files a cold `/games` loads, arriving on ⌘K.
*Evidence:* PR #75.

### D-47 · `pnpm audit --prod` gates CI, and runs **last** — **ACTIVE**
**Decided:** `--prod`, not a bare audit — the dev tree carries ~55 advisories that never reach a
user, 38 of them only through `shadcn`, and **a noisy gate is one everybody learns to skip**.
Production has been at zero since the 2026-08-13 postcss fix, so a red step here is a regression,
not a backlog.
**Changed 2026-09-02:** moved from **first** to **last**. When it ran first it masked real
failures.
**The consequence to recognize on sight:** an overnight advisory can turn `main` red on a
**docs-only** commit — which is exactly what happened with `browserslist` (PR #76). The recipe is
an override in `pnpm-workspace.yaml` plus a lockfile regeneration. **A red `main` on a docs-only
commit is almost always this step.**
*Evidence:* `.github/workflows/ci.yml`, PR #76.

---

### D-48 · Clean-slate Codex takeover — **ACTIVE**
*Partly superseded by D-147 (handoff and Claude environment inventory).*
**Approved 2026-09-05.** The evidence hierarchy is current source/tests → current Git
state/history → this ledger → ROADMAP.md → PROJECT_HANDOFF.md → historical Claude material
when additional context is needed. Formal ADRs retain detailed rationale, interpreted against
current source, tests and Git evidence.

Track a minimal root `AGENTS.md` and the handoff documents. `CLAUDE.md` is historical evidence;
`docs/archive/CLAUDE_ENV_INVENTORY.md` is an archive. Do not inherit or migrate Claude global instructions,
skills, MCP servers, hooks, subagents or preferences without an explicit owner request. The
reviewer-only commit `51588c4` is abandoned; takeover work starts from `origin/main` on a fresh
branch, preserving the local documentation.

Prefer native model capabilities. Only repeated, demonstrated limitations justify proposing
persistent configuration: AGENTS.md for a project-wide instruction, a skill for a reusable
specialized workflow, MCP for an external connection, or Codex config for client/runtime
settings. Update this ledger for significant decisions or reversals, ROADMAP.md for material
roadmap changes, and PROJECT_HANDOFF.md for material high-level state/architecture changes;
routine implementation details do not belong in these documents.
*Evidence:* owner's takeover approval, 2026-09-05.

**Completed 2026-09-05:** pre-existing local skill ports and the reviewer configuration were
archived outside agent discovery; no replacement harness was installed.

### D-49 · Existing playoff grind contracts run in CI — **ACTIVE**
**Approved 2026-09-05.** Retain `ml/tests/test_compute_prior_grind.py` and run it in a separate
unittest discovery step. The previous assumption that it required the full modeling stack was
wrong: only `psycopg2-binary` is imported eagerly. CI constrains that dependency using
`ml/requirements.txt`; the tests use pure functions without database credentials or writes.
*Evidence:* `.github/workflows/ci.yml`, `ml/tests/test_compute_prior_grind.py`.

### D-50 · Verified agent merges — **ACTIVE**
**Approved 2026-09-05.** The owner authorized maintenance audits, fixes, branch cleanup and
verified merges. Vercel deploys `main` directly to production; there is no separate staging gate.
For this flow, check CI and the PR preview before merging, then verify the production deployment.
This does not change the manual schema boundary or authorize model coefficient changes.
*Evidence:* owner's six-part maintenance request; Vercel production and preview deployments
inspected on 2026-09-05.

### D-51 · Season comparison owns its request lifecycle — **ACTIVE**
**2026-09-06.** Following the owner's instruction to implement architecture-review candidate 1,
Model Results keeps threshold selection, filtered acquisition, admission and chart state inside
`SeasonComparison`. The page passes its canonical backtest; the comparison reads maturity from
that unfiltered population. A failed filtered request shows a local failure and explicit retry,
never an empty-measurement claim. Threshold changes remain available while a read fails.
Existing venue baselines, maturity threshold and publication rules are preserved.
*Evidence:* `src/components/analysis-content.tsx`,
`e2e/analysis-season-comparison.spec.ts`.

### D-52 · Missing fatigue measurements are unranked — **ACTIVE**
**Approved 2026-09-06.** In a mixed season, Schedule Edge places unmeasured teams below all
measured teams with no ordinal or bar and a dash for the ranking value. Measured zero is a
real result and remains ranked. A wholly unmeasured season still ranks by net rest edge.
`rankScheduleTeams` owns basis, ordering, values and extremes for the reducer and display;
team-id tie ordering and opener-inclusive schedule value remain unchanged.
*Evidence:* owner's approval of architecture-review candidate 2; `src/lib/schedule-ranking.ts`,
`src/lib/__tests__/schedule-ranking.test.ts`, `e2e/architecture-contracts.spec.ts`.

### D-53 · Same-path navigation skips the cross-fade — **ACTIVE**
**Approved 2026-09-06.** Selecting the current pathname, including query-only or hash-only
changes, navigates normally. Different pathnames retain chrome-only cross-fades and the
one-second fail-open guard. The route-transition module owns pending navigation and observes
completion from the persistent root layout, independently of the navigation display.
Replacement releases the old transition; unrelated or late completion cannot settle a new
one. Reduced motion and unsupported browsers retain normal navigation.
*Evidence:* owner's approval of architecture-review candidate 3; `src/lib/route-transition.ts`,
`src/lib/__tests__/route-transition.test.ts`, `e2e/architecture-contracts.spec.ts`.

---

### D-54 · Antislop setup and shared interaction floors · ACTIVE

Date: 2026-09-06.

The owner requested an audit followed by fixes and installation of all five antislop skills.
The project-local core and companions live in `anti-slop/`, routed by the appended `AGENTS.md`
block. Existing owner decisions and the Front Office brand direction take precedence over
generic skill defaults. This installs no Claude harness configuration.

The audit found keyboard focus resets and mobile targets smaller than 44px despite passing
axe and document-overflow checks. Keep the shared focus indicator outside CSS layers so
component utilities cannot erase it; apply the touch target floor below the mobile navigation
breakpoint. The new browser checks measure the actual focused controls and target boxes.
See `34b8961:anti-slop/audit-001-2026-09-06.md` and `e2e/control-accessibility.spec.ts`.

---

### D-55 · Explanations state the scope of the evidence · ACTIVE

Date: 2026-09-06.

The owner requested an antislop audit and revisions across GitHub description, README, and
all explanations, especially Behind the Data. Existing prose is in scope for this pass.

Use plain descriptions of the measured population and comparison. Distinguish associations
from causal estimates, held-out predictions from in-sample fit, and null tests from proof of
zero effect. Crew records do not identify individual calls or imply an exact one-third effect.
The ablation's 5,994 travel-dependent calls include losses; they are not 5,994 winning predictions.

The public copy, metadata, glossary, and brand voice examples are synchronized. Historical
ADRs, pre-registrations, analysis reports, and design explorations remain records of their
original decisions. This clarification governs current explanations without changing model
coefficients, thresholds, generated analytics, or publication eligibility.

Evidence: `34b8961:anti-slop/audit-002-2026-09-06.md`, `src/app/behind-the-data/`,
`src/components/referee-effect-content.tsx`, `ml/ablate_fatigue_terms.py`.

---

### D-56 · Matchup comparisons explain the venue baseline · SUPERSEDED BY D-57

Date: 2026-09-06.

At the owner's request, expanded Games matchups show two labelled historical win rates:
the rested group and all teams at the same venue. A short explanation states why home or
road is the comparison. Cumulative home thresholds use plain `7+` wording; road rates
continue to pool all rest gaps. These are historical group records, not matchup probabilities.
Sample counts remain in the evidence data and reference analysis, with a method link replacing
inline `n = …`. This supersedes the earlier requirement to print a denominator on every card.
Threshold selection, rate calculations, and model coefficients are unchanged.

---

### D-57 · Historical win rates belong in Model Results · ACTIVE

Date: 2026-09-06.

The owner requested removing matchup win-rate comparisons entirely because repeating them
and their method links cluttered the Games page. Expanded matchups retain the fatigue
breakdown without a replacement footnote. Rest advantage and schedule context remain visible;
the page-level method link remains available. Games no longer requests the historical backtest.
Model Results retains win rates, venue baselines, and sample sizes; Behind the Data retains
methodology and limitations. This supersedes D-56 without changing any analytics calculations.

---

### D-58 · Investigate seasonal officiating data before choosing highlights · ACTIVE

Date: 2026-09-06.

The owner authorized data-first research across the referee questions identified in Reddit
research, prioritizing a cumulative season view of NBA Last Two Minute reports. Start with
2025–26 as the completed-season baseline. Collect and calculate before deciding which few
findings deserve presentation; this does not commit to six sections, a dedicated referee page,
or a production ingestion schedule. Visualization discussion follows the evidence.

Record the study scope before calculations in `ml/l2m_season_preregistration.md`. Separate
regular season, play-in and playoffs, preserve source revisions and denominators, and distinguish
errors in games an official worked from mistakes personally attributed to that official.
League points of emphasis require official sources; observed differences do not establish intent.

Evidence and reproducible research outputs live in `docs/research/`; raw snapshots remain in
ignored `ml/data/l2m-research/`. Existing published analytics and product UI are unchanged.

The owner subsequently requested the same study for 2024–25 and 2023–24 before making major
decisions. `ml/l2m_three_season_extension.md` fixes that extension before collection; the
three-season comparison and validation are in `docs/research/2026-09-06-l2m-three-season-study.md`.
This expands the evidence base without committing to a product presentation.

---

### D-59 · Officiating presentation — ACTIVE

Owner approved the games-first L2M explorer, a league-wide missed-call-share hero, directly
labeled blue/gray split, subordinate season comparison, and source verdicts inside each game.
The claim is share of identified errors, never whistle accuracy. Filters do not alter the
league-wide hero. Team-only filters retain clean games; error-category filters select matching
errors. Future seasons need real data, not invented bar heights. No new animation.

### D-60 · Officiating publication and research archive — ACTIVE

The implementation publishes validated regular-season source snapshots and loads individual
reports on expansion. Failed or incomplete collection cannot replace published data. Previous
referee studies remain at `/behind-the-data/referees/archive`; `/referees` redirects to
`/officiating`. Review a preview before publication. Actions prepares a comparison link when
repository policy blocks bot-created PRs. See [Officiating operations](OFFICIATING.md).

### D-61 · Rest-focused homepage and distinct page ownership — ACTIVE

Homepage findings concern rest/fatigue/schedule; brand story lives at About and secondary
studies at Explore. Games owns matchups, Season Report completed outcomes, Schedule Edge
schedule demands and advantages, and Model Results historical evaluation. Desktop and mobile
share Games / Season Report / Schedule Edge / Explore. The page palette remains in the footer
and keyboard shortcut. There are no accounts or stored personal preferences; URLs retain
exploration context.

Shooting uses dense comparison rows with attempt counts and option A's signed red/green tint
in difference cells only, capped visually at ±10 percentage points. Uncertain differences
stay muted. The homepage has one 450ms CSS hero entrance; other content needs no scroll reveal.
Keyboard and repeated interactions are immediate. The full numbered owner decisions are in
[the design record](design/fullcourt-decision-record.md).

These decisions shipped in PR #84 (`776683e`), followed by the verified source refresh in
PR #85 (`34b8961`). [Release review](design/redesign-release-review.md) records validation.
Original exploration and intermediate checkpoints remain in Git snapshot `34b8961`.

---

## Standing decisions with no single date



| Decision | Status | Note |
| --- | --- | --- |
| **`schema.ts` intentionally lags the live DB** | ACTIVE | `shot_grid` / `shot_value_surface` are raw-SQL-only and absent from `schema.ts` *and* `drizzle.config.ts`'s `tablesFilter`. Never reconcile. `drizzle-kit push`/`generate` are banned. |
| **All schema changes are manual SQL applied by the human** | ACTIVE | An agent writes the `.sql`, hands it over, waits. |
| **Rest-advantage identifiers are frozen** | ACTIVE | Product = "FullCourt"; metric = "rest advantage". Branding must not touch the metric. |
| **New modules are additive, isolated slices** | ACTIVE | Own scripts, tables, route, page. Has held across five modules. |
| **`publishableGames()` is the only place the regime filter lives** | ACTIVE | Four readers had already lost it by hand-writing the predicate; `publishable-games.test.ts` fails if a second copy appears. |
| **Published figures pin to generated artifacts** | ACTIVE | Never typed into prose. A number that cannot be pinned is rewritten so it cannot age. |
| **Nulls are published, not deleted** | ACTIVE | ADR 0009. |
| **Playwright stays outside the commit gate and out of CI** | ACTIVE | Needs a server and a populated DB. Run by hand when a route or header copy moves. |
| **No LICENSE file; `"license": "UNLICENSED"`** | ACTIVE | Owner's standing rule. Do not raise licensing unprompted. |
| **Month/day chip fade on `/games`** | DEFERRED | Adopt only if the nav's edge fade proves itself on a real device. |
| **The legacy `seed-season` path in `daily-update.yml`** | RETAINED | Depends on NBA API reachability; historical failures are not proof of present reachability. Prefer the documented hoopR/ESPN paths and verify the chosen provider before writing. |
| **`docs/archive/PLAYOFF_PREDICTOR_DESIGN.md` §7's seven "open questions"** | UNKNOWN | Most were answered by the build and the section was never updated. Design history, not a backlog — do not promote into the roadmap. |



### D-62 · Current documentation has one home — ACTIVE

Owner requested a repository-wide cleanup after deployment on 2026-09-08. Current references
are updated in place; roadmaps contain remaining work, handoffs summarize present state, and
this ledger preserves rationale. Research artifacts and ADR amendments remain reproducible.
Superseded UI mockups, completed task plans, intermediate audits, and duplicate screenshots
are removed from the working tree and remain in Git. Historical model/harness designs live in
`docs/archive/` with explicit status labels. `.gitignore` separates local caches and credentials
from reproducibility inputs and published data. The unused GSAP dependency is removed; runtime
behavior and ratified coefficients do not change.

The redesign shipped via PR #84 (`776683e`), followed by the verified Officiating refresh in
PR #85 (`34b8961`). Current scope: [Frontend](FRONTEND.md); release evidence:
[redesign review](design/redesign-release-review.md).

### D-63 · Explore uses large navigation tiles — ACTIVE

Owner selected option A on 2026-09-08: six equally weighted study links in two columns on
desktop and one on mobile. The whole tile is a link, with a visible arrow, descriptive action
and immediate interaction feedback. Research and the referee archive remain compact links
below. Implementation uses the existing type and spacing scales. This pattern serves topic
navigation; it does not replace analytical tables or the rest-focused homepage hierarchy.

The [Behind the Data audit](../anti-slop/audit-001-2026-09-08.md) was subsequently approved in full; see D-64.


### D-64 · Methods start with the explanation — ACTIVE

Owner approved the full design and humanizer audit on 2026-09-08. Behind the Data uses seven
compact topic tiles, a coverage link, four visible qualified null findings, and compact archive
links. Each of the ten articles has a current-topic disclosure, local contents, a visible scope
limit, and sentence-case headings. Technical evidence remains in native disclosures, with
expand/collapse controls, hash-link opening, and print expansion. Formulas, research tables,
source links, and stable section anchors remain available. Definitions use compact tables
where comparison is easier than prose. The referee archive retains its dense research table.

The shell is server-rendered; a small client enhancement handles deep links and printing.
No motion, accounts, analytical coefficient changes, or generated-data edits are introduced.


### D-65 · First-use clarity and an inspectable engineering story — APPROVED

Owner accepted the independent whole-service audit on 2026-09-08 and requested implementation
with a before/after review. The homepage demonstrates one real completed matchup, selected by
largest rest gap with the rested team at home. Games exposes exact four-night density and
separates altitude carryover from the current venue; gap labels describe magnitude, not win
confidence. These are read-path and presentation corrections, not coefficient changes.

Mobile Games originally kept date stepping visible and placed the calendar in a disclosure.
D-66 supersedes that calendar presentation with visible Season → Month → Date controls. Shooting keeps its primary comparison visible earlier, with optional
filtering, definitions and coverage below a short interpretation key. Study introductions name
their question, units and scope; causal and intentional-rest implications are removed where the
data only establishes association. Explore adds artifact-derived previews. Officiating initially
shows the common categories while keeping every category and shared rare-category selection
available.

About explains the purpose and author; `/how-it-was-built` provides a source-linked engineering
walkthrough. It describes verified system behavior without inventing adoption, personal ownership
boundaries or collaboration claims. A single footer makes Methods, About, the walkthrough and
source discoverable. No new motion is introduced. First-time participant and physical-device
validation remain open. See [implementation review](design/usability-audit-review.md).


### D-66 · Visible season navigation and complete public L2M season coverage — ACTIVE

Owner requested Season → Month → Date as the Games hierarchy on 2026-09-09. These controls
remain visible, restore from URLs, and scroll their selected month/date into the horizontal
viewport without moving the page vertically. Previous/next day actions remain available.
Season controls share one labeled component, sizing and typography across analytical pages;
page-specific all-season and career choices remain available.

Deep Dive uses the full desktop content width; supplementary content follows the table. At
narrower widths the table scrolls horizontally in a keyboard-focusable region. No columns are
silently cut off. The compact mobile rows retain their expansion behavior.

Playoff Rest replaces the equal-calendar-rest headline with “An early finish can mean more days off.”
The 2,545/2,545 post-Game-1 equality count was verified from the producing read query, but it
mostly described the shared series schedule. The underlying evidence and coefficients are unchanged.

Officiating adds all nine earlier seasons linked in the NBA's regular-season archive, yielding
12 seasons and 4,546 reports. The first season is partial; review criteria and grading changed
across eras. PDF extraction preserves source URLs/hashes and passes an independent IC/INC
column census. Ambiguous historical grades stay unclassified; missing text, video and crew
information is labeled. See the [archive evidence](research/2026-09-09-l2m-archive.md) and
[interface review](design/season-navigation-review.md). No motion was added.


### D-67 · A quieter homepage introduction — ACTIVE

On September 9, 2026 the owner chose to remove the complete hero matchup example rather than
select one of the three explored alternatives. Keep “Rest is a stat” and the existing description
exactly: “Understand the schedule behind an NBA game. Compare rest and travel, then check what happened.”
The description grows to 24px on desktop and 20px on mobile, with a readable line length. The hero
uses a single content column and intentional whitespace; the primary action and aggregate findings
remain. This supersedes D-65's homepage example decision. The example-only report and game reads
are removed from the homepage loader. No new motion is introduced.


### D-68 · Consistent controls and visible report sections — ACTIVE

On September 10, 2026 the owner requested consistent boxed controls across tabs and stronger
separation in text-heavy reports. Shared filters use 44px minimum height and 16px text. Analysis
uses equal-width labeled filters with season first; standalone actions and day/pagination arrows
use 44px targets. Dense desktop sort labels and multiline destination cards retain their distinct
roles. Season Report separates the result and interpretation with a rule and contrasting surfaces,
then frames team records and notable games as separate sections. About, engineering and Playoff
Rest use chapter dividers. Existing semantic data colors and motion policy remain unchanged.
See the [control and section audit](design/control-and-section-audit.md).


### D-69 · Publication-aware defaults and inspectable data status — ACTIVE

On September 11, 2026 the owner approved all seven findings in the
[recruiter and user audit](research/2026-09-11-recruiter-user-polish-audit.md).
Playoff Rest and Expected Shot Value default to their latest usable publication, while explicit
season selections remain authoritative. URL state preserves research selections and map controls;
copy actions include interpretive context. Loading or failed requests cannot display the previous
season's results under a new label.

The human-readable data-status page distinguishes database connectivity, data coverage and known
refresh evidence. Unknown refresh times stay unknown. The homepage historical date follows the
analysis evidence rather than the latest ingested score. The machine health endpoint is unchanged.

Games places its offseason notice with date controls on mobile, gives matchup controls distinct
accessible names, and reveals selected date controls after container resizing without moving
focus. Games has a specific page title, and player-count labels use the correct singular/plural.
The existing homepage hero and model outputs remain unchanged. See the
[implementation and verification record](design/seven-polish-fixes-review.md).

### D-70 · Home win-rate history and season context — ACTIVE · 100-game display threshold SUPERSEDED BY D-137

The owner approved a Home-court advantage study reached through Explore and a visible
home-baseline comparison in Season Report. Home win rate names the observed percentage;
home-court advantage names the broader topic. Neither the raw rested-home rate nor its gap
above baseline isolates a causal rest effect.

The study shows annual home and rested-home win rates together, with straight segments and
no fitted trend or smoothing. Exact counts, rates and gaps are available through season
inspection and an expandable newest-first table linking to Season Report. An unfinished
season is marked season to date; historical summaries use completed seasons only.

Season Report keeps its selected-season focus: home win rate, rested-home win rate and gap,
plus a study link, without repeating the historical chart. Home win rate appears from the
first eligible completed result. Rested-home rate and gap retain the 100-game display threshold
across both surfaces; historical measurement places that threshold roughly four weeks into
the season. No-results, insufficient-data and unavailable states remain distinct.

Use the existing Front Office design system and apply antislop during implementation. This
extends the venue-baseline reasoning in D-22 without changing the fatigue model or database
schema. The owner approved implementation after the publishing discussion; see
[research and agreed behavior](research/2026-09-11-home-advantage-trend.md).

### D-71 · Release-readiness pass before opening night — ACTIVE

The owner approved all thirteen decisions of the 2026-10-03 pre-launch audit at their
recommended options.

Next.js moves to 16.3.8 for GHSA-vcvr-r3jv-pc5j, in its own change. The Officiating collector
exits with a distinct status when the league has not yet published a season's first reports
and that season has never been published; the workflow ends cleanly. Any other failure, and a
missing index for a season already published, still fails the run.

Games renders nothing derived from today's date until the URL is read, because the page is
prerendered and the build's date is not the visitor's. A failed load retries once, then shows
one error with a TRY AGAIN control. Season Report opens on the latest season with completed
games and says so; an explicit `?season=` is always honoured.

Descriptions wrap with `text-wrap: pretty` and headings balance; headings carry no closing
period. Words are set in the body face and figures in tabular numerals; stat-tile qualifiers
follow that rule. Controls, sortable headers, text links and table rows gain hover and press
feedback. ADR 0010 is amended for one homepage bar draw; a motion library is deferred until
after launch.

`robots.txt` and `sitemap.xml` are generated from the route list, and every primary page has
its own description. Stat-tile unification and table column widths are deferred until after
launch. Playoff Rest keeps its section order. The public announcement waits for a verified
live pipeline run on 2026-10-20 or 21.

### D-72 · Turbopack build cache is off for production builds — ACTIVE

After PR #99 merged on 2026-10-03, production served a global stylesheet that matched the
previous `globals.css`: the new heading balance, description wrap and hover rules were absent,
while the page markup and the CSS modules from the same commit were live. A clean local build
of that commit emitted the rules, and building old then new over one local cache did not
reproduce the fault. `experimental.turbopackFileSystemCacheForBuild` is `false` so every deploy
compiles from source.

The build logs were read later the same day. The stale deploy (`afeb463`) restored the build
cache of the deploy before it (`71b0da7`, whose `globals.css` was the old one) and compiled in
12.7s. The first deploy with the flag off (`5058e98`) compiled in 17.7s and served the correct
stylesheet. That fits a stale cache entry; why Turbopack kept it for a changed file is not
known. Vercel still restores and uploads its own cache; only Turbopack's part is unused. The agent-rules block
`next dev` appends to `AGENTS.md` is committed, as the block itself advises.

### D-73 · Reading pages are structured, and the topic list is an overlay — ACTIVE

The owner found About and the engineering walkthrough too plain: paragraphs of one text colour.
Both now carry their content in structure, with no new claim added: numbered
chapters, a lead sentence, tinted scope notes, labelled rows and the Explore study card. The
walkthrough has a section rail that follows the reader. There is no hover decoration on prose.
The ten method articles keep their layout.

The method topic list used to open in the flow and push the article down. It now opens over the
page. `/data-status` has a loading state, because it reads the database on every request and a
press on its footer link showed nothing until the reads returned. Links that appeared twice on
one page were reduced to one: the index entry inside the topic list, the second link to the
archived referee methods, the second archive link, and the second link back to all methods.

The footer keeps `Find a page`. It is the only visible door to the page finder.

### D-74 · Public-launch notices: privacy page, non-affiliation notice, contact address — ACTIVE

Decided by the owner on 2026-10-05, ahead of the first public promotion.

- As of December 14, 2026, Vercel also counts guide clicks and matchup selections when `NEXT_PUBLIC_ACTION_METRICS=1`. Analytics URLs omit query strings and fragments. The referrer policy sends only the origin.
- `/privacy` states what a visit records. The site has no sign-in, sets no cookies and writes
  nothing to browser storage; page views are counted by Vercel Web Analytics. The page names the
  three outside services a browser contacts: Vercel, Supabase (the live-score connection on Games)
  and ESPN (team logos). A change that adds a cookie, browser storage, a tracker or another outside
  host must update this page in the same PR.
- Team logos stay hotlinked from ESPN. The footer on every page says FullCourt is independent and
  not affiliated with or endorsed by the NBA or its teams.
- The public contact address lives in `src/lib/contact.ts`. The footer carries a `Report an error`
  mail link and a `Privacy` link.
- The database stays on the Supabase Free plan through opening night. Size on 2026-10-05: 318 MB of
  500 MB, of which `shot_grid` is 227 MB.

### D-75 · The database reconnect wait is capped at two seconds — **SUPERSEDED by D-198**

Approved by the owner on 2026-10-05. A rehearsal with the database unreachable showed every page
still opening and each failed read reaching its error card, but the driver's reconnect wait climbs
to 20 seconds, so from the seventh failed request each error took 6–18 seconds to appear.
`src/lib/db/reconnect.ts` caps the wait at 2 seconds. The same rehearsal after the change: every
request answers within 2 seconds.
### D-76 · Errors are reported to Sentry — ACTIVE

Set up with the owner on 2026-10-06. `@sentry/nextjs` reports errors only: no tracing, no session
replay, `sendDefaultPii` off. **2026-12-26 amendment:** Sentry 11 has no `sendDefaultPii`, so that
setting did nothing; D-199 replaces it. Settings live in `src/lib/sentry-options.ts`. The SDK is on
only in a production build with `NEXT_PUBLIC_SENTRY_DSN` set, so CI and an unconfigured clone send
nothing.

- Browser errors: `src/instrumentation-client.ts`, plus `error.tsx`.
- Server errors: `src/instrumentation.ts`. API routes catch their own failures and log them with
  `console.error` before answering 500, so the server reports `console.error` lines; a thrown
  render error arrives through `onRequestError`.
- At setup, source maps were not uploaded. **2026-10-18 amendment:** PR #171 wraps shipping
  builds with `withSentryConfig`, uploads private maps and deletes public browser maps. A new
  bundled-event symbolication check is a separate acceptance gate; see TESTING_AND_CICD.md.
- The CSP `connect-src` names `https://*.ingest.us.sentry.io`. `/privacy` lists Sentry as a fourth
  outside service, which supersedes the count of three in D-74.
- Installing the SDK brought `brace-expansion` 5.0.5 through its build plugin; an override pins 5.0.12.

Measured cost: `.next/static/chunks` grew from 2,120 KB to 2,384 KB on disk, uncompressed.

### D-77 · The site's address is fullcourt.fyi — ACTIVE

The owner bought `fullcourt.fyi` on 2026-10-06 and it is attached to the Vercel project as a
Production domain, without the `www` redirect, so the bare name is the address. `SITE_URL` in
`src/lib/site-url.ts` now names it, which moves the canonical metadata, robots and the sitemap.
`fullcourt-nba.vercel.app` stays attached and keeps serving the site; it does not redirect.
Names containing "NBA" were set aside because a league mark in a domain invites a dispute.

Amended 2026-10-06: `fullcourt-nba.vercel.app`, `nba-rest-advantage.vercel.app` and
`www.fullcourt.fyi` now answer 308 to `fullcourt.fyi` with the path kept. The owner wants one
address; the redirects stay so links already shared keep working.

### D-78 · Phones and tablets get their own Games controls, and a scroller says it scrolls — ACTIVE

The owner tested on a phone on 2026-10-06 and named four faults: the Games month and date rows
scrolled sideways, the slate summary sat below the whole matchup list, wide tables gave no sign
that they scroll, and a mark painted over the pinned team column (fixed in PR #111). The owner
asked for a survey of other data sites, then approved every recommendation in it.

Measured at 390px before the change: the October date row was 808px of content in 309px, the
Schedule breakdown 778px in 343px, and the summary tiles began 2,571px down an eleven-game slate.

What changed:

- **Games dates.** Below `sm` the page shows one week of seven cells, steps by week, and keeps
  the month buttons and a month grid behind a Calendar button. From `sm` the month and date
  rows wrap instead of scrolling. Wrapping was not in the survey; it follows from the same
  measurement, because a full month is thirty chips and no desktop holds them in one row.
- **Slate summary.** One line of three figures above the matchups wherever the rail is absent.
  This amends row 30 of the design record, which had put the summary below the list on mobile.
- **Scroll cue.** `ScrollCue` fades the edge that hides content and a hint follows a table
  wider than its box. It replaces a 16px surface gradient that sat behind the cells.
- **Schedule breakdown.** Below `lg` it drops the rank and bar columns, which the chart above
  already draws, and fits a tablet outright.
- **Tablet.** The summary rail starts at `lg` (1024px) instead of `xl` (1280px).

Two departures from what the survey proposed, both on measurement:

- The rail starts at 1024px, not 768px. Beside a 260px rail the matchup table has 428px at
  768px and it needs about 600px.
- The Schedule table kept sideways scrolling with a cue on phones (the survey's C2). Letting
  the reader pick the number column (C1) was offered for after launch and is not built.

Not covered: Season Report, Analysis, Playoff Rest and Officiating were not gone through table
by table. Their `DataTable`s inherit the cue; their own layouts are unchanged. The survey of
other sites was at phone width only.

**2026-10-23 amendment:** the owner asked for the phone arrows to step one day, not one week.
They now send `DAY_SHIFTED` like the wider screens; the week strip still shows Sunday to
Saturday and follows the selected date, so Saturday's next step lands on the next Sunday.
`WEEK_SHIFTED` is removed.

### D-79 · One Games layout, tip-off order, and blocks that read as blocks — ACTIVE

The owner reviewed the site on a phone on 2026-10-07, left nine comments, and ruled on the
five open choices after seeing each one before and after.

- **No Skim/Deep Dive.** On a phone the toggle added one badge; on a desktop it changed the
  page frame. It is removed at every width. Desktop always shows the rest-days, fatigue and
  gap-size columns; a phone shows the compact row and keeps the rest under expansion. The
  summary rail goes with it: the one-line summary sits above the matchups and Edges Ahead
  below. This reverses decision 5 (C5, the density dial) of ADR 0010 and the Deep Dive
  paragraph of D-66, and it supersedes the rail breakpoint in D-78. A `view` parameter in an
  old link is ignored.
- **Games order.** Matchups were ordered by away team id, which read as random. They are now
  ordered by tip-off time, then by the source event id. The tie-break was read from one ESPN
  scoreboard day (2026-10-21) and matched it; it is an inference, not a documented ESPN rule.
  How ESPN reorders live and finished games was not examined, and FullCourt does not reorder.
  Games before about 2002 have no stored tip-off and fall back to the id.
- **Dividers.** `--term-border` and `--term-hairline` were about 1.2:1 against the page ground
  and are a step darker. A page made of unlike text blocks gives each block a border and a
  tinted title band: the owner chose option D of four for Officiating plays on a phone, and
  the nearest equivalent for desktop, which is the same block at full width. This amends the
  hairlines-without-cards rule in FRONTEND.md rather than replacing it.
- **Season Report.** Team logos in the records table and the widest-gap rows, section title
  bands, a boxed caveat above the table, and an outcome label that is teal when the rested
  team won and gray when it lost (the owner's "try coloured").
- **Fatigue calendar.** It stays on Schedule Edge; placement was not the fault. It is renamed
  League fatigue by week and says what a bar is, with a dated axis and a week readout.
- **Column guide.** WHAT THESE COLUMNS MEAN is inside Show full breakdown.
- **Name.** Shooting by Rest is Player Shooting by Rest, chosen from the phrases offered. ADRs
  and earlier decision entries keep the old name as history. The route is unchanged.
- **Officiating filter row.** The chips, the All call types button and the team select share
  one centre line. The select still reads All teams.

Not covered: the band and table treatment also reach Home Court, which uses the same section
class and was checked only by screenshot. None of this has been seen on a physical phone.

### D-80 · Change freeze from 2026-10-17 until the first slate is verified — WITHDRAWN 2026-10-16 (D-97)

The owner asked on 2026-10-10 for a freeze date before the first game of 2026-27. The first
game is BOS at DET on 2026-10-20 at 3:00 PM ET; the stored schedule and ESPN agree.

The freeze starts 2026-10-17 at 00:00 ET, three days before that tip, so a late change has two
full days to show a fault before anyone depends on the site. It ends when the first completed
slate has passed the [live-season checklist](LAUNCH_DAY.md), no earlier than 2026-10-21.

During the freeze, `main` takes only: a fix for something broken on the live site, a repair to
the data pipeline, and a dependency pin for a security advisory. Each still needs the owner's
approval to merge. Layout, copy, naming and new features wait. Scheduled workflows keep running.

Nothing enforces this; branch protection cannot read a date. It is a rule for the owner and for
any agent working in the repo.

## D-81 — No in-game score; LIVE is read from the clock (2026-10-10)

The site does not show a score while a game is being played. Live scores are not what the
product is for, and the score writers cannot keep one current.

What was measured: GitHub starts both scheduled workflows two and a half to five hours after
their configured time (the last ten daily-update runs began between 23:38 and 01:41 UTC against
a 21:00 schedule). The daily job therefore lands in the middle of the evening games, and it
used to write an in-progress game as `live` with the score at that moment. On that timing
roughly half of the 1,200 games of 2026-27 would have shown a frozen score until the overnight
run.

Decided by the owner:

- The writers store finished games only. `reconcileScores` skips a game ESPN reports as in
  progress, for the daily job and the Vercel route alike.
- A row reads LIVE from its tip time for three hours, then PENDING until the score
  is stored, and returns to its plain tip time if no score arrives within twelve hours
  (`src/lib/game-phase.ts`). The labels come from the stored tip instant and the viewer's
  clock, so they are the same in every time zone.
- The status cell keeps one pattern: the top line is the state in capitals (LIVE, PENDING,
  FINAL) and the bottom line is the data (tip time or score). PENDING matches the word Playoff
  Rest already uses, and FINAL only ever sits over a score. LIVE is a label with a still dot
  and no row tint: most of an evening slate is live at once, so a pulse or a tint would cover
  the table and the large-gap accent edge would stop standing out. The row button's name
  carries the state and score for screen readers.
- Final scores are written about hourly. Vercel Hobby allows 100 cron entries, each once a
  day, each fired inside its hour, so `vercel.json` lists twelve, 21:00 to 08:00 UTC, on the
  existing route. A GitHub schedule cannot do this job.
- The Games board holds a game day until 6 AM ET (`slateDateKey`), because 182 games on 107
  dates are still being played at midnight ET.
- EDGES AHEAD drops a game once its tip time has passed.

Known limits: a postponed game reads LIVE for three hours, since nothing stored says it did not
start; a listed tip time is a few minutes before the real one; none of this has been seen
against a real slate.

## D-82 — Upcoming fatigue counts scheduled games; season travel is summed by leg (2026-10-11)

A read-only audit of 2026-27 found the schedule correct against ESPN and basketball-reference
(1,200 of 1,200 games) and three faults in what the site showed for games still ahead.

- **The nightly job scored upcoming games against finished games only.** `run-daily.ts`
  rewrites the next 14 days, and a prior game that was not `final` was dropped. Before opening
  night that overwrote projections with zeros, one more date each night (26 rows on 22 and 23
  October when measured). In season, the row shown on game day is written the evening before,
  while that evening's games are still being played, so a back-to-back was not counted until
  the next evening's run: about 330 to 365 of 1,197 game days in a replay of the season. The
  job now reads prior games from the schedule, the same basis `project_fatigue.ts` uses. No
  coefficient or scoring term changed.
- **3-in-4, 4-in-6 and the 30-day game count were recounted from finished games at request
  time**, so every date still ahead showed none beside a score that had charged for them.
  They now count prior games whether or not they have been played.
- **Season Report travel miles added up the stored 7-day rolling figure**, which counts each
  flight once for every game in the following week, about four times over (SAS read 217,826
  miles for 2026-27; leg by leg it is 54,043). `src/lib/season-travel.ts` charges each flight
  once, to the game it arrives at, using the fatigue model's own leg rule. This changes the
  column for every season. The stored `travel_distance_miles` and the fatigue score are
  untouched.

Known limit: a row shown on game day is still written the evening before, so the previous
night's overtime or blowout reaches it only at that evening's run. Rest days, back-to-backs,
density and travel are right from the start.

## D-83 — The score route rescores each finalized team's next game; method-page rates are pinned (2026-10-11)

D-82 left one limit: a game-day fatigue row is written the evening before, so the previous
night's overtime and margin reached it only at that evening's run, after most games had tipped.
`/api/cron/update` now closes it. After it stores a night's finals it rescores the next game of
each team that has just gone final, when that game is today or tomorrow (ET) and has not tipped
off (`gamesToRescoreAfterFinals`). It uses `refreshDailyGames` and the same database port as
`run-daily.ts` (`createDailyRefreshPort`), so both paths read prior games on one basis. The
rescore runs after the score writes and inside its own guard: a failure is logged, reported as
`meta.fatigueRescored: null`, and costs no final. The nightly job is unchanged and still
rewrites the following fortnight.

A game that has tipped off is never rescored, so a row does not change under a game in
progress. Not exercised against a real slate; the selector is unit-tested and the scoring path
is the one the nightly job already uses.

The three home win rates on the rest-advantage method page (both teams travelled in, home flew
farther, home ended a road trip on a back-to-back) were typed prose, and one went stale after
the 2026-10-04 corrections. `scripts/measure_home_rest_confound.ts` now writes
`ml/home_rest_confound_facts.json`, mirrored in `src/lib/home-rest-confound-facts.ts`, printed
by the page and pinned by `home-rest-confound-facts.test.ts`.

## D-84 — Audit remediation uses prospective transaction-bound refresh and bounded freshness (2026-10-11)

Michael approved implementing the proposed audit report changes on 2026-10-11. This decision
supersedes D-83's event-only recovery and the daily script's all-status refresh selection.
Deployment remains pending an explicit owner yes to merge; no production data repair is implied.

- Automated cron, nightly and projection writers pass a game ID to one transaction boundary.
  It acquires the parent game lock before reading a fresh single-statement input snapshot,
  computes unchanged fatigue coefficients, and replaces both fatigue rows and open prediction
  atomically. A resolved prediction is retained without introducing another open pick.
- Automated refresh is prospective only: scheduled with a known future tip. Unknown tips are
  skipped conservatively. Actual database-clock checks protect the write and roll back if tip
  passes during it. This is not an exact guarantee about the instant a commit becomes visible.
  Historical repair remains a distinct manually scoped operation; it must not overlap regular
  writers. No schema migration is part of this decision.
- Cron recovery runs independently of this call's new finals or feed success. It finds each
  team's current next eligible game today/tomorrow ET when a prior final is in the model window.
  Completed score writes survive refresh failure. Failures and budget deferrals are explicit;
  oldest refreshed targets receive priority. The 08–21 UTC cron gap remains a recovery limit.
- Score-sync date fetch failures produce a degraded nonzero result. The daily parent may run
  safe downstream steps against retained stored data while keeping its final failure status.
- Held analytics have absolute loader-start age limits: five minutes for current/upcoming
  season data and one hour for historical data, with bounded single-flight waiting. CDN
  freshness is separate (current: 60 seconds plus 60 seconds SWR; historical: one hour plus
  five minutes SWR). This bounds previously indefinite cache reuse, not every dependency's
  immediate invalidation or freshness while providers fail.
- Games invalidates and refetches a complete slate instead of permanently overlaying score
  changes on old fatigue. Visible online refresh has a one-minute fallback. Client check time
  means successful page fetch, not pipeline success. Edges Ahead also filters on its local
  clock and requests a small ranked reserve; the default full upcoming API remains compatible.
- UI polish keeps the existing brand, evidence baselines and information hierarchy: named
  method links, schedule-derived opener explanation, readable Shot Value guidance, explicit
  Pick/Hindsight interpretation and discoverable Model section links. Generated values stay
  unchanged. Conditional performance redesigns require measurements before changing architecture.

Verification and remaining limits are recorded in the remediation report and the three focused
implementation notes. Actual opening-night checks and all owner-only launch items remain open.

## D-85 — Generated publication uses observed coverage, exact identities and monotonic source time (2026-10-12)

Michael approved the three generator safeguards after the item24 source differences were
reported. This is source-code protection; it does not authorize publication of new figures
or production data writes. A separate owner yes remains required for this PR's main merge.

- Referee whistle coverage comes from collected games; foul-style coverage comes from its
  own eligible regulation/full-stream population. Configured input seasons do not establish
  observed coverage. Empty populations and collected counts below each existing published
  population stop generation before corpus or product output writes. Existing incomplete
  summaries remain distinct from provider failures and unmatched identities.
- Four corrected 2019–20 dates have an explicit NBA-game-to-ESPN-event crosswalk, checked
  against stored date/season/teams/final scores and authentic summary identity. NBA source
  evidence is retained in the generator verification record. Ordinary matching keeps its
  same-date rule; no generic adjacent-day fallback is introduced. Known exceptions whose
  required identity cannot be verified stop generation. Scoring/aggregation terms stay intact.
- Officiating snapshots require timezone-aware finished_at. Existing published refreshedAt
  must also be valid. Compare instants, reject older input, and permit equal-time retries only
  for the same index hash and report ID/hash/source sets. Crew normalization is separate from
  source time. The whole CLI batch validates before writing, including repeated seasons
  compared with preceding staged results. Existing ID/hash/grade validation remains required.
- A count floor is a loss guard, not proof of complete corpus membership continuity or fresh
  provider accuracy. The latest 2025–26 Officiating snapshot and full upstream Legends
  regeneration remain unavailable; item24 stays partial. Published JSON remains unchanged.

[Verification record](research/2026-10-12-generator-publication-guards.md) distinguishes local
regeneration, regression tests, independent review and any later deployment.

## Selected motion audit fixes — 2026-10-14

The owner selected all five corrective findings: immediate Analysis tooltips, shared Games
control feedback, reduced-motion-safe threshold drill scrolling, immediate fatigue fills,
and reduced-motion-safe Schedule guide rotation. These align repeated reading and
accessibility with the existing Motion contract; no new motion moment or dependency is added.
Homepage entrances, bar drawing, route crossfades, record expansion, analytics and model
semantics remain unchanged. The numbered [plans](../plans/README.md) record baseline and
verification. Local completion does not authorize deployment: credential rotation is pending,
and each main merge still requires explicit owner yes.

## CI/CD hardening — 2026-10-15

The owner approved F1–F7 in the CI/CD audit. Keep the existing required `verify` name but make
it an always-run aggregate of correctness/build, deterministic rendered browser and disposable
PostgreSQL contracts; reject any non-success prerequisite. PR jobs stay secret-free and use
reviewed Action commit pins. Full dependency findings are monitored separately from the
required production audit. Use the mature shadcn parent release with a compatible patched MCP
SDK and a narrow proxy-addr security pin; do not relax package release-age policy.

Daily work uses 21:17 UTC, non-cancelling GitHub concurrency, a bounded job deadline and safe
per-stage summaries. Partial optional context is degraded; critical failures propagate after
useful downstream work. Known blocked manual sources fail before secret access. Provider
probes explicitly distinguish expected blocks from actionable failures. A six-hour due-run
monitor detects execution problems but is not independent of GitHub or database-freshness proof.
Scoped fatigue ages are estimates because stored timestamps lack timezone metadata.
Superseded in part by D-154: a late successful run warns instead of failing.

Main base freshness and administrator enforcement are enabled, preserving `verify` and bans
on force-push/deletion. Vercel imports GitHub `verify` as a blocking Production promotion check;
no new token or privilege is granted. It gates domain assignment, not builds or owner approval.
CodeQL stays active and reviewed separately; a second human approval is not required for the
solo owner. Exact-SHA preview and owner-approved main merge remain necessary after credential
rotation is confirmed. Actual failed-promotion behavior and subsequent schedules cannot be
claimed from local tests or saved settings.

The new browser gate reproduced Escape and rapid-reopen focus loss in the existing command
palette. A narrow focus-restoration correction preserves navigation and avoids focus theft
from a reopened dialog. Broad UI audit suggestions remain separate. No fatigue coefficient,
published analytical figure, application schema or production data is changed.

## D-86 — `daysRest` means full days off; the storyline names teams (2026-10-15)

The Games board printed the fatigue model's `daysSinceLastGame` as days rest, so a
back-to-back read 1D. `FatigueInfo.daysRest` is now full days off (`daysOffBeforeGame`,
`src/lib/days-off.ts`): a back-to-back is 0, written "0 days" in the expansion. The model
keeps `daysSinceLastGame` because its ratified terms are written against that count; no
score, rest advantage or published rate moves. The storyline names each team by the
nickname it played under that season (`getTeamBranding`), and every clause carries its own
verb ("playing a 4th game in 6 nights") so a nickname reads as a sentence. Owner chose
"76ers" over "Sixers". The player-shooting rested bucket (days since >= 3) is relabelled
"2+ days off" rather than moved: a 3+ days off cut halves the effect and splits the age
bands, most likely injury returns. Schedule Edge's rest-day cap still says "days off" over
a days-since count — left for the owner's site-wide audit.

## D-87 — The rest gap is compared and shown at two decimals (2026-10-15; display revised by D-98)

Reverses D-13. Fatigue scores are stored to two decimals, but the gap was a bare float
subtraction, so 69 games whose stored gap sat exactly on a threshold computed just below it
(`4.35 − 3.85 = 0.49999999999999956`). Measured on 2026-10-15: 5 games out of the headline,
17 out of RA ≥ 2, and 1,862 Games-board rows whose one-decimal figure contradicted their
badge ("EVEN 0.5" beside NEUTRAL, "2.0" outside GAPS OF 2+). `restAdvantageDifferential()`
now rounds the gap to two decimals before any comparison, and the board, Edges Ahead and the
explorer print the gap and the two scores at two decimals, so every row agrees with itself
and with the published statistics. The headline goes 27,404 → 27,409 games (61.2% unchanged),
RA ≥ 2 61.9% → 61.8%; `ml/rest_split_facts.json`, the home-advantage research files and the
ablation table were regenerated by their scripts. Five past called games have no prediction
row; `scripts/backfill_predictions.ts` inserts them (owner-run DB write).
`src/data/win-total-benchmark.json` was regenerated afterwards, once the script had
reproduced the committed file at the pre-D-87 commit: r −0.0150 → −0.0149, every bucket
unchanged, and the page prints −0.01 either way.

## D-88 — The availability rotation window resets each season (2026-10-15)

`ml/availability_facts.py`, `availability_quality.py` and `availability_cost.py` kept one
rotation window per team across seasons, so in games 1–4 of every season last spring's
departed players counted as missing (3.9 missing rotation players per opener against 0.8 from
game 6 on). The window is now keyed by team-season, and a team is measured once it has five
games of that season: the published definition applied literally. Best player out moves
2.86 → 2.97 points, home court 2.82 → 2.85, the sample 35,458 → 33,166 games; every schedule
term still moves under 8% when absence is controlled. "Similar in size to home court" still
holds (0.12 points apart, inside either standard error). The page now says a long absence
counts for its first four games only, and that the rotation average is per appearance.

## D-89 — The shooting rested arm is 2–29 days off (2026-10-15)

The /shooting rested arm (days since ≥ 3) also held every season opener and every return
from a long absence: together 97,993 of its 1,551,764 attempts (6.3%). Neither is rest
between games. The arm is now 3–30 days since the player's previous game, written "2–29 days
off"; the ceiling removes every opener (the shortest opener gap is months) and every absence of
a month or more, and the tighter ceilings measured beside it (≤ 14, ≤ 7)
were not taken, since choosing among them by the effect they leave is choosing by the result.
Rested attempts 1,551,764 → 1,453,771; the pooled league difference +0.57 → +0.69 points and
the career mean +0.26 → +0.36. No career estimate flips beyond its own standard error. The
site prints no league figure, so the change reaches readers through every player row.

## D-90 — The time-zone null keeps its definition and publishes a sensitivity check (2026-10-15)

The pre-registration says short rest is "≤ 1 day of rest"; the test counts it as the visitor
playing the previous night (days since ≤ 1), which matches the repo's units when it was
written, while a code comment described the wider reading. The pre-registered definition
stands. The wider one (at most one day off) is now run in the same script and published
beside it: the four candidates are worth +0.00005 instead of −0.00003 and the primary term is
still zero in every fold, so the null holds under both. `ml/timezone_test.py` now writes
`src/data/timezone-null.json` itself instead of the figures being transcribed. The overlap
figure the page printed as "86.4% are ALSO back-to-backs" measured the model's
back-to-back difference term; every short-rest visitor is on a back-to-back, and the page now
shows both.

## D-91 — Labels follow the computation; the 2026-10-15 audit's copy decisions (2026-10-15)

The label-and-data audit (`docs/audit/2026-10-15-labels-and-data/`, local) found the data clean
and about ten labels that said something the code does not. Owner decisions, each measured first:

- **Schedule Edge 2026-27 is labelled PROJECTED**, not restricted to played games. Projection vs
  the final ranking back-tested at Spearman 0.956 / 0.978; restricting would empty the page on
  opening night. The API carries `league.projectedGames`.
- **The rest-day cap is relabelled, not moved**: `REST_DAYS_CAP = 5` is days since, four days
  off. The stated reason ("rest stops helping after three days") was false, since the model's
  freshness credit starts after day 3 and keeps growing; the All-Star break is the real reason
  and is now the one given.
- **Edges Ahead stays home-only** (called games), headed RESTED TEAM AT HOME, with PROJECTED marked
  per row rather than over the whole strip. Rested visitors win 42.4%, so listing them would read
  as a pick the site declines.
- **Referee copy keeps "credits all three, cannot isolate one"**; the "about a third" rule is
  struck from AGENTS.md, `referee-legends.ts` and D-33.
- **Games board**: a neutral-site host reads NEUTRAL, not HOME, and keeps its road streak (the
  model scores it as a road team); TIME ZONES shows for either team; the board city is the
  brand's place name; historical abbreviations are used in the explorer and recent results; AVG
  REST GAP counts exact-zero games; flag chips fit the strip by width.

Altitude carryover (code applies it to the next game at any gap; every written source says the
next night) is not decided here: it changes a ratified term and needs a production recompute, so
it goes through its own ADR after the D-80 freeze.

## D-92 — A neutral-site game has no home court, so it is never called and never sets a venue baseline (2026-10-15)

`isCalledSide()` used to call the listed host of a neutral-site game (London, Paris, Mexico City,
the NBA Cup final) as though it were at home, and every venue baseline counted the host's result
as a home win or loss. The fatigue model already scores that host as a road team (D-91), so the
backtest was crediting a home court the model said was absent. Owner decision: exclude.

- `isCalledSide(advantageTeam, neutralSite)` takes the venue as a required argument, so the
  compiler finds every caller. A neutral game is never called: not in the headline, the
  thresholds, the home/away breakdown, the venue baseline (overall and per season), the Season
  Report home rate, or the daily writer's predictions. It still advances `latestEvidenceDate`.
- Producers re-run after reproducing their committed baselines byte for byte:
  `scripts/measure_uncalled_half.ts` (`ml/rest_split_facts.json`),
  `scripts/measure_home_rest_confound.ts` (`ml/home_rest_confound_facts.json`) and
  `ml/ablate_fatigue_terms.py`. Research scripts with dated outputs were made to compile with the
  same rule and were not re-run.
- Measured impact (31 neutral scored games): headline 27,409 → 27,400 games, still 61.2%; venue
  baseline 47,143 → 47,112, still 59.9 / 40.1; rested visitors 42.4% of 11,548 → 42.3% of 11,537
  (lift over the road baseline 2.3 → 2.2 pp); the travel ablation row 5,986 at 59.07% →
  5,985 at 59.06% (+0.35 → +0.36 pp). No verdict on the site changes.
- The 9 graded neutral rows in `predictions` are deleted with the owner's approval at merge, so
  `verify_predictions` stays clean.

## D-93 — The /home-court gap is the difference of the two rates printed beside it (2026-10-16)

`restedHomeGap()` computed the gap from raw counts, so in 9 of 41 seasons it read 0.1 away from
the subtraction a reader can do on the row. Twice that put a +0.1 gap beside two identical
rates (1987-88 at 67.9 / 67.9, 1997-98 at 59.5 / 59.5). Owner decision: print the difference of
the printed rates via `liftOverBaseline()`, as `/behind-the-data/rest-advantage` already does.
The value can sit up to 0.1 from the exact figure, which is the precision the rates carry.

## D-94 — The officiating splits credit the working crew, as the foul tables already do (2026-10-16)

`scripts/analyze_officials_splits.ts` credited every name in ESPN's officials array, so a name
listed twice or a standby at order 4 was counted as a game worked. `fetch_officials.ts` has used
the working-crew rule (sorted by `order`, deduplicated, first three) since 2026-08-24; the
splits script now uses the same rule. This is a correction to how games are attributed, not a
new axis under ADR 0007. `src/data/referee-timing.json` was regenerated after the unchanged
script reproduced it: 12,403 games and every headline count unchanged; four published rows lose
one to four games (Tyler Ford 611 → 607, shift −1.45 → −1.46), and no row crosses the bar.

## D-95 — The Games table drops its days-rest column and shows up to four flags per line (2026-10-16)

The owner judged the REST (DAYS) column not worth its width: the fatigue score already carries
rest, and the column left a gap between the matchup and the fatigue score. Days rest stays in
each game's expansion. Its width went to the flag strip, which now shows up to four chips
(200px) instead of two. Over every regular-season team-game since 1985-86, 3.6% carry four or
more flags and 0.4% carry five or more, so the old limit of two put a `+N` on about one line in six; the
new one leaves it on the 0.4%. The columns were rebalanced so the space between matchup,
fatigue score, rest advantage and gap size is even (about 94 / 112 / 101px at desktop width).

## D-96 — The Games board marks only a big rest edge, and its guide quotes the rate without the baseline (2026-10-16)

The gap-size column's four badges (NEUTRAL under 0.5, SMALL to 1, MEDIUM to 2, LARGE at 2+)
implied a ladder the results do not show. Measured ad hoc on 2026-10-16 over the called games
(rested team at home), the rested home team won 60.7% at 0.5–1, 60.0% at 1–2 and 59.5% at 2–3,
which is home court, then 61.8% at 3–5 and 65.3% at 5+. A rested visitor won 42.1% at 0.5–3 and
43.8% at 3+, so a LARGE badge on a rested visitor marked a team that usually loses. The 1.0 line
was left over from an older card. The owner chose one mark: a purple BIG REST EDGE badge, and the
row's accent edge, only when the rested team is at home, off a neutral site, by 3 or more. That is
exactly the backtest's 3+ bucket (`isBigRestEdge`, and a test pins 3 to `BACKTEST_THRESHOLDS`), so
the board marks the games the published rate is about. Every other row is blank, the column
is headed EDGE, and the slate summary's GAPS OF 2+ tile became BIG EDGES, counting the same games. 5+ was considered and refused as too rare: 49 such games in the 2026-27 schedule
against 192 at 3+.

A closed "How to read the board" toggle explains the three columns. Its BIG REST EDGE line reads
the 3+ rate and game count from `/api/analysis`, never typed. The owner decided it leaves out the
home-team baseline ("home teams win about 60% anyway"): the line is a reading key, not a claim, and
the venue comparison stays where the backtest itself is published. This is a deliberate exception to reading
every published rate against the venue baseline, scoped to this legend.

The refresh link became the owner's mock C: "Updated" with the receipt time beside a 32px outline
icon button in the heading row, which also absorbed the "View fetched at … (your time)" line under
the table.

## D-97 — The launch change freeze is withdrawn (2026-10-16)

The owner withdrew D-80 the day before it would have started: there is still work to ship before
and during opening week, and a freeze would hold all of it. `main` takes changes as before,
through the `verify` check and the owner's approval of each merge. The live-season checklist in
`LAUNCH_DAY.md` still applies to the first completed slate; it is a verification, no longer the
end of a freeze. Dependabot #131 and #128, held for the freeze, can be merged on their own checks.

## D-98 — Fatigue scores and rest gaps print at one decimal, cut rather than rounded (2026-10-16; the Game screen's detail line revised by D-200)

Revises the display half of D-87; the comparison half stands. The owner wanted a smaller, cleaner
figure ("X.Y, not X.YZ") with the calculation left alone. Nothing in the calculation changes: the
model rounds each score to two decimals when it computes it (`src/lib/fatigue.ts`), the gap is
rounded to two decimals only to remove float error (D-87), and every threshold, badge, backtest
bucket and published rate reads those values. Only the printed figure changes, through
`cutToTenths()` in `src/lib/rest-advantage-display.ts`, on every page that prints a fatigue score
or a rest gap.

Cut, not rounded, because each line the site draws (EVEN under 0.5, BIG REST EDGE at 3) is a tenth,
and a value is at or above a tenth exactly when its cut is. Measured on 2026-10-16 over 48,431
regular-season games: cutting puts no figure on the wrong side of a label; rounding puts 983 there
(749 "EVEN 0.5" rows and 234 rested-home rows printing 3.0 with no BIG REST EDGE), the D-87 problem
again. The cost the owner accepted: because the two scores and the gap are cut separately, the
printed scores differ from the printed gap by 0.1 in 20,889 of those games (rounding: 11,647), and
a cut figure reads up to 0.09 low. The slate's AVG REST GAP tile, which was rounded, is cut too, so
the board has one rule. Other statistics (correlations, expected wins, percentages) keep their own
precision.

## D-99 — Games gets a BY TEAM view, and the day arrows move onto the DATE label's line (2026-10-17)

The owner asked for one team's season with a simple rest advantage, after looking at a team
schedule page that listed date, opponent and time. Games now has two views behind BY DATE / BY
TEAM tabs (`GamesViewTabs`): the slate, and `/games/team?team=HOU&season=…`, read through
`GET /api/games/team`. The route is static with query parameters because the page-contract test
walks literal routes. The table is G · DATE · TIME (ET, or the result once final) · OPPONENT (full
branded name) · REST ADVANTAGE. The gap is turned to the selected team's side: +X.Y in the
rested color when the team is fresher, −X.Y in the fatigued color when the opponent is, EVEN under
0.5, and BIG when the board's own rule (`isBigRestEdge`) marks the game, whichever side it
favors. No flags, by owner choice. A phone drops G, the weekday and the time. The reader is the
board's own (`publishableGames()` plus the same fatigue pair), so a game shows the same gap on
both views; an e2e test compares the sign against `/api/games/[date]`.

On the board, the desktop day arrows sat at the ends of the date-text row, so they moved as
the weekday's length changed. They now sit at the right of the DATE label's line, clear of its
rule, and the long date moved into the Matchups heading. The phone keeps its week strip and
week arrows.

Amended the same day. Mid-season, a final shows its result where the time was ("W 116–89"),
as ESPN does, and a game that has tipped reads LIVE then PENDING on the board's clock. A phone,
which has no TIME column, puts the result under the date. The league released 80 games per team
for 2026-27 and leaves two open until the NBA Cup group stage ends, with no dates announced
(only the gap between the Dec 4–5 quarterfinals and the Dec 11 final). Those show as two rows
reading NBA CUP GAME · TBD, dated "Early Dec", with no opponent, time or gap, placed after the
team's last game on or before the quarterfinals and counted in the game numbers. They disappear
once ingest adds the real games.

## D-100 — The altitude carryover (ALT TRIP) is removed from the model (2026-10-17)

Settles the question D-91 left open. The owner chose removal over fixing the gap rule or hiding
the flag. The term charged 1.06 on the game after a road game at altitude, at any gap, while the
copy said the next night; ADR 0006 had measured it at 0.003 points. Removing it moves no published
rate at one decimal (headline 61.2%, baseline 59.9%, 3+ bucket 63.1%); the figures and the reasoning
are in the ADR 0006 amendment of the same date. A term that kept moving scores with its flag
hidden would be harder to explain than either keeping or removing it.

Changed with it: `fatigue.ts` charges altitude only for tonight's venue; the board shows ALT only
for a visitor at altitude (or either team at an elevated neutral site), and the matchup line no
longer says "after an altitude trip". The altitude flag now also requires tonight's venue to be at
altitude, so a row stored with the old 1.06 cannot raise it. The stored final and projected rows
that carried the term are recomputed, and `ml/rest_split_facts.json` is regenerated from them.


## D-101 — The Games board marks two sizes of rest edge, medium and large, and "big" leaves the board (2026-10-17)

Amends D-96. The site used "big" for three different gaps: 3 on the Games board, 1.5 on
/schedule and 7 on the home page. Measured on 2026-10-17 from the local feature export over the
called games, the rested home team won 60.0% at 0.5–3 (home court, 59.9%), 61.9% at 3–5 (6,707
games) and 65.3% at 5+ (3,756 games). A rested visitor won 42.0%, 43.8% and 44.7% over the same
sizes, below an even game at every size. The owner chose one vocabulary for every tab: EVEN under
0.5, small 0.5–3, medium 3–5, large 5+, with "3+ edges" for a combined count.

On the Games tabs the BIG REST EDGE badge becomes MEDIUM REST EDGE (outlined) or LARGE REST EDGE
(filled), still only for the rested team at home off a neutral site (`restEdgeSize`,
`src/components/matchup-parts.tsx`; a test pins 3 and 5 to `BACKTEST_THRESHOLDS`). A small gap
earns no mark, because it is home court and nothing more. The row's accent edge marks both sizes.
The slate summary's BIG EDGES tile becomes 3+ EDGES and BY TEAM's BIG REST EDGES count becomes
3+ REST EDGES, counting the same games as before; BY TEAM's row marker reads MEDIUM or LARGE. The
board guide quotes each size's rate and game count, large from the 3+ … 5+ cumulative buckets
`/api/analysis` already ships and medium as the 3+ bucket less the 5+ one (`restEdgeRates`), still
without the venue baseline under D-96's exception. The board's last column minimum grew from 120
to 160px so MEDIUM REST EDGE fits beside the chevron at the table's minimum width. D-96's refusal
of a 5+ mark as too rare is reversed: it now marks the larger of two sizes rather than standing
alone. The other tabs (/analysis, home page, /schedule, Behind the Data, /season) move to the same
vocabulary in their own changes.

## D-102 — /analysis reads the rested-home rate by three disjoint gap sizes and by era (2026-10-17)

Follows D-101. The page charted cumulative thresholds (RA ≥ 2 … ≥ 7), where every bucket repeated
the games of the ones above it, so a click on RA ≥ 2 opened the 5+ games as well and "is a bigger
gap worth more" compared mostly the same games. Its season chart split 41 seasons, about 90
large-gap games in an average season (3,756 over 41), with whiskers too wide to read one season.

The owner approved, on 2026-10-17: the ranges small 0.5–3, medium 3–5 and large 5+, each game in
one (`GAP_RANGES`, `src/lib/rest-advantage-evidence.ts`; a test pins the bounds to the board's
MEDIUM and LARGE lines). The "ANY GAP" tile becomes HOME TEAM MORE RESTED with "GAP 0.5 OR MORE"
on its detail line, because "any gap" read as every game. The gap-size chart plots each range
against the venue baseline with a 95% whisker, and a bar click opens that range's games. The
season chart is replaced by five-season eras (`groupSeasonsIntoEras`, complete seasons only), each
range read against the era's own home rate, beside a line of home court by season so the drift in
the baseline is visible on its own. The reading paragraph names all three ranges, calls a lift
inside 1.96 standard errors "within the noise", and says the gain sits in the bigger gaps only when
large clears small by more than their combined standard error (`buildAnalysisClaims`).

The explorer replaces its minimum-gap filter with Rest gap (all, small, medium, large) and Rested
team (home, visitor, either), defaults to the rested team at home so its rows match the rates
above, and leaves out neutral-site games. `/api/games/search` takes `gap` and `side`; `minRA` stays
for other callers. `/api/analysis` keeps `thresholds` (the Games board reads them, D-101) and its
`seasonMinRA` parameter, which no page sends now.

## D-103 — Schedule Edge's big edge starts at 3, the medium gap size (2026-10-17)

Follows D-101 and D-102. Schedule Edge counted a fatigue gap of 1.5 or more as a big edge, so a
1.5 gap was big on /schedule and small on Games and Model Results. The owner approved, on
2026-10-17, moving the line to 3: `BIG_EDGE_FATIGUE_THRESHOLD` now reads the medium range's floor
from `GAP_RANGES`, so a big edge is a medium or large rest edge on every tab, and the page copy
reads the constant instead of typing 1.5. The 0.5 call line, net edge games and the Worth column
are unchanged; only the big-edge counts shrink. The constant lives in `schedule-disparity.ts`, not
`fatigue.ts`, so it is not a ratified coefficient.

## D-104 — The home page's widest-gap finding reads the large gap size, 5+ (2026-10-17)

Follows D-101 and D-102. The home page's rest finding compared the venue baseline with the
rested home team at a gap of 7 or more, a cutoff no other tab used. The owner approved the gap
sizes on 2026-10-17, and the finding now reads the large range's floor from `GAP_RANGES`
(`historicalHomeFinding`, `src/lib/home-findings.ts`), so it counts the same 5+ games that
/analysis calls large. `/api/analysis` already ships a cumulative 5+ bucket, so no query or
artifact changes. The copy names the size instead of the superlative: "Large rest gaps", "a large
rest gap (a rest-advantage gap of 5 or more)", with the number read from the same constant, and
the bar reads "Rested home team · large gap".

## D-105 — Season Report's per-season tier reads the medium gap size, 3+ (2026-10-17)

Follows D-101, D-102 and D-103. `/api/season-report` returned one gap tier beside the overall
rested-home rate, the called games at a gap of 2 or more (`atLeastTwo`). The page never rendered
it, so no copy changes, but 2 is not a line in the site's vocabulary and the field was the last
tier on the season path that disagreed with it. `THREE_PLUS_THRESHOLD` in `season-report.ts` now
reads the medium range's floor from `GAP_RANGES`, and the field is renamed `threePlus`: the called
games at a gap of 3 or more, the same "3+ edges" the Games board and Schedule Edge count. The
comparison runs on the two-decimal gap (D-87), so 2.99 is out and 3.00 is in. The overall rate,
team records, widest-gap list and weekly curve do not read the tier and are unchanged. A separate
large (5+) tier is not added: one season holds too few large-gap games to read.

## D-106 — Behind the Data's rest-advantage tables read the three gap sizes (2026-10-18)

Follows D-101 and D-102 and finishes the move. `/behind-the-data/rest-advantage` printed the
rested road team by cumulative rungs (≥ 2 … ≥ 7) and named each era's best rung, so every rung
repeated the games of the ones above it, as on /analysis before D-102. `scripts/measure_uncalled_half.ts`
now writes `ranges` (small 0.5–3, medium 3–5, large 5+, from `GAP_RANGES`, each game in one) in
place of `ladder` for both venue rows and every era, and the page's tables and notes read them.
It was re-run against the database on 2026-10-18 after the owner moved Supabase to Pro: every
total matched the previous run, and each range equals the old rungs subtracted. The note that
quoted the last ten seasons' ≥ 4 rung (52.4%, 229 games) now quotes the last five seasons'
medium size (52.1%, 240 games), the group above even on a sample of 200 or more, so "no threshold
rescues it" stays retired. Pooled over every season, no road size reaches even. The test that
pinned the home row flattening between gaps 5 and 7 is removed, because the large size no longer
splits above 5.

## D-107 — BY TEAM rows open their game on the board, and the columns share the width (2026-10-18)

Amends D-99. The owner found the team schedule's columns uneven: G, DATE, TIME and REST
ADVANTAGE shrank to their content, so OPPONENT took 892 of 1,232px at 1440px and the gap sat
stranded at the far right. From the small breakpoint up the columns now take shares (6%, 18%,
18%, the rest, 20%); a phone keeps them sized to content. The owner also asked for a way from a
row to that game's detail, and chose the board over an inline expansion: each row links to
`/games?season=…&date=…&game=<id>#game-<id>`, which the board already opens and scrolls to, the
pattern Season Report's loudest calls use. An inline expansion would have duplicated the board's
detail panel and needed the fatigue breakdown in `/api/games/team`. The OPPONENT name is the real
link; a click elsewhere on the row follows it, and a chevron marks the row except on a phone,
where the gap column has no room. The link is a client navigation and the board replaces rather
than pushes its first URL, so Back returns to the team's season at the same scroll position.

## D-108 — "3+ rest edge" on every tab, the venue said beside it, and "gap" kept for the fatigue gap (2026-10-18)

From the 2026-10-18 full-service audit, on the owner's direction. Three labels counted the same
medium-plus-large gaps under different names: the Games slate's "3+ EDGES", BY TEAM's "3+ REST
EDGES" and Schedule Edge's "big edge" / "big (3+)". They now all read "3+ rest edge(s)"; "big edge"
is retired from the UI (the `BIG_EDGE_FATIGUE_THRESHOLD` constant keeps its name). The label
names the gap only, and which games are counted is said beside it: the Games and BY TEAM tiles
count only games where the rested team is at home (`restEdgeSize`) and say so beside the figure
(`SummaryItem.note`): AT HOME on the Games slate, where a longer note would push the first game
under the phone dock, and RESTED TEAM AT HOME on BY TEAM, where "at home" alone could read as that
team's home games. Schedule Edge counts either venue and its column definition says so.
The league field `gamesWithLargeEdge` is renamed `gamesWithThreePlusEdge`, since "large" means 5+
since D-101.

"Gap" means the fatigue-score difference everywhere since D-101, but Season Report's "Gap from
home rate" and Home-Court Advantage's "Gap" column were percentage points from the home baseline.
They now read "Vs home rate" and "Vs baseline", as /analysis and Behind the Data already did.

Removed as unused in the same pass: the cumulative 2+ and 7+ backtest buckets (`BACKTEST_THRESHOLDS`
is now 3 and 5, the two the board guide and home page read); Season Report's `netEdgeGames`, which
no page rendered and which counted opener games that Schedule Edge's field of the same name
leaves out, so four teams in 2024-25 differed by one; the per-team rest-days edge counters in
`schedule-disparity.ts`, which never left the module; and `buildRestAdvantageEvidence` /
`toEvidenceSource`, which had no caller. The Games badge thresholds now read the gap sizes'
floors. `src/data/win-total-benchmark.json` was regenerated after D-100: r −0.0149 → −0.0114 on
the same 884 team-seasons, still no relationship, displayed as −0.01 as before.

## D-109 — One name for the called group: "rested team at home" (2026-10-18)

From the 2026-10-18 audit. The same games, the more-rested team playing at home off a neutral
site (`isCalledSide`), were named five ways: HOME TEAM MORE RESTED on /analysis, "Rested home
team" on the home page, "Rested-at-home" on /season, "Rested-home" on /home-court and "Rested
team at home" on Behind the Data. The owner chose "rested team at home" for prose, tiles,
headings and chart labels, the glossary's existing preference and the pair of "rested team on
the road", and "Rested at home" for a narrow table column or tile. The home page heading now
reads "Large rest gaps / for the rested team at home". Identifiers and the rest-advantage metric
names are unchanged.


## D-110 — Closeout scope and timing (2026-10-18)

The owner selected antislop throughout implementation and the confirmed accessibility, loading
and layout defects from audit-002. Shareable Model Results filters, extra chart keyboard actions
and the configurable Schedule column remain deferred; existing native filters remain available.
The footer notice stays 12px by the owner's Oct 17 choice, and Find a page keeps its visible
footer entry. The earlier off-Mac backup and phone-push refusals and odds-feed scope exclusion
remain settled decisions, not renewed requests.

The owner kept GitHub Actions plus the existing maintenance monitor. The daily schedule is
21:17 UTC, not 21:00; the Oct 17 run 39077701963 began at 23:06:12 UTC, 1h49m12s late.
Hourly Vercel score/recovery runs remain separate. This records the accepted timing limitation,
not a guarantee of punctual daily execution or completed-game verification.

The owner requested explicit postponed/cancelled support. Read-only live catalog inspection
found games.status is unconstrained varchar with no CHECK; no migration is required.
Implementation and independent persistence review must precede release. Source status, future
derived-score invalidation and recovery must be verified together; a label alone does not close it.

## D-111 — Independent audit recommendations and sky-tinted neutrals (2026-10-18)

After reading the October 18 independent HTML audit, the owner approved all nine findings,
the Schedule team-name shortcut, the explicit homepage gap unit, and the applicable Studio
Illicit recommendations. The scope is clearer data meaning, native interaction semantics,
conditional-state recovery, and deliberate neutral colors. Calculations, coefficients,
publication filters, the scheduler and previously deferred features keep their existing scope.

The owner requested a very subtle sky-blue tint in the whites. Page, panel and secondary
surfaces use `#F3F8FC`, `#FBFDFF` and `#EAF2F8`; rules use `#C8D5E0` and `#BDCDD9`.
The dark homepage's off-white becomes `#F2F8FD`. Indigo remains the interface accent;
rose/teal retain data semantics. Browser/PWA theme colors follow the page ground.

Studio Illicit's advice is applied through visible action feedback, local recovery controls,
clearer hierarchy and consistent surfaces. Repeated data exploration and keyboard actions
remain immediate; the existing brief Home entrance and bars retain reduced-motion guards.
No new motion library, decorative loops, animated numbers or scroll-revealed research is needed.
Design dials: ENERGY 1, RHYTHM 2, MOTION 1, within the existing Front Office direction.

## D-112 — Homepage compares the latest ten completed seasons (2026-10-18)

The owner approved replacing the homepage's whole-history comparison with the latest ten
completed regular seasons. Both the all-home baseline and the large-rest-gap group use the
same season list, chosen from the baseline's completion metadata. The large-gap definition
remains 5+ fatigue-score points; neutral sites and existing publication exclusions remain unchanged.

Sum wins and game counts before calculating rates and their percentage-point difference.
Do not average rounded annual rates or subtract the two rounded display percentages. State the
period, actual season count, sample sizes and rounding basis beside the finding. A season with
zero large-gap games still contributes its home baseline; an ongoing season contributes to neither
group. Fewer than ten available completed seasons receive an honest count. The evidence date
comes from the selected window. The reason is relevance to the recent NBA, not a larger result.

A homepage-specific stamped cache reads the eligible game population once, then the completion
set, and uses the canonical backtest builder for both series. It reuses existing stamp readers and
maximum age. The shared Analysis API and Home-court study keep their historical populations.

## D-113 — Team schedule headers and review-only visual options (2026-10-18)

The owner requested Game for the column that shows either a tip-off time or a completed result.
Eastern Time (ET) moves to a table note; all column headings stay on one line. The number heading
uses #, and the narrow rest-advantage heading uses RA with an explicit key. Under the existing
phone layout, result/state remains below the date. Alternative column structures are prototypes
for owner review, not approved production layout changes.

The owner also requested a visual preview of a third Home-court series for large rest gaps.
That exploration stays on a throwaway prototype branch. It does not change the published
100-game display policy or add a live chart series before a product decision.

## D-114 — Optional large-gap history and team schedule A (2026-10-19)

The owner selected table A: number, date, opponent, Game, rest gap. Phones hide the number
but retain Game, so tip-off times and completed results have their own column. Eastern Time
and the rest-advantage unit remain in a nearby key; headers remain on one line. Existing
selected-team signs, game links, lifecycle states and Cup placeholder numbering are preserved.

The Home-court chart keeps its original two series initially. An accessible toggle adds the
raw annual record for the rested home team with a rest gap of 5+ fatigue-score points. This
explicit exploration mode may show fewer than 100 games; wins, sample counts and a visible
small-sample warning accompany those observations. It does not relax the existing 100-game
gate for the ordinary rested-home series (0.5+), change the homepage window, or alter the model.
Missing/zero-game seasons interrupt the optional line instead of becoming 0% observations.
The chart scale includes enabled observations, including legitimate 0% and 100% outcomes.

A dedicated home-court response derives both annual groups from the same canonical eligible
game rows and completion metadata. It avoids joining differently refreshed responses and
keeps the toggle a local view change. Existing annual displayed-rate subtraction (D-93) and
homepage raw pooled-rate subtraction (D-112) remain separate rules. Chart headings receive
space above the title as well as beside it; the nested title in this chart previously missed
the padding applied to direct report headings.

### D-114 amendment — Filled markers and paired seasonal comparisons (2026-10-19)

After reviewing the stacked-inspection mock (`0358ade` on the prototype branch), the owner
approved filled circles for all three chart series and one general sample-size statement.
Remove open/closed sample-size encodings and individual below-100 warnings. Keep the actual
wins and denominators, ordinary 0.5+ presentation gate, raw 5+ observations and missing-data
semantics. A general statement explains that seasonal sample sizes vary, these are observed
records rather than precise estimates, and the overlapping groups do not establish causation.

Season and Home remain together on the left of the inspection panel. The right stacks the
0.5+ and optional 5+ records, each with its own difference from that season's home rate.
Both use displayed-rate subtraction (D-93); a missing record has no percentage-point value.
Use threshold labels, since 0.5+ includes the 5+ group. The toggle starts off, preserves the
selected season and reveals the second comparison row when enabled. A guide and filled
selected points replace the hollow selection ring. The owner also authorized PR merge and
ordinary application deployment after verification.

## D-115 — Quiet season availability guidance (2026-10-19)

The owner chose a simple inline “Awaiting season data” guide, with the previous usable
publication and the current schedule as the useful next actions. The all-teams-ten-final-games
condition is an internal availability rule for current-season result views, not a public
milestone, progress counter, statistical-significance claim, or reason to withhold schedules.
Historical research windows and the existing ordinary 100-eligible-game win-rate rule remain
unchanged. Games continues to publish individual results as they arrive.

Readiness counts score-bearing final regular-season appearances for all expected franchises,
including neutral fixtures and teams with zero recorded games. It is deliberately independent
of fatigue availability and the analytical abnormal-stretch exclusions. This operational
population is an explicit exception to the published-game-row filter: it publishes availability
metadata, not analytical game rows. Readiness never blanks the shared Season Report workload
API consumed by Schedule Edge.

A date is a schedule-derived estimate: use the latest tenth usable fixture date across all
expected teams, only when each team has enough scheduled coverage. Say “Expected after the
November 11 games (ET)” when that is what the schedule supports, not “available by” before
those games finish. Remove an expired estimate while data remains unavailable. Missing
readiness is unknown/error, not zero games. Explicit season selection and browser history
remain authoritative while responses resolve.

Publication coverage remains a separate requirement. Shooting, Officiating, Expected Shot
Value and Playoff Rest must not promise publication on a regular-season checkpoint. Their
latest published season stays available, and each missing edition has an honest guide.
Availability Cost remains a historical study. The Shooting exporter checks the same internal
availability rule before replacing its artifact when current/upcoming-season input exists;
this also prevents early results entering pooled career estimates and expanded histories.
The Python/TypeScript franchise sets are pinned together by a contract test. Broader recent-ten-season comparison changes
are deferred. The homepage's existing recent-ten-season period moves below its finding
explanation; values, cohorts and baseline remain unchanged.

## D-116 — Upcoming large rest edges (2026-10-19)

The owner selected “Upcoming large rest edges.” Keep the compact wrapping strip on Games,
rested-team-at-home scope, the 5+ fatigue-score-point floor, projected labels and date-jump
behavior. Select the earliest three qualifying games across the full upcoming population,
not the strongest three across the season or a re-sort of a strongest-only reserve.
Filter before limiting; order by Eastern game date, actual tip-off within a date, then stable
game ID. Unknown tip times follow known times on the same date. A small chronological reserve
allows the strip to replace games after tip-off without showing already-started games.


## D-117 — Official v1.0.0 release and version baseline (2026-10-19)

The owner designated October 19, 2026 as FullCourt's official release date and the
current website as v1.0.0. This supersedes the earlier requirement to delay the
announcement and v1.0.0 tag until a verified completed slate. That operational
verification remains outstanding; it is no longer a release-designation gate.

`package.json`, the root CHANGELOG.md, immutable version tags, and GitHub releases
record subsequent versions. Increment the version for each production release;
patch for fixes, minor for compatible features, major for breaking changes.
The shipped production baseline is `114617dc91927382c804a40aff0a54d81461476a`;
the release tag includes its version/documentation record without product changes.


## D-118 — Shooting current-season awaiting view (2026-10-19)

The owner requested the same clear separation as Season Report: the current season
shows “Awaiting results” without an automatically substituted previous-season table.
Default Shooting to the current season, including when absent from the export; keep
the selector and a link to the actual prior publication. Explicit historical views
remain usable and do not show a current-season notice. Preserve publication and
readiness as separate requirements, career-pooling safeguards, URL/Back behavior,
and recoverable errors. This is the v1.0.1 patch following the v1.0.0 baseline.


## D-119 — Clear chart, playoff and team-record comparisons (2026-10-19)

The owner approved the recommendations from prototype `0719987` on the local
`prototype/team-records-legend` branch: chart controls B, trend A, playoff labels A,
and team records A. This is the v1.0.2 release scope.

Home-court history removes the duplicate season selector while keeping hover, tap,
and keyboard inspection, the optional 5+ series, filled markers, paired baseline
readouts and the general sample-size caveat. The ordinary inference gate remains.

Model Results replaces the flat all-history home rate with a dashed five-season
average beside annual observations. Pool home wins and games over exactly five
completed consecutive seasons; leave missing windows empty rather than bridge gaps
or include ongoing seasons. Existing eligible pre-bubble 2019–20 data remains. Use
the existing unfiltered analytical response; no coefficient fit, forecast, new
request or publication-population change is implied. Explain the calculation in
plain terms with additional method detail available separately.

Playoffs leads with the named team's series win chance from the model trained only
on earlier seasons. This is a historical replay, not proof of a forecast published
before the series, an accuracy percentage or rest's isolated effect. Keep the
full-sample fit in “Fit using known results” details and explain that it includes
known results. If no earlier-history pick exists, the primary summary stays
unavailable; do not use the full-sample fit for its correctness badge or card color.

Team records retain the table and compare rested-at-home with tired-on-road
records. A subtle amber/neutral/teal key and explicit labels use the selected
season's league home/rest gap as midpoint, never zero or a fatigue-management
ranking. Color describes the gap, not causality, confidence or a zero-days-rest
effect. Missing rates or league comparison remain untinted/unavailable. Preserve
counts, nulls and sample labels. Calculate each team's percentage-point difference
from unrounded win fractions, then round once; the league reference already does
this from aggregate counts. No model coefficient, schema or generated figure changes.

## D-120 — Mileage label and itinerary research scope (2026-10-20)

The owner chose **Mileage** as the visible term and wants the estimation method
explained in Behind the Data rather than adding “estimated” to each label.
Retain rolling-window or period context so a per-game seven-day value cannot be
mistaken for a season total. This records the approved wording direction; no
production label change is claimed by the research-only audit.

The owner requested a full 2026-27 schedule audit and deeper research into
geography-dependent returns home between consecutive away games. This does not
approve an automatic gap-based or geography-based home-return rule, airport
substitution, coefficient change, or rescore. Document observed itineraries and
hypothetical detours separately. The initial October–December report remains a
dated snapshot; the full-season report extends its scope.

## D-121 — Correct historical inputs and recalculate the full evidence (2026-10-20)

The owner accepted the all-season audit recommendations and requested continued
implementation, all-season recalculation and regenerated winning percentages.
ADR 0011 records the accepted physical-venue, homecoming and clock semantics.
Use confirmed overtime, postseason sublabels, neutral status and revised tips;
retain unknown results/tips, unverified venue candidates and actual itineraries
as unknown. Later primary corroboration closes the eight completed Austin cases;
the original audit remains an immutable earlier evidence snapshot.

Keep the ratified coefficient values and the existing evaluation protocol. Apply
actual arena endpoints to every travel leg and keep Mileage as the visible label.
Regenerate affected live and static statistics together, preserving denominators,
venue baselines, separate visitor results and historical resolved predictions.
No airport replacement or automatic geography-based home stop is approved.

The next patch is prepared as v1.0.3. Completion requires a restored-database
rehearsal, independent review of the exact candidate, and observed UI/API results.
Production replacement still requires immediate approval under the operating
policy; this instruction authorizes preparation and local recalculation rather
than bypassing that final data-write boundary. Use a short maintenance cutover
and verify canonical cache freshness before resuming writers. Do not mark this
patch released merely because local implementation or tests pass.


D-121 implementation clarification (2026-10-20): include the three completed Cup finals and
2020 play-in as explicit nonregular workload fixtures, preserving regular publication cohorts.
Correct the bounded restart's known Disney-campus geography and neutral status without
claiming exact court coordinates or validating the normal-travel model for the bubble.
The existing bubble exclusion and all ratified scoring terms remain. Completed-analysis
cache keys must follow the actual selected game/fatigue inputs, including deleted or restored
score sides, rather than only final-result counts.

## D-122 — Preserve playoff model history while correcting stale inputs (2026-10-20)

The full rebuild confirmed eleven stale playoff feature values from primary records.
Within the owner's all-data correction request, repair these values and regenerate both
walk-forward and known-results outputs under `logistic_grind_v2_r20261020` (ADR 0012).
Keep existing v1/v2 prediction rows unchanged, select the new revision explicitly, and
retain the same model features and evaluation protocol. Extend the atomic correction,
backup/CAS and conditional rollback to both playoff tables. This is preparation; the
production mass-update approval boundary still applies.

## D-123 — Count played zero-shot games in personal rest history (2026-10-20)

The final cross-module audit confirmed that filtering to shooting attempts before deriving
personal rest omits real appearances. Follow confirmed competitive NBA appearances first,
then keep the existing regular-season shooting outcome cohort and comparison thresholds
(ADR 0013). Add source-evidenced Cup participation, resolve or withhold relevant ambiguous
appearance histories, and regenerate player/career estimates with the existing protocol.
This is a separate v1.0.4 data correction; v1.0.3 game-level geometry, coefficients and
production transaction remain unchanged. The owner's approved all-data correctness scope
includes this confirmed defect; no new optional feature or production schema change is added.

## D-124 — Restore Availability's regular-season history joins (2026-10-20)

The same five source-evidenced alternate IDs disappear before Availability's rolling
windows. Apply validated aliases and a coverage guard to all three producers, preserve
the regular-season five-game rotation/twenty-appearance quality protocol, and share only
confirmed participation/minute corrections (ADR 0014). Rebuild and report cohort and
estimate changes without tuning the model to retain old figures. Unknown history cannot
be treated as absence or zero minutes. Include this confirmed adjacent defect in v1.0.4;
no Cup/playoff estimator expansion, fatigue coefficient or production database change.

D-124 source amendment: independent review of the contemporary AP full box score confirms
one 1996 Marciulionis player-game belongs to Denver/away, although the current NBA archive
and cached player data assign it to Cleveland/home. Apply an exact guarded shared source
identity correction; preserve shot/rest math and the stored 101–86 game score. Correct
the resulting Shooting season team label and Availability histories, retaining raw evidence.

## D-125 — Display shooting gaps from exact counts (2026-10-20)

Built-browser verification exposed +23.9 versus +24.0 for identical season/career arms.
Intermediate two-decimal eFG values followed different floating-point paths. Append
whole/no-rest/rested integer `2*FGM + 3PM` numerators to the existing columnar rows,
retain the original eleven columns and legacy fallback, and derive display rates and
pooled raw gaps from exact counts. Keep classification, thresholds, standard-error and
shrinkage protocols unchanged; use the same precise raw career gap in both displays.
Independent review accepted this bounded precision correction within v1.0.4.

## D-126 — Use transaction pooling without driver pipelining (2026-10-20)

Concurrent production API reads hit Supabase's shared-session client limit
(`EMAXCONNSESSION`, 15 clients) despite a one-connection Vercel pool per worker. Use the
shared transaction endpoint on port 6543 for Vercel and preserve the local/session URL
choice for persistent tools. Pool size alone cannot bound connections across workers.

Supabase's [connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)
and [Postgres.js warning](https://supabase.com/docs/guides/database/postgres-js) rule out
query pipelining. Installed postgres-js 3.4.9 writes the next query before its
`max_pipeline` check: one still permits overlap, while zero prevents BEGIN's reservation
hook. Replace the shared application driver with pinned node-postgres 8.23.1, explicitly
disable pipelining, and use unnamed statements. Standalone raw analytics retain postgres-js.
Adapt raw execution consumers to `result.rows` without changing SQL cohorts or arithmetic.

Keep one connection per Vercel worker, 20-second idle retirement and a five-second
connection/acquisition deadline. pg creates a fresh client on demand after failure, with
no automatic query retry. Own transaction checkout/release because Drizzle 0.45.4 issues
BEGIN outside its pool-release guard; destroy failed transactions and handle idle as well
as checked-out client errors. Preserve locks, rollback and transaction-local writer settings.

Use `DATABASE_SSL_CA` with the dashboard PEM to verify TLS/server identity. Reject URL
SSL overrides when it is supplied; retain local PostgreSQL without TLS when unset.
This v1.0.5 candidate changes no schema, stored figures, coefficients or predictions.
Disposable PostgreSQL writer/lifecycle/freshness contracts and connection-failure probes
pass; authenticated read-only transaction-pool/TLS probes pass independently. Preview,
canonical API parity, exact-candidate review and production deployment remain release gates.


## D-127 — Restore the historical homepage comparison (2026-10-20)

The owner reverses D-112’s ten-season homepage window. Pool all eligible completed
regular seasons for both large-gap rested-home results and the home baseline. Preserve
the 5+ fatigue-point threshold, current cohort filters, raw-count weighting and uncertainty
caveats. Keep the period below the explanation and identify the full date range.

## D-128 — Audit every published method against its producer (2026-10-20)

The owner requested every Behind the Data tab be checked for outdated numbers and claims.
The [audit record](research/2026-10-20-methods-accuracy-audit.md) covers all twelve routes.
Describe the actual exposure, cohort, evaluation and source limits; distinguish fresh
generated results from dated archived research, observed events from modeled proxies, and
retrospective reconstructions from contemporaneously published forecasts. Fix explanations
without modifying coefficients, artifacts or database records. Exact candidate review,
preview and canonical verification remain delivery gates.

## D-129 — Confirm historical overtime before publishing its downstream rates (2026-10-20)

A fresh release audit reproduced the public arithmetic, then found that the remaining
5,815 source-unconfirmed final games included genuine overtime stored as zero. Retained
NBA box scores and independent review confirm 346 positive overtime corrections, including
one five-overtime game. The original archive-only decisions retain 14 conflicts; exact,
reviewed supplements confirm their duration from period/minute evidence plus official team
records or contemporary score reports. No blanket source exception is introduced.

[ADR 0015](adr/0015-historical-overtime-requires-period-evidence.md) defines the separate
OT-only transition, complete engine replay, source-to-fresh-backup bridge, row preservation
and recovery contract. The cumulative registry retains every earlier correction and four
workload fixtures. Source decisions and the generated publication record live in the
[correction report](research/2026-10-20-overtime-correction/README.md).

The correction does not change game results, dates, coefficients, resolved predictions or
playoff tables. Regenerate every fatigue-dependent publication, including schedule calibration
and the archived market check. Keep the original fitting windows. The historical rates remain
descriptive associations; the source repair does not establish a causal rest effect.

The playoff coefficient table also needs explicit attribution to its separate L2, C=1
interpretation fit. Its values are valid, but they are not the unregularized coefficients
used to generate the displayed series probabilities.

Production acceptance requires the exact frozen candidate review, local rollback/restart
verification, immediate owner approval of the production update, and matching public data
and deployment checks. Local preparation alone does not establish a repaired live site.

## D-130 — Refuse stale research inputs; retain frozen audit evidence (2026-10-20)

The owner requested repository/local cleanup after the numeric audit. Keep active analytical
programs and immutable correction evidence. Remove reproducible build output, archive previous
local research outputs, and synchronize current local outputs to the verified recalculation.

The active fatigue export/prepare/analysis chain must reject silently stale inputs. Publish
content-bound success receipts only after successful generation and fidelity checks; bind
preparation to the exact player/team cache inventory and producing source. Pin `tsconfig.json`
alongside the source inventory because alias resolution selects computation dependencies;
resolve the closure test with that configuration rather than a separately hardcoded map. Consumers check
before calculations or writes. Missing legacy receipts require actual regeneration, not
retroactive certification. These guards establish local consistency, not production database
freshness or upstream source truth. No coefficients, evaluation windows or analytics formulas
change; frozen historical manifests and reports remain reproducible at their original paths.

## D-131 — Source actual historical arenas before recomputing their findings (2026-10-20)

The owner requests independent verification of the post-PR-187 audit before a new production
update. The unchanged independent Python replay first confirmed every released fatigue side
and the earlier overtime follow-through. A new sourced register covers all 30 franchises,
including within-metro moves and a single physical point for the shared Lakers/Clippers arena.
Actual first/last observed game dates remain separate from effective offseason base bounds.
Mapped venue points, building centroids and manually selected historical map points retain
source methods and uncertainty; none is advertised as a surveyed court center.

Keep ADR 0011's arena-distance estimate, one-mile tolerance, existing coefficients, workload
windows and designated-home rule. A temporary arena does not establish an operating-base
relocation. Atlanta's two mixed-arena seasons retain their released modeled base explicitly;
all 73 home fixtures need separate physical overrides, and missing overrides fail rather than
placing a game in the demolished Omni. San Jose/Tacoma and the evidenced Tampa/Katrina bases
retain the same distinction. The 1992 Las Vegas Lakers game remains home-designated, matching
the Anaheim rule. One November 1990 Tacoma building placement is explicitly triangulated
from primary reports; its exact-fixture inference is a separate approval disclosure.

Fix shooting by validating source-to-canonical fixture aliases, not by accepting a broader ID
filter alone. Preserve the native L2M report ID and append its validated canonical link.
Neutral-inclusive evidence coverage and venue-baseline coverage are separate populations.
The two New Orleans conference cells are metadata corrections, not model or prediction edits.
Section 7's definitions, hypothetical home returns, seed proxy and preserved prediction
history remain report-only; 2026-27 grading remains deferred.

The separate [arena transition](../scripts/arena-correction/README.md) authenticates the released
old-source replay, exact new-source replay, full-domain compare-and-swap, changed-side-only
writes, guarded future forecasts and conditional rollback. Recompute dependent artifacts with
their producers and compare all published populations and season Mileage. Production requires
a fresh verified backup, exact frozen independent review and the owner's new approval of the
manifest and before/after evidence; local preparation is not a live correction.

The retained prediction tools must honor the same preservation boundary: historical
current-rule differences are diagnostics, not a failed history-rebuild instruction. The
legacy reset command becomes report-only and refuses `--apply` before loading environment
or database access; verification separates actual integrity/future-call defects from
preserved historical drift. No historical reset/backfill or 2026-27 grading is authorized.


## D-132 — redact extracted public-page credentials before publication (2026-10-20)

GitHub secret alert #1 identified a Google Maps embed key copied from the public Smoothie
King Center directions page into D-131's extracted research metadata. It did not match
FullCourt's environment credentials. Public provenance does not establish account ownership,
restrictions or permission to republish it. Redact that query value in the public derivative;
retain the exact original HTML and metadata privately for the approved source proof.
Keep the alert open: no revocation or earlier-public-history removal is established.
The metadata URL contract runs in normal CI before future publication.

The original reviewed implementation and approved six-domain manifest remain the private
execution source of truth. The sanitized public release must be independently byte-compared
against that implementation for runtime, scorer, lockfile and generated outputs. A bridge
receipt binds both candidates and the original/redacted metadata hashes; do not rewrite the
approved proof or describe redacted metadata as the original bytes. See the dated
[audit ledger](research/2026-10-20-arena-shooting/AUDIT_LEDGER.md#v10-public-source-metadata-embed-key-exposure-2026-10-20).

## 2026-10-21: Approved result-season defaults, pending implementation

The owner approved the mobile-audit follow-up recommendation: result-oriented tabs default
to their latest published usable season on both mobile and desktop. An explicitly selected
new season remains selected and shows Awaiting rather than silently substituting prior data.
This changes the default direction recorded for Shooting in D-118; it is approved design,
not a claim that runtime behavior has already changed.

Games, By Team and Schedule Edge keep the current schedule. Current-season results still
require the existing all-teams-ten-valid-finals readiness condition where applicable AND
actual module publication. Playoff Rest follows playoff publication, not that regular-season
checkpoint. Historical analyses keep their own study windows. Preserve explicit season URLs,
Back/Forward behavior, publication gaps, venue baselines and existing sample gates. Previous
results must be labelled with their actual season; new-season status should be concise.
The report contains policy previews; implementation and release verification remain future work.

Follow-up owner review: per-study page switching is a report-only control, not a new set
of boxed tabs inside Season Report. D05 is pending further review with the graph, selected
season and raw RA 5+ toggle connected. D10 is also pending: preserve the existing player
comparison table/chart style and simplify its columns and headers, rather than replacing
it with player cards. The second exported decision file approves D06's selection summary
and explicit browse action, D07's single-map model toggle retaining the selected location,
D08's annual readout, and D09's 15px body with text-role corrections. These are approved
directions, not claims of implemented or deployed behavior.


## D-133 — Approved mobile UX and published result defaults (2026-10-21)

The owner approved all ten audit choices, including the revised D02, D05 and D10.
D01 prioritizes a full matchup; D03 puts Schedule summary and rankings before detailed
status; D04 presents coverage by field with From, Source and Note. D05 links the graph,
season selector and baseline/rested-home/raw-5+ readout. D06 requires an explicit Browse
action after selection. D07 keeps one court and the selected location across model changes.
D08 adds a measured-season readout. D09 keeps 15px prose and repairs text roles. D10 keeps
the comparison table with four columns and advanced filters behind a disclosure.

This supersedes the pending D05/D10 status above and the old Shooting current-season
default. Actual module publication and current-season readiness are independent requirements;
explicit current-season selection remains Awaiting. Schedule APIs remain available to
Schedule Edge. No coefficients, generated analytics, schema or historical predictions change.
The owner separately authorized final security review, main merge and production release.

## D-134 — Explore compact cards on phones (2026-10-21)

The owner selected variant A from the October 21 Explore layout comparison. Below 640px,
keep all seven category/title/description/action cards but fit their height to content,
use a 10px gap and a small unboxed arrow, and reduce padding and title size. This makes
the study directory easier to scan on a phone without changing its navigation structure.
Use “Pick a basketball question.” as the mobile introduction and concise mobile descriptions
for Playoff Rest, Expected Shot Value, Officiating and Model Results. Whole-card links and
visible keyboard focus remain. Preserve desktop copy and equal-height two-column cards,
the study order and destinations, both Research & sources links, and other StudyLink consumers.
The existing light palette, Geist type and immediate feedback remain appropriate for choosing
a study; no new motion or data presentation is introduced (ENERGY 1 / RHYTHM 1 / MOTION 1).

This supersedes the mobile equal-height part of D-63 only. No API, schema, model or generated
analytics changes are included. The owner authorized implementation and production delivery.


## D-135 — Aligned upcoming rest-edge rows on phones (2026-10-21)

The owner selected and refined mobile A: one line with the full date including year
left-aligned, away @ home centered, and a consistently sized rest-advantage badge
right-aligned. All rows share the available width and the same three column tracks.
Remove the repeated PROJ marker from this upcoming-games strip; do not add a separate
year or ET line. Existing season context, date-jump interaction, accessible labels,
upcoming eligibility, ordering and refresh behavior remain. The marker removal does
not change projected-fatigue data or labeling on the main matchup board.

This is a presentation change, with no API, schema, coefficient or published-figure
changes. Existing desktop row density is preserved where possible.

## D-136 — 전체 리뷰의 상태 일관성과 시더 안전 계약 (2026-10-22)

같은 경로 탐색도 Games의 명시적 season/date 선택을 복원한다. 자체 history 갱신과
외부 탐색을 구분하고, 취소된 탐색이 이후 URL 쓰기를 막지 않도록 한다. 달력 요청은
slate와 동일한 deadline lifecycle을 사용한다. 팀 일정의 갱신 실패는 이미 읽은 결과를
지우지 않으며, Officiating 필터는 공용 optimistic URL 상태로 즉시 반영한다.

실제 hoopR 점수 키 충돌을 확인해 수동 시더의 계약을 [ADR 0016](adr/0016-season-seeds-refuse-ambiguous-fixtures.md)으로
고정한다. 모호한 식별·불완전 수집을 거절하고, 과거 시더는 기존 경기나 결과를 수정하지
않는다. 이번 승인은 코드·별도 로컬 DB 검증·릴리스이며 운영 시더 실행은 포함하지 않는다.

원본 해시를 본문 해시로 간주한 immutable 캐시, maintenance 즉시 차단을 약화하는
브라우저 TTL, Vercel 함수 경계를 넘는 효과가 확인되지 않은 raw-row 캐시 공유는 채택하지
않는다. 재현과 측정은 [전체 리뷰](reports/2026-10-22-comprehensive-review.md)에 남긴다.

## D-137 — 모듈별 최초 관측 공개와 일일 데이터 발행 (2026-10-23)

Owner는 모든 페이지의 조기 공개와 다섯 가지 해석·갱신 문제 수정을 승인했다.
D-133의 공통 all-teams-ten-finals 조건과 Season Report/Home Court의 100경기 원시 비율 숨김을 대체한다.
분모가 있으면 관측값·분자/분모·실제 기준일을 공개하고, 0건·한쪽 비교군 없음·미수집·모델 없음은 구분한다.
Wilson 구간과 정확한 eFG 제곱합을 사용하되, 관측 차이를 인과 효과나 안정된 발견으로 선언하지 않는다.

현재 ESPN 선수 ID는 과거 NBA ID와 이름으로 합치지 않는다. (Superseded by D-152.) 수정된 eFG 분산으로 career 추정의
잔여 분산이 0으로 제한된 사실은 해당 방법의 결과이며 선수들의 실제 효과가 같다는 증거가 아니다.
기존 피로 계수·DB 스키마·과거 원시 슈팅 집계와 연구 모집단은 유지한다.

매일 데이터 PR을 자동 merge하는 대신, 검증된 JSON만 `data-publications` 브랜치에 별도로 발행한다.
read-only 수집과 write-only 발행 job을 나누고, source 검증·내용 해시·모듈별 이전 hash CAS·원자적
manifest commit으로 부분 실패와 동시 갱신을 다룬다. 실패한 모듈은 이전 공개본 또는 bundled fallback을
실제 날짜와 함께 표시한다. 앱 코드·검증기 변경에는 기존 preview/CI와 frozen 독립 검토를 적용한다.
데이터 발행은 앱 버전 릴리스와 별개다. 자세한 페이지별 조건과 운영은
[공개 정책](EARLY_SEASON_PUBLICATION.md)에 기록한다.

## D-138 — Shooting 비교표의 시도·효율 열 분리 (2026-10-23)

Owner는 B 시안의 비교군별 구분을 선택하고 헤더는 한 줄만 사용하도록 승인했다.
Player, No rest attempts, No rest eFG%, 2+ days rest attempts, 2+ days rest eFG%,
Gap (pp)의 여섯 열을 사용한다. 시도 수는 독립 정렬하며 0을 표시하고, 분모가 없는
효율과 차이는 dash로 유지한다. 확장 시즌·career 행도 같은 열을 공유한다.
폰에서는 선수명을 고정하고 표 내부를 가로 스크롤한다. 헤더를 줄이거나 접지 않는다.

메인 표의 2+ days rest는 기존 2–29 full days off 비교군을 표시하는 짧은 이름이다.
정확한 범위·장기 결장·시즌 첫 경기 제외는 Methods에 둔다. gap 기반 장기 결장 필터는
부상 여부를 판별하지 않으며 짧은 부상 복귀는 남을 수 있다. 산식·모집단·공급자별
identity와 career 추정 범위는 변경하지 않는다.

## D-139 — 시즌 진행 중 표시와 Availability 효과 부호 (2026-10-24)

Owner는 그래픽 검토(2026-10-24)에서 두 가지를 승인했다. D-137의 조기 공개는 유지한다.
Home Court 연도별 차트에서 진행 중인 시즌은 속 빈 점으로 그리고 rested-home 경기 수를 붙인다.
축 범위와 연결선은 완료 시즌만으로 정하므로 3경기 0%가 41개 시즌을 위쪽 띠로 누르지 않는다.
축 밖 값은 가장자리에 고정하고 실제 비율을 라벨에 쓴다. Officiating 시즌 비교의 현재 시즌 막대는
점선 윤곽과 검토 경기 수로 표시한다.

Availability 효과 막대는 방향 부호를 붙인다. 저장된 값은 크기이며, 방향은 기존 본문과 같다:
홈 경기는 +, 나머지 조건은 −. 득점 차를 높이는 홈 경기 막대만 `--term-pos` 색을 쓴다.
배치와 막대 길이(크기 비교)는 바꾸지 않고, 회귀 계수와 산출 스크립트도 바꾸지 않는다.

## D-140 — baseline 대비 better/worse 공통 색 (2026-10-24)

Owner는 graphics review d5에서 baseline보다 나음/못함을 한 쌍의 색으로 통일하도록 선택했고,
그 쌍으로 Shooting에서 승인된 green/red를 택했다. `--term-better` / `--term-worse`(채움, 3:1)와
`--term-better-text` / `--term-worse-text`(작은 글자, 4.5:1), 셀용 6단계 ramp와
`--term-diff-neutral`을 globals.css에 두고 design-contrast.test.ts로 고정한다.

Model Results의 홈 baseline 편차 막대와 문장 수치, Season Report의 리그 대비 home/rest gap
색 척도, Shooting 차이 셀과 범례가 이 토큰을 쓴다. Rose/teal은 피로/휴식 팀을 가리키는 극으로만
남는다. Season Report 색은 계속 차이의 크기와 방향만 나타내며 평가나 통계적 유의성을 뜻하지 않는다.
수치·모집단·계수는 바뀌지 않는다.

## D-141 — Shooting 차이 열과 고정 6단계 색 (2026-10-24)

Owner는 Shooting revamp에서 layout A를 선택했다. D-138의 한 줄 헤더를 대체해, 차이를 선수
바로 옆 "With rest" 열(2+ days rest eFG% − no rest eFG%, eFG points)에 두고 No rest와
2+ days rest를 각각 eFG%·Shots 두 열의 그룹 헤더 아래에 둔다. ± 범위 표기는 넣지 않는다.
기본 정렬은 차이 내림차순이며 표본이 작은 선수도 값 순서대로 섞인다. 차이가 없는 행은 항상
뒤로 가고, 같은 값은 시도 수·이름 순으로 정한다.

색은 시즌과 무관한 고정 구간이다. |차이| 1, 2.5, 4, 6, 8, 12 eFG points에서 한 단계씩
진해지는 쪽당 6단계이며, 1 미만은 회색이다. 두 비교군 중 하나라도 50 shots 미만이면 크기와
무관하게 회색이고 해당 Shots 수는 주황(`--term-caution-text`)으로 표시한다. 모든 셀에 같은
사선 줄무늬를 깔고 숫자는 흰 plate 위에 쓴다(`--term-better-ink` / `--term-worse-ink`).
구간은 `GAP_BANDS`, 하한은 `MIN_COLOUR_SHOTS`(src/lib/player-rest.ts) 한 곳에 두고
Methods 문장도 이 상수로 렌더링한다. 1 SE 미만을 흐리게 하던 † 표시는 없애고, 1 SE 필터는
Advanced filters에 남긴다.

Zero-rest workload 표는 별도 disclosure에서 빠지고, 같은 질문은 Shots 열 정렬로 대신한다.
현재 시즌 coverage는 "Through Oct 22 · N of M games" 한 줄과 Data status 링크로 줄인다
(graphics review d3). 산식·모집단·career 추정은 바뀌지 않는다.

## D-142 — 차트 inspection을 차트 위 선택 + 고정 readout으로 (2026-10-25)

Owner는 graphics review d6(차트마다 inspection 방식이 다름)에서 bench 후보 A를 선택했다
(https://claude.ai/artifact/4Ev1VBoTySC6zZ6sxdPCzb, db `picks/owner`). 차트 위에서 hover·tap으로
고르고, 값은 차트 옆 고정 패널에 쓰며, 차트에 focus가 있으면 ← → Home End로 움직인다.
Floating tooltip은 쓰지 않는다. 시즌 메뉴는 시즌이 많은 차트(Home Court, Availability)에만
둔다. Shot map은 slider 대신 방향키로 코트 위 가장 가까운 위치로 이동한다.

Owner는 차트마다 동작이 같을 필요는 없다고 했다. 그래서 Schedule의 ‹ › 버튼, gap-size 차트의
세 그룹 버튼과 Browse, shot map의 모델 비교 패널은 남기고, 기본 선택도 차트별로 둔다.
Recharts `accessibilityLayer`(role="application" + tooltip 이동)는 끄고 frame이 키보드를 맡는다.
Recharts의 active index는 클릭보다 한 프레임 늦어서, pointer 선택은 grid 좌표로 계산한다.

차트별로 commit을 나눴고, v1.2.5 시점 화면과 동작은 로컬 archive
`../fullcourt-local-archive/d6-chart-baseline-2026-10-25/`에 남겼다. 차트 하나를 되돌릴 때는 그
commit을 revert한다. 수치·모집단·계수는 바뀌지 않는다.

## D-143 — 표의 비율과 횟수 표기 통일 (2026-10-25)

Owner는 graphics review d7(표마다 횟수와 비율 배치가 다름)에서 bench의 추천안을 그대로 골랐다
(https://claude.ai/artifact/2gXKv6kdfbRbqB1TNwyGpH). 비율을 먼저 쓰고, 횟수는 "W / G"처럼
슬래시 양쪽에 공백을 두고 천 단위 구분 기호를 쓴다. 숫자로 정렬하는 표(Shooting)는 비율과
횟수를 별도 열로 두고, 나머지(Season Report 팀 기록, Home Court 시즌 데이터)는 한 칸에 비율을
위, 횟수를 아래 muted로 쌓는다.

경기가 없는 비율은 칸 안에 문장 대신 "—"를 쓰고, 표 아래 한 줄로 뜻을 적는다. 이 줄은 dash가
있을 때만 나온다. Header 대소문자는 표를 따른다: `DataTable`은 대문자, 직접 만든 두 표는
sentence case를 유지한다. Home Court 표는 6열에서 4열로(5+ 표시 시 8열에서 5열로) 줄었다.

Season Report와 Home Court는 commit을 나눴으므로 하나만 되돌릴 수 있다. 수치·모집단·계수는
바뀌지 않는다.

## D-144 — Method page 표에도 비율·횟수와 better/worse 색 적용 (2026-10-26)

Owner는 graphics review d8(Behind the Data method page의 표 규칙)에서 bench의 추천안 세 개를
그대로 골랐다 (https://claude.ai/artifact/H9nnDoBxh3qZUs4SoDe6uJ).

1. 횟수: 데이터에 승수가 있는 표만 D-143을 따른다. Rest Advantage의 세 표와 Schedule Edge의
   market check는 비율 아래에 "W / G"(market check는 overs / team-seasons)를 muted로 쓴다.
   Playoff와 Time Zones 표는 승수가 없으므로 label 아래 "N series/games"를 유지한다.
2. 색: 분명한 better/worse 비교에만 D-140 pair를 쓴다. Rest Advantage의 GAP 열(Model Results와
   같은 방식), Playoff calibration verdict, Playoff round split의 model 수치(home-court 기준보다
   나으면 green, 못하면 red). 표본이 얇은 행은 색 대신 muted를 유지하고, ValueGrid tile은 blue로 둔다.
   `deviationText`/`deviationFill`은 server page에서 쓰도록 `src/lib/deviation-color.ts`로 옮겼다.
3. Referee archive는 발행된 그대로 둔다.

함께 고친 것: Time Zones의 strength edge가 null이면 0 대신 "—"를 쓰고, Playoff record edge는
`signedNumber`로 부호를 붙이며, Availability method page의 CHANGE 열은 계수가 줄어든 만큼을 음수로
쓴다(예: −8.8). Product page의 SHIFT 열은 그대로다. 수치·모집단·계수는 바뀌지 않는다.

## D-145 — Games의 빈 날짜와 일정 사유 (2026-10-26)

Owner는 정규시즌 안의 빈 날짜도 선택하고, 개막 전·종료 후는 채우지 않기로 했다.
모바일과 데스크톱의 날짜 범위 및 화살표 경계를 맞춘다. 일반 문구는
`No games scheduled for this day.`, Cup 미정은
`NBA Cup schedule pending. Matchups to be announced.`, 올스타는 `All-Star break.`다.
추가 요청에 따라 선거일·휴일·Cup 결승·최종일 전 휴식일도 확인된 사유를 쓴다.

확정 빈 날짜는 경기 수 0과 두 rest 지표의 대시로 표시한다. 미정 경기 수는 TBD이며,
실제 경기 행과 데이터 오류는 설명용 메타데이터보다 우선한다. 과거 올스타와 Cup 기간을
월이나 공백 길이로 추정하지 않는다. [출처와 범위](research/2026-10-26-games-empty-dates.md)에
시즌별 근거·등록 범위·미수집과 경기 없음의 구분을 남긴다. 모델·API·DB는 바뀌지 않는다.

## D-146 — Cup 계산 보류, 경기 전 전적과 연장 표기 (2026-10-26)

Owner가 Games의 팀 전적과 OT 표시를 승인하고, Cup 직후 pending 안내를 desktop·mobile에서
함께 검증하도록 요청했다. 전적은 경기 전 정규시즌 승패다. 미래 경기는 현재 완료된 결과까지만
읽고, 과거 경기에는 뒤의 결과를 섞지 않는다. Cup 결승은 전적에 포함하지 않는다.
작고 muted인 괄호 전적을 팀명에 붙이며 피로도 산식에는 넣지 않는다.

현재 경기의 저장된 연장 횟수로 FINAL/OT, FINAL/2OT를 표시한다. 다음 경기 피로도의
`isOvertimePenalty`와 구분한다. 실제 최근 43경기 대조와 OT 두 팀의 다음 경기 재계산에서
기존 수집·계산은 정상임을 확인했으므로 계수·pipeline·저장 데이터를 변경하지 않는다.

Cup 누락 경기의 영향은 이동 7일만으로 끝나지 않는다. 누적 부하·직전 경기·원정 연속 기록은
30일 입력을 사용한다. 현재 공식 일정의 마지막 물리 경기(12월 11일 결승)를 기준으로
12월 12일~1월 10일이 보수적 최대 post-Cup 범위다. 고정 대기 기간이 아니며, 팀별 필요한
일정과 장소가 확인되고 공개할 저장값이 완전한 현재 입력의 계산값과 일치하면 바로 해제한다.
알려진 비진출 팀은 마지막 미배정 정규 경기인 12월 10일의 영향을 1월 9일까지만 검사한다.
Cup 기간 중에는 첫 가능한 직전 Cup 경기 다음 날인 12월 5일부터 같은 원칙을 적용한다.
수집된 결승 날짜가 이동하면 의존 범위도 그 날짜에서 계산한다.

해당 팀의 피로도만 null로 보류하며, 한쪽이라도 보류하면 rest advantage도 보류한다.
경기·시간·점수·전적은 유지하고 `Rest and travel estimates pending schedule updates.`을
한 번 표시한다. 파생된 색·우위·문장·집계에 옛 값이나 0을 남기지 않는다. API 오류와는 구분한다.
경기 수 82만으로 완전성을 확정하지 않고 실제 Cup 대진·결승·물리 경기장과 입력을 확인한다.
원래 미배정 경기의 30일 범위가 지난 뒤에도 현재 알려진 물리 경기와 공개 tuple을 대조해,
옮겨진 Cup 경기의 영향이나 갱신 지연을 놓치지 않는다. 미래 경기의 미해결 연기는 원래 Cup
날짜와 무관하게 보류하며, 취소와는 구분한다. 안내 문구는 리그의 미발표와 내부 갱신 지연을
혼동하지 않도록 원인을 단정하지 않는 `pending schedule updates`를 쓴다.
결승은 정규시즌 집계에서 제외돼도 실제 피로도에는 포함한다. Hinkle 좌표는 공식
[Visit Indy 경기장 정보](https://www.visitindy.com/directory/hinkle-fieldhouse-at-butler-university/)의
39.84349, -86.167705를 사용하고 ESPN venue 2032와 대조했다. 이 좌표는 해당 결승 날짜의
Indianapolis에만 적용해 다른 시대·경기장으로 퍼지지 않게 한다. schema 변경·운영 DB 쓰기는 없다.

## D-147 — Agent handoff는 비공개 `.memory/`로 이동 (2026-10-28)

Owner가 모든 저장소의 에이전트 메모리를 git에서 제외된 `.memory/`로 통일하기로 결정했다.
`docs/PROJECT_HANDOFF.md`와 `docs/archive/CLAUDE_ENV_INVENTORY.md`는 저장소에서 빠지고,
현재 상태와 다음 단계는 `.memory/handoff.md`가 맡는다. D-48의 증거 순서와 갱신 목록에서
handoff를 뺀다. 이 ledger, ADR, ROADMAP.md는 그대로 공개 기록으로 남는다.

## D-148 — Shot Value의 현재 시즌 진입과 Eastern 갱신 시각 (2026-10-30)

Owner는 Explore에서 Expected Shot Value를 열면 현재 시즌을 먼저 선택하고, 자료가 없으면
기존 시즌 자료 대기 안내를 보여주도록 요청했다. 과거 시즌을 명시한 URL과 지도 모드는 유지한다.
페이지가 이전 공개 시즌으로 자동 이동하지 않는다. 시즌을 생략한 API의 최신 공개본 계약은 유지한다.

차트 위의 원시 갱신 확인 시각과 기술적인 실패 문장은 제거한다. 자료 없음·모델 미게시·실제
조회 오류는 계속 구분하고, 운영 실패 상태는 Data Status에 남긴다. 화면의 공개본 생성·갱신
시각은 America/New_York의 날짜와 시·분, ET로 통일한다. 날짜만 기록된 과거 메타데이터에
시각을 만들어 붙이지 않는다. 기계용 ISO 시각과 경기 날짜의 의미는 바뀌지 않는다.

홈페이지의 Shooting 커버리지도 검증된 공개본에서 읽는다. 역사 연구 스냅샷·Schedule Worth
보정값·피로도 계수는 이 표시 수정으로 다시 추정하지 않는다.

## D-149 — 일일 중복 작업과 Data Status 조회 비용 개선 (2026-10-30)

Owner는 감사에서 확인한 네 항목을 순서대로 개선하도록 승인했다: 일일 점수 조회의 저장
event ID·tip 누락 보완, 같은 실행의 ESPN 응답 재사용, 변경 없는 문맥 UPDATE 생략,
Data Status의 독립 작업 병행과 커버리지 SQL 집계다.

응답 재사용은 같은 일일 실행의 임시 receipt가 날짜·원본 해시·실행 ID와 일치하고, 문맥
대상 final 경기마다 동일 Eastern 날짜·팀 조합의 final 이벤트가 하나씩 있을 때만 허용한다.
점수 단계의 실패·불완전 응답이나 단계 사이에 새로 final이 된 경기는 다시 조회한다.
과거 실행의 영구 캐시를 이번 실행의 성공 자료로 취급하지 않으며, 각 단계에서 가장 최근
응답을 다시 받는 대신 같은 실행에서 검증한 스냅샷을 공유한다.

문맥 UPDATE는 SQL에 실제 대입할 값과 저장값을 NULL-safe 비교한다. provider OT가 없으면
저장값을 보존하는 COALESCE, timestamp의 실제 시각, neutral flag와 city의 기존 의미는 유지한다.
미래 tip 보정의 날짜·event identity·시각·잠금 조건도 바꾸지 않는다.

Data Status는 발행 자료 읽기와 DB 작업 묶음을 병행하되, DB 연결 확인과 후속 조회는 순차
실행하고 각 조회의 실패를 따로 표시한다. Model Results 커버리지는 기존 양쪽 최신 피로도
JOIN과 공개 가능한 final·양쪽 점수 조건을 그대로 집계하며 중립 경기도 포함한다.
전체 경기 행과 content stamp를 사용하는 backtest 캐시는 변경하지 않는다.
스키마·피로도 계수·연구 모집단·운영 데이터의 수동 수정은 이 작업에 포함하지 않는다.


## D-150 — 현재 시즌 Shot Value의 공식 NBA 원시 수집 복구 (2026-10-31)

수집 복구를 계속하며 NBA.com 공식 경기 페이지의 구조화된 PBP를 원시 지도용으로 검증했다.
현재 시즌 71개 final의 경기·팀·점수는 독립 ESPN slate와 일치했고, 선수·팀 슛 집계는 NBA
box와 대조했다. ESPN에서 빠진 실제 슛이 공식 NBA 기록에 존재하므로 수치를 맞추기 위해
이벤트를 지우거나 보충하지 않는다. 상세한 시점·근거·한계는
[검증 기록](research/2026-10-31-nba-official-shot-source.md)에 남긴다.

새 RAW-v2는 `NBA.com play-by-play`를 출처로 선언하고 `hanaV3`·`ngss`를 별도 adapter로
검증한다. 형식별 경기 수 합계는 고유 경기 수와 같아야 한다. 기존 Stats v1과 역사 모델
읽기는 유지한다. 기본 일일 수집만 새 producer를 사용하며 Stats collector는 수동 도구로 남긴다.

일반 FG는 선수·팀 box와 2/3점 시도·성공 수를 대조한다. 명시적인 팀 전용 시도는 전체
source 시도에 한 번 포함하고 좌표 없음에 기록한다. 이를 3점 실패나 림 위치로 추정하지 않는다.
`셀 FGA + 좌표 없음 + 지도 밖 = source 시도`를 유지하고, 팀 시도까지 포함한 전체 제외율
2% 제한을 완화하지 않는다. 같은 action number를 공유하는 비슈팅 행이나 뒤늦게 삽입된
정정을 전체 PBP 정렬·중복 제거로 없애지 않는다.

수집은 처음 확정한 final 집합을 기준으로 하고 종료 전에 불안정 날짜와 calendar를 다시
확인한다. 누락·형식 변경·box 불일치·집합 변경·시간 초과는 부분 공개로 이어지지 않는다.
원자적 파일 교체, 마지막 정상 자료 보존, manifest CAS와 Shooting 필수 health gate는 유지한다.
새 전체 시즌 요청량에 맞춰 수집 예산은 840초, 부모 process 제한은 900초, collect job은
60분 상한을 사용한다. 권한·주기·계산 계수는 변경하지 않는다.

좌표는 원본 legacy 값을 유지한다. NGSS의 full-court 좌표는 고정 코트 치수와 반올림
허용치로 검증하는 보조 정보이며 모델 입력으로 대체하지 않는다. PBP의 shotDistance나
알려지지 않은 zone을 기존 특징·zone baseline으로 채우지 않는다. 두 모델 값과 zone은
모두 null이다. 원시 수집 성공을 expected/model-difference 준비 완료로 표시하지 않는다.

기본 원시 지도와 명시적인 model view URL을 구분한다. 모델 값이 없는 value/diff 보기는
미게시 안내를 유지하고, 실제 시도 지도나 모델을 주장하는 복사 문장을 대신 보여주지 않는다.
기존 모델을 사용하는 추론·export는 별도 검증 단계다.

## D-151 — 슛 지도의 위치 표시명과 원본 zone 분리 (2026-11-02)

원본 `zoneBasic`이 있으면 그대로 표시하고, 없으면 셀 중심의 고정 코트 위치로
Near rim / Paint / Mid-range / Left corner / Right corner / Above the arc를 표시한다.
같은 위치는 시즌·시도 수·2/3점 구성과 무관하게 같은 표시명을 사용한다.
[NBA 코트 규정](https://official.nba.com/rule-no-1-court-dimensions-equipment/)의 선 위치를
참조하되, 이 표시명을 NBA 제공 zone이나 개별 슛의 2/3점 판정으로 취급하지 않는다.
Near rim은 림과의 근접 범위이며 공식 Restricted Area 분류를 뜻하지 않는다.

누락된 이름을 보완한 지도에는 셀 중심으로 분류한다는 안내를 표시한다. 원본 publication의
zone 필드나 모델 입력·기준값·준비 상태는 바꾸지 않는다. D-150의 원시 자료와 모델 구역
검증 경계를 유지한다.

## D-152 — 현재 시즌 선수를 과거 career에 이름으로 연결 (2026-11-06)

Owner는 Shooting에서 현재 시즌 선수를 열어도 이전 시즌을 포함한 career 전체가 보여야 한다고
결정했다. D-137의 "현재 ESPN 선수 ID를 과거 NBA ID와 이름으로 합치지 않는다"를 대체한다.
두 공급자는 공통 선수 키가 없으므로 정규화한 이름(발음 구별 기호·구두점 제거)이 양쪽에서
각각 한 명뿐이고, 과거 선수가 최근 8시즌 안에 출전한 경우에만 같은 선수로 연결한다.
8시즌은 2019-20 이후 복귀한 Hezonja를 포함하고 오래전 은퇴한 동명이인을 배제한다.
연결되지 않은 신인과 모호한 이름은 기존처럼 한 시즌 기록으로 남는다.

연결된 선수의 Career 합계와 career 목록에는 현재 시즌 관측이 포함된다. 축소 career 추정과
"Historical career gap" 안내는 과거 export 시즌만 사용하므로 표준오차와 수치가 같은 모집단을
읽는다. 과거 집계·`shrunk`·산식·현재 시즌 수집과 publication 검증은 바꾸지 않는다.

## D-153 — CI를 Vercel과 같은 Node 24로 맞춤 (2026-11-08)

Vercel 프로젝트의 Node 버전은 24.x이고 production 함수는 Node 24에서 실행되지만, GitHub
Actions는 Node 22로 테스트했고 `@types/node`는 `^20`이었다. Owner는 테스트 런타임을 production과
맞추기로 결정했다. 모든 workflow의 `node-version`을 24로, `@types/node`를 `^24`로 올리고
Dependabot의 `@types/node` 상한을 런타임과 같은 24로 옮긴다. Vercel 설정은 바꾸지 않는다.

## D-154 — 늦게 끝난 성공 run은 maintenance monitor를 실패시키지 않음 (2026-11-11)

2026-11-09 slot의 daily update는 GitHub scheduler 지연으로 6시간 17분 늦게 시작했고 성공했지만,
6시간 deadline을 넘겨 Maintenance health run 42847764174가 실패했다. 최근 30회 scheduled run의
시작 지연은 1시간 50분~6시간 17분이었다. 늦은 성공 run은 다시 돌릴 것이 없으므로 Owner는 이를
경고로만 남기기로 했다. `late` 상태와 6시간 deadline은 요약과 artifact에 그대로 남고, workflow는
`::warning::`을 내고 통과한다. missing·failed·unfinished run과 잘못된 API 증거는 계속 실패한다.

## D-155 — 현재 시즌 예측을 매일 채점 (2026-11-11)

2026-11-11 데이터 감사에서 2026-27 예측 중 끝난 경기의 67건이 모두 `actual_winner_id`가
비어 있었다. 이전 시즌은 수동 `scripts/backfill_predictions.ts`가 채점했고, 매일 도는 경로에는
채점 단계가 없었다. Owner는 매일 채점하기로 결정했다. `scripts/run-daily.ts`가 시작할 때
`gradeFinishedPredictions()`(`src/lib/prediction-grading.ts`)가 final 경기의 저장된 점수로
승자를 기록한다. 점수가 정정되면 다시 채점하고, 동점·점수 없음·미종료 경기는 열린 채로 둔다.
기존 채점 27,420건은 모두 저장된 점수와 일치했으므로 첫 실행은 비어 있던 행만 채운다.

## D-156 — Season Report 팀 기록 표의 휴대폰 배치 (2026-11-14)

2026-11-14 화면 점검에서 팀 기록 표가 375px에서 머리글 `win % · W / G`가 옆 칸으로 6px 넘어가고,
320px에서는 머리글이 겹치며 `+100.0`이 잘리고 표가 옆으로 13px 스크롤되는 것을 확인했다. Owner는
시안 세 개 중 표를 유지하고 머리글을 줄이는 A안을 골랐다.

640px 미만에서만 바뀐다. 머리글은 "Rested at home", "Tired road", "Gap pp"로 줄이고, D-143이
머리글에 두던 `win % · W / G`는 표 위 한 줄 "Win % over wins / games"로 옮긴다. 격차 칸은 숫자와
색만 보이고, D-119가 정한 문구("Larger home/rest gap than league" 등)는 스크린 리더용으로 남는다.
"Small sample"은 `n<10`으로 표시하고 표 아래 한 줄로 뜻을 적으며, 이 줄은 해당 행이 있을 때만
나온다. 640px 이상의 표, 수치, 색 계산, Home Court 표는 바뀌지 않는다.

같은 점검에서 나온 "Vs home rate" 칸의 넘침(768px에서 9px)은 단위 `pp`만 12px로 줄여 고쳤다.

## D-157 — 전체 표 점검에서 고친 여덟 가지 (2026-11-15)

2026-11-14 전체 표 점검(35개 경로, 320–1280px 여섯 너비)에서 나온 결함을 고쳤다. Owner는
방법을 agent 판단에 맡겼다.

- Officiating 기록 표: Official 열이 가장 긴 이름과 CC 배지를 함께 담도록 표 최소 너비를
  1228px로, AS CHIEF 열을 단위 줄("games since 2024-25")이 들어가는 148px로 넓혔다.
  1024px 이하에서 배지가 숫자를 덮던 문제와 단위가 잘리던 문제가 없어지고, 옆으로 넘기는
  거리는 늘어난다.
- Shooting: "eFG% Difference with Rest" 제목은 한 줄에 194px이 필요한데 열은 "With rest"
  시절의 130px(휴대폰 96px)였다. 701px 이상은 열을 210px로 넓혀 한 줄로 둔다. 700px 이하는
  제목만 줄을 바꾼다. 한 줄로 두면 320px에서 고정된 선수 열 옆에 제목 전체가 들어갈 자리가
  없다. 줄을 바꿔도 머리글 높이(78px)는 그대로다. 선수 열 최소 너비는 가장 긴 성이 들어가는
  136px이다.
- Games: 팀 줄에서 도시는 팀 열이 248px 이상일 때만 보인다. 그 아래에서는 도시가 팀 이름을
  줄이게 만들었다. 203px 미만(화면 352px 미만)에서는 줄 안 간격을 4px로 줄인다. 전적과
  HOME은 그대로 두므로 가장 긴 이름은 이 너비에서 여전히 줄어든다.
- 휴대폰 표 여백: 360px 미만에서 `.fc-table` 칸의 좌우 여백을 4px로 줄인다. 네 열짜리 표가
  몇 픽셀 때문에 옆으로 넘어가던 것이 없어진다. Model Results 탐색 표(`fc-table-compact`)는
  640px 미만에서 8px이다.
- By Team: 휴대폰에서 연장 표시는 "OT"만 쓴다. 점수가 이미 종료를 말한다.
- Rest Advantage 설명 표: 합계 줄 이름이 두 열을 차지해 다섯 줄이던 것이 두 줄이 된다.

Home Court, Schedule Edge, Availability, Shooting의 휴대폰 옆 넘김과 태블릿 Games 판의 옆
넘김은 D-78·D-79대로 둔다.

## D-158 — 펼친 팀 기록은 하나의 표로 이어짐 (2026-11-18)

Owner는 Season Report의 처음 여섯 팀과 나머지 팀 사이에 있던 펼치기 줄과 반복 머리글을
없애기로 했다. 기본은 여섯 팀이며, 펼치면 같은 순서의 모든 팀을 머리글 하나 아래에 표시한다.
펼치기·접기 버튼은 표시된 표 아래에 둔다. 하단에서 접으면 표로 읽기 위치와 키보드 포커스를
돌려주고, 시즌을 바꾸면 다시 여섯 팀부터 보여준다. 수치·정렬·색상·표본 설명은 유지한다.

같은 데이터를 미리보기 표와 나머지 표로 나누는 패턴을 전체 소스에서 점검했으며 현재 적용
대상은 이 표다. 별도 전체 표를 여는 설명, 선수별 상세 행, 경기 목록의 추가 로딩은 유지한다.

## D-159 — Schedule Edge 일별 타임라인과 Shooting 표본 선택 (2026-11-26)

- 시즌 하나의 첫 측정 경기일부터 마지막 측정 경기일까지 날짜 간격을 그대로 표시한다.
  기본 선택은 해당 시즌의 마지막 측정 경기일이다. 점수 표기는 기존 소수 첫째 자리
  버림 규칙을 유지한다. Season Report의 같은 공개 정규시즌
  종료 경기와 양 팀 피로 점수를 사용한다. 기존 주간 집계는 유지한다. 2019-20은
  중단 전 일별 수치만 열람할 수 있으며, 팀 순위 제외 규칙은 유지한다 ([ADR 0004](adr/0004-season-exclusions-belong-to-modules-not-ingest.md)).
- 경기 없는 날짜는 점이나 숫자 없이 점선으로 연결한다. All-Star Break는 검증된
  범위 전날과 다음 날에 모두 측정값이 있고 그 사이에 측정 날짜가 없을 때만 표시한다.
  검증 범위는 1985-86부터 2026-27까지 41시즌이다. 1998-99는 올스타전 취소로 제외한다.
  2026-27은 일정에서 확인했으며, 휴식기 이후 경기까지 측정되면 표시한다.
  출처나 양쪽 경계를 확인하지 못한 날짜에는 일반 점선을 사용한다.
- 1985-86부터 2022-23까지 Dallas 가이드 357쪽의 올스타전 날짜를 기준으로,
  FullCourt 보존 피로 export에서 해당 날짜 직전과 직후 정규시즌 경기일 사이를 찾았다.
  Minnesota 가이드와 겹치는 31시즌의 날짜를 대조했다. Dallas 표가 2월 16일로 적은
  2008년은 NBA 박스스코어와 Minnesota 가이드에 맞춰 2월 17일로 확인했다. 2020-21
  휴식기는 NBA 시즌 안내의 3월 5–9일을 사용한다. 42시즌의 공개 Games 날짜 인덱스에서
  실제 경기일 경계를 확인했다.
  [Dallas 가이드](https://cdn.nba.com/teams/uploads/sites/1610612742/2025/09/2024-25-Dallas-Mavericks-Media-Guide-2_compressed.pdf) ·
  [Minnesota 가이드](https://cdn.nba.com/teams/uploads/sites/1610612750/2022/03/2021-22_Timberwolves_Media_Guide.pdf) ·
  [NBA 올스타 기록](https://www.nba.com/news/history-nba-all-star-game) ·
  [1986년 NBA 기록](https://www.nba.com/news/history-this-date-in-nba-feb) ·
  [2008년 NBA 박스스코어](https://www.nba.com/game/est-vs-wst-0030700001/box-score) ·
  [2020-21 NBA 시즌 안내](https://www.nba.com/news/nba-2020-21-season-faq)
- 최근 시즌은 공식 일정에서 확인한 범위를 사용한다. 2023-24 2월 16–21일,
  2024-25 2월 14–18일, 2025-26 2월 13–18일, 2026-27 2월 19–24일이다.
  2024-25의 기존 일정은 19일까지였으며, NBA가 샬럿–레이커스전을 19일에 다시 배정했다.
  [2023-24 Warriors 가이드](https://cdn.nba.com/teams/uploads/sites/1610612744/2023/12/2324-gsw-media-guide.pdf) ·
  [2024-25 76ers 일정](https://cdn.nba.com/teams/uploads/sites/1610612755/2024/08/2024-25NBARegularSeasonScheduleRelease_PDF.pdf) ·
  [NBA 재배정 공지](https://pr.nba.com/nba-game-schedule-adjustments-1-15-25/) ·
  [2025-26 Hornets 가이드](https://cdn.nba.com/teams/uploads/sites/1610612766/2026/04/2025-26_CHA_MediaGuide_NEW.pdf) ·
  [2026-27 NBA 주요 일정](https://www.nba.com/news/key-dates) ·
  [1999년 취소 NBA 기록](https://www.nba.com/news/history-all-star-recap-1998)
- Shooting의 시즌 및 Career 기본 표본은 휴식 없음과 2일 이상 휴식에서 각각
  50시도 이상이다. All players는 그 조건을 해제한다. 총 시도 기본값은 제한 없음이며,
  사용자가 지정한 총 시도, 팀, 포지션, 오차 필터는 그대로 적용한다.
  표본 모드가 없는 기존 선수 링크는 해당 기록을 열 수 있도록 필요할 때 전체 표본을 사용한다.

## D-160 — Cup 구간 경기 추가와 Schedule Edge 보류 (2026-12-02)

- 시즌 중 확정되는 NBA Cup 구간 경기는 `scripts/ingest_cup_fixtures.ts`로만 추가한다.
  검토한 manifest(`scripts/cup-fixtures/<season>.json`)의 ET 날짜, UTC 팁오프, 홈·원정,
  홈 팀 경기장, NBA·ESPN ID를 실행 시점의 ESPN과 대조한다. 그다음 한 트랜잭션에서
  삽입만 한다. 이미 저장된 동일 경기는 건너뛴다. 값이 다른 경기, 다른 ID의 같은 경기,
  같은 ET 날짜의 팀 중복, 83번째 경기, 1,231번째 경기가 있거나 manifest가 적은
  결과 총계와 다르면 전체를 거부한다. 기존 경기·종료 결과·피로 행은 바꾸지 않는다.
  기본은 읽기 전용 dry run이며, `--apply`는 운영자 승인 후 실행한다.
- 확정 경기가 단계별로 들어오므로 manifest가 81경기 팀을 명시하면 81/82 중간 상태를
  허용한다. 시즌 시작용 `seed_upcoming_season_espn.ts`의 동일 경기 수 조건은 유지한다.
  준결승과 8강 탈락 팀 경기는 팀·날짜·홈·팁오프가 확정된 뒤 정규시즌 경기로 추가한다.
  자정 ET 임시 팁오프나 TBD 팀은 거부한다. 결승은 두 팀이 확정된 뒤 Hinkle
  Fieldhouse(Indianapolis)의 중립 `cup_final`로 저장한다. 결승은 피로 계산의 이전 경기
  부담에만 들어가고, 1,230경기·순위·평가 표본·Games 목록에서는 제외된다.
- 각 단계 뒤에 `project_fatigue.ts <season> --from 2026-12-04 --to 2027-01-10`으로
  해당 구간의 예정 경기 예상 피로를 다시 계산한다. 종료 경기는 `status = 'scheduled'`
  조건 때문에 바뀌지 않는다.
- Schedule Edge는 D-146 Cup 보류가 Games에서 감추는 경기의 피로 비교를 측정되지 않은
  경기로 센다. 같은 저장 값을 Games는 감추고 Schedule Edge는 순위에 쓰는 불일치를 막는다.
  날짜로 계산하는 연전·3-in-4 지표와 provisional 표시는 그대로다.
  [감사 보고서](research/2026-12-02-nba-cup-fatigue-audit.md)

## D-162 — 선수 출전 부담은 경기 설명 안에, 2주 달력은 Games · By Team에 (2026-12-03)

- 소유자가 단독 팀 페이지(Houston 프로토타입)를 Explore에 새 항목으로 두지 않기로 했다.
  한 팀만 보는 화면은 FullCourt의 핵심인 두 팀 비교를 잃고, 출전시간이 무엇으로
  이어지는지 아직 근거가 없다.
- 선수 출전 부담은 경기 설명 안의 두 팀 패널로 옮긴다. 각 팀에서 최근 다섯 팀 경기의
  출전시간 합이 큰 네 명을 보여 주고, 같은 날짜로 맞춘 최근 열 경기 막대, 두 다섯 경기
  구간의 출전당 출전시간(분모 = 기록된 출전, DNP·명단 제외·기록 누락 제외, 기록된 0:00
  포함, 구간에 출전이 없으면 대시), 반올림 전 차이, 마지막 출전 뒤 다음 경기까지의 휴식일을 둔다.
  출전시간은 코트 노출이며 신체 피로를 측정하지 않는다.
- 2주 달력과 선택적 상대 비교는 기존 Games · By Team(`/games/team`)에 둔다.
- 매치업 노트북은 휴식과 관련된 이야기일 때만 가끔 쓰고 핵심 화면에는 넣지 않는다.
- 단독 팀 출전 부담 페이지는, 최근 출전 부담이 다음 경기의 휴식이나 출전 제한과 관련이 있는지를
  사전 등록한 검증이 보여 줄 때만 다시 검토한다. 일일 선수 박스 수집 파이프라인은 경기 설명
  패널을 먼저 시험한 뒤에 따로 결정한다. 제품 화면과 운영 데이터 변경은 별도 승인이 필요하다.

## D-163 — 출전 부담 사전 등록 검증 결과: 표본 부족으로 지지되지 않음 (2026-12-03)

- `ml/workload_preregistration.md`의 시즌 기준(`Rest` 표기 50건 이상)을 통과한 시즌은
  2015-16과 2016-17뿐이고 휴식 결과는 최대 127건이다. 등록된 최소치 200건에 못 미쳐 결론은
  "표본 부족 = 지지되지 않음"이다. 모형은 적합하지 않았다.
- 단독 선수 출전 부담 페이지는 계속 보류한다. 경기 설명 패널과 Games · By Team 달력(D-162)은 이
  결과와 무관하게 진행한다.
- 박스 스코어 comment는 휴식을 거의 기록하지 않는다. 다시 시도하려면 날짜가 있는 휴식 지정 출처와
  새 사전 등록이 필요하다. [결과](research/2026-12-03-workload-results.md)

## D-164 — "Who's been playing" 패널 철회, 2주 달력은 한 팀만 (2026-12-03)

- 소유자가 경기 설명 안의 "Who's been playing" 패널(D-162, v1.6.0)을 철회했다. D-163 검증이
  표본 부족으로 끝나 출전시간 변화가 무엇을 뜻하는지 근거가 없고, 매일 ESPN 박스를 모으는
  수집 작업과 API 경로를 유지할 만한 가치가 없다고 판단했다.
- 패널 컴포넌트, `/api/game-workload`, `src/lib/game-workload.ts`, 수집·발행 스크립트와 테스트를
  삭제하고 일일 발행 목록에서 `workload`를 뺀다. 이미 저장된 manifest에 남은 `workload` 항목은
  읽을 때 허용하고 다음 발행에서 빠진다. `data-publications` 브랜치의 기존 blob은 그대로 둔다.
- Games · By Team 2주 달력은 유지하되 두 번째 팀 비교를 없앤다. 칸에는 상대 로고와 약어,
  원정은 `@`, 중립 경기장은 `*`를 쓰고 경기 없는 날은 "No game"으로 적는다. 범례 문장은
  없애고, 중립 경기장 이름은 날짜를 눌렀을 때 읽기 영역에서만 보여 준다.
- 연구 기록(`ml/workload_preregistration.md`, D-163 결과)은 남긴다.

## D-165 — Shooting 포지션은 로스터 기준, 커리어 추정치는 풀 평균임을 밝힌다 (2026-12-07)

- 2017-18 이전 박스스코어의 선발 포지션은 신뢰할 수 없다(선발 다섯 명당 가드 약 2.9명, 센터 약
  0.5명). 이 값의 최빈값을 쓰던 `export_player_rest.py`가 샤킬 오닐과 더크 노비츠키를 가드로
  내보냈다. 이제 포지션은 시즌 로스터의 첫 글자(G/F/C, 가장 많이 등재된 값, 동률이면 최근)로
  정하고, 로스터가 없을 때만 2017-18 이후 선발 포지션을 쓴다. 둘 다 없으면 ""다.
- 현재 `public/data/player-rest.json`의 `empiricalBayes.tau`는 0이다. 선수 간 커리어 차이가
  표본 잡음 이상으로 퍼져 있지 않다는 뜻이라 모든 축소 추정치가 풀 평균(+0.41)과 같다. 계산은
  그대로 두고, tau가 0일 때 /shooting은 이 선수의 휴식 효과를 평균과 구별할 수 없다고 쓴다.
- 포지션 수정은 다음 `export_player_rest.py` 재생성 때 반영된다.

## D-166 — Season strip 리디자인 승인과 빌드 계획 (2026-12-07, 승인)

- 소유자가 4단계 UI/UX 개편의 최종 프로토타입(B · Season strip, `.scratch/redesign/b2-strip`,
  17개 화면)을 승인했다("looks good. keep going"). 결정 기록은
  [ADR 0017](adr/0017-the-season-strip-redesign-replaces-earlier-ui-rules.md)이며, 이전의 UI
  규칙·ADR 0010·디자인 문서와 UI 관련 결정을 이름별로 대체한다. 제품 원칙(호출은 홈 휴식
  팀만, 홈 기준선 대비, 연관이지 원인 아님, 결측은 "—")과 모델·데이터 결정은 그대로다.
- 강조 표시는 지금 보드와 같은 규칙이다. `isCalledSide()`이면서 차이가 3 이상일 때만
  청록색이고, 작은 홈 차이는 잉크색, 휴식한 원정팀은 빈 삼각형이며 결코 호출하지 않는다.
- 소유자가 승인한 13개 변경(예: 첫 화면은 Tonight, 플레이오프 시리즈 픽 삭제, 단일 경기 승패
  표시 삭제, Find)과 95% 구간을 선택형 상세로 옮기는 결정, Behind the data 글 유지는
  [빌드 계획](redesign/PR_PLAN.md)에 적었다.
- 제거·리디렉션 목록([removal list](redesign/REMOVALS.md))은 행마다 소유자 확인을 받는다.
  남은 소유자 결정은 O1–O10(테마, 글꼴, 플레이오프 모델 비공개 유지 여부, 슈팅 20샷 최소치, /privacy 통합 등)이다.
- 2026-12-07 소유자 답변: 주소 변경 전부 확인(O1), 슈팅 20샷 미만은 "—"(O2), 선수 판정은 저장된 표준오차의 2배 기준(O3), 테마는 기기 설정 + 토글(O4), 플레이오프 시리즈 모델은 중단하되 저장 이력은 유지(O5, ADR 0012), Split Ink 유지(O6), 프로토타입은 복사 데이터 없이 저장소에 보관(O7), 통합 브랜치에서 2.0.0 한 번에 출시(O8), Geist·Geist Mono 유지(O9), /privacy는 About으로 통합하고 리디렉션(O10).
- 시작 승인 전에 소유자가 그래픽 다듬기, 글을 줄인 Studies, 흰 배경 검토를 요청했다.
- 같은 날 소유자가 콘셉트 중 흰 배경(B)과 한눈에 읽히는 Studies(큰 숫자 하나와 그림 하나)를 골랐고, 슈팅 지도의 코트 도형만 더 다듬으라고 했다. 그래픽 규칙은 ADR 0017의 Graphics 절에 적었다. 이 다듬기가 끝나면 빌드를 진행한다.
- 2026-12-07 소유자가 다듬기 결과를 보고 빌드 시작을 승인했다("Keep going! Everything looks great"). ESLint·Tailwind 제외(#293)를 main에 병합한 뒤 `redesign/v2`를 만들었다. ADR 0017은 이 통합 브랜치에서 수용, ADR 0010은 대체됨으로 바꿨고, main에는 2.0.0 출시 병합 때 반영된다. 그때까지 main의 규칙은 지금 서비스와 같다.

## D-167 — 선수 검색과 선수 페이지의 키는 이름이 아니라 고정 선수 ID다 (2026-12-07)

- Find의 선수 색인(`public/data/player-search.json`)은 `export_player_rest.py`의 `build_search_index`가 `player-rest.json`에서 만든다. 행은 이름, 마지막 팀, 첫·마지막 시즌, 고정 ID(`playerIds`, 예: `nba:203502`)다.
- 이름과 시즌 범위로는 선수를 구별할 수 없다. 토니 미첼 두 명이 모두 2013-14 한 시즌만 뛰었다(DET, MIL). 프로토타입의 "이름 (시즌 to 시즌)" 키는 이 둘에서 겹치므로, 리디자인의 선수 페이지 주소와 검색은 ID를 키로 쓴다.
- 색인은 데이터베이스 없이 `--search-index-only`로 다시 만들 수 있고, 테스트가 커밋된 두 파일이 서로 맞는지 확인한다.

## D-168 — 2.0 셸의 임시 주소와 옛 화면의 다크 별칭 (2026-12-08, PR 4)

- 다섯 탭은 새 화면이 생길 때까지 지금 있는 페이지를 가리킨다: Tonight `/games`, Teams `/games/team`, League `/schedule`, Does rest matter? `/analysis`, Studies `/explore`. 각 화면 PR(5~13)이 자기 탭의 주소를 바꾼다. Find의 선수 결과도 선수 페이지(PR 9)가 생길 때까지 `/shooting?year=career&q=<이름>`으로 간다. 색인의 키는 계속 선수 ID다(D-167).
- 다크 테마에서 옛 `--term-*`와 shadcn 토큰은 새 토큰(`--bg`, `--ink`, `--rule` 등)의 별칭이 된다. 밝은 테마에서는 옛 값을 그대로 둔다. 별칭은 임시이고, 화면이 다시 만들어질 때마다 그 화면의 옛 토큰 사용이 사라진다. 다크 별칭의 글자 대비는 `theme-tokens.test.ts`가 AA로 확인한다.
- 옛 화면이 새 e2e 검사(셸, 정답 먼저, 접근성, 레이아웃, 사실 규칙)를 통과하지 못하면 고치지 않고 `e2e/fixtures/routes.ts`에 경로별 이유와 함께 알려진 실패로 둔다. 알려진 실패는 반대로 확인되므로, 화면이 고쳐지면 그 줄을 지워야 테스트가 통과한다. 한 화면만 보는 옛 검사는 그 화면의 PR까지 `e2e/legacy/`에 남는다.
- 헤더는 고정하지 않는다(`--term-chrome-h: 0px`).

## D-169 — Tonight과 Game의 주소, 예측 표시, 과거 밤의 표시 (2026-12-08, PR 5)

- `/`가 Tonight이다. `/games`와 `/upcoming`은 `/`로 리디렉션하고 쿼리(`date`, `game`)를 그대로 넘긴다. Tonight 탭의 임시 주소(D-168)도 `/`로 바뀌었다.
- Tonight의 주소는 날짜 하나다. 오늘 밤은 `/`, 다른 밤은 `/?date=YYYY-MM-DD`이고, 시즌은 날짜에서 정한다. 날짜만으로 시즌이 정해지지 않을 때(2020 버블의 10월)만 `season`을 함께 쓴다. `season`과 `date`를 함께 가진 옛 링크도 그대로 열리고 짧은 형태로 바뀐다. `?game=<id>`는 그 경기를 화면 가운데로 가져오고 표시한다.
- 단일 경기 페이지는 `/game?id=<id>&date=<날짜>`다(`&team=<코드>`이면 그 팀 시즌으로 돌아가는 링크가 생긴다). 경로 대신 쿼리를 쓰는 이유는 `routes.ts`의 경로 목록이 고정 경로만 다루기 때문이다. `id`가 없으면 그 밤(없으면 그 전의 가장 가까운 밤)에서 Tonight 순서의 첫 경기를 연다.
- 날짜 색인(`/api/games/dates`)에 날짜별 `projected`가 생겼다. 그 시즌의 첫 미경기일 이후 날짜이면 참이다(`isProjectedFatigue`). 날짜 선택기와 Tonight의 제목은 이것과 경기의 `projectedFatigue`로 "예측" 표시를 한다. 측정 경기가 0인 밤은 0이 아니라 "—"다.
- 과거 밤에는 경기별 승패 표시가 없다. 최종 점수는 중립 문장("Final: Brooklyn 100, Boston 110")으로만 보이고, 밤 전체의 합계("More-rested home teams won X of Y. One night proves nothing.")만 둔다. Game 페이지의 최근 5경기는 팀 폼이라 W/L을 둔다. 금지 대상은 휴식한 쪽이 이겼는지를 경기마다 표시하는 것이다.
- 컵 일정이 확정되지 않은 경기(`cupSchedulePending`)는 예전 휴식 수치가 남아 있어도 호출하지 않고 숫자도 보이지 않는다.
- 옛 홈의 연구 결과 요약은 History(PR 8), League(PR 7), Data status에서 다시 보인다. 그 사이에는 사이트에 없다. "어젯밤" 절도 이 PR에서 만들지 않았다.

## D-170 — Team의 주소와 시즌 스트립, 단일 경기 승패 없음 (2026-12-09, PR 6)

- `/teams`가 Team이다. `/games/team`은 `/teams`로 리디렉션하고 `team`과 `season`을 그대로 넘긴다. Teams 탭, Find의 팀 결과, 10일 스트립의 팀 코드, Game의 "Back to <팀>'s season", League의 팀 링크, 404 페이지가 모두 `/teams`를 가리킨다.
- `team` 없이 열면 팀을 고르라는 화면(선택 상자와 30팀)을 보여 준다. 프로토타입은 기본 팀(DEN)을 열었지만, 탭이 임의의 한 팀으로 가는 것보다 고르게 하는 편이 정직하다고 판단했다. 모르는 팀 코드는 "We don't know that team."과 같은 선택 화면이다.
- 시즌 스트립의 표시는 Tonight과 같은 규칙이다(`restReading`, `restEdgeSize`). 그 팀이 홈에서 3 이상 더 쉬었을 때만 청록, 그런 홈 팀을 상대하는 원정일 때만 주황이고, 나머지(작은 차이, 휴식한 원정팀, 중립 경기장)는 잉크색이다. 컵 일정이 정해지지 않은 경기는 남은 휴식 수치가 있어도 CUP만 보인다(D-169). 첫 미경기일 이후 경기는 "Projected from the schedule"로 읽힌다.
- 단일 경기에는 이긴 경기, 진 경기 표시가 없다(ADR 0017, 소유자 확인 2026-12-09). 프로토타입의 스트립은 경기마다 W/L을 붙이고 읽기 문장에 "Won 110-100"을 썼지만, 그 자리는 비우고 끝난 경기는 중립 점수 문장("Final: Boston 100, Denver 110")으로만 읽는다. 같은 날 소유자가 Game의 최근 5경기 W/L은 팀 폼으로 유지한다고 확인했다(D-169).
- 휴식별 성적 표는 홈과 원정을 나눠 각각 아무 홈 팀, 아무 원정팀이 이기는 비율(경기 수 포함)과 나란히 읽는다. 경기가 없는 칸은 0이 아니라 "—"다. 중립 경기장 경기와 휴식 수치가 없는 경기는 세지 않고 그 수를 적는다.
- D-164의 2주 달력은 시즌 스트립이 맡는다. 상대 코드에 원정은 `@`, 중립 경기장은 `*`, 읽기 문장에 경기장 도시, 휴식일·백투백·6일 4경기, 오늘 선(경기가 없으면 "Today, no game")이 들어간다. 날짜마다 칸을 그리지는 않는다.
- 프로토타입의 "10일 확대"는 문서 간 뷰 전환이다. 클라이언트 이동에서는 일어나지 않고 Team의 데이터도 나중에 오므로, 10일 스트립의 팀 링크가 표시를 남기면 시즌 스트립이 도착할 때 한 번 커지는 대체 애니메이션(감속 동작 설정 시 없음)을 쓴다.
- `matchup-parts.tsx`는 지웠다. 이 PR 전에도 Explore의 경기 모달과 Season이 쓰고 있었으므로, 검사가 붙은 로직은 그대로 `src/lib/rest-edge.ts`(`restEdgeRates`, `REST_EDGE_LABEL`)와 `src/lib/matchup-flags.ts`로, 쓰이는 컴포넌트는 `explore-game-parts.tsx`(PR 9에서 사라짐)와 `team-logo.tsx`(PR 7에서 사라짐)로 옮겼다. 쓰이지 않던 `RestEdgeBadge`는 지웠다.
- "Big gaps coming up"의 표시는 이제 `restEdgeSize`가 정한다. 다가오는 경기 응답에 `neutralCity`를 더했다(읽기 전용).


## D-171 — League의 주소, 시즌 하나, 시즌별 공개 보류, 빠진 것 (2026-12-09, PR 7)

- `/league`가 League다. `/schedule`은 `/league`로, `/season`은 `/league#so-far`로 임시 리디렉션(307)하며 `season`을 포함한 쿼리를 그대로 넘긴다. Next는 목적지의 해시를 따로 붙이므로 `/season?season=2024-25`는 `/league?season=2024-25#so-far`에 도착하고, 데이터가 그려진 뒤 그 절로 스크롤한다. League 탭, Find, Team의 "See all 30 schedules", 사이트맵, Data status, Home court 표의 시즌 링크, 시즌 데이터 안내의 링크가 모두 `/league`를 가리킨다. Team의 "How a schedule is measured"는 방법 설명 글(`/behind-the-data/schedule-edge`)을 그대로 가리킨다.
- 한 화면은 한 시즌이다. 주소에 시즌이 없으면 Season Report처럼 공개 확인(`/api/season-report-publication`)을 기다렸다가 공개된 가장 최근 시즌을 보여 주고, 현재 시즌이 공개 전이면 "Showing X. Y results are awaiting publication."이라고 적는다. 주소가 공개 전 시즌을 지정하면 그 시즌의 일정 순위는 보이고(일정만으로 계산되므로), 경기 결과로 읽는 것(지금까지의 시즌, 팀별 이동·시간대·가치·성적, 붐비는 날)은 보류하고 직전 공개 시즌으로 가는 링크를 준다. 공개 확인이 실패하면 "Check again"을 보여 주고 공개되지 않았다고 말하지 않는다.
- 순위는 Team과 같은 경쟁 순위(동점은 같은 순위, 다음은 건너뜀)다. 2019-20은 팀마다 경기 수가 달라 순위를 매기지 않지만(`/api/schedule-disparity`가 거절), 지금까지의 시즌과 비정상 시즌 안내는 보인다. 2020-21과 2011-12는 순위와 함께 비정상 시즌 안내를 단다.
- 팀별 시즌 스트립은 팀마다 `/api/games/team`을 30번 부르지 않고, `/api/schedule-disparity` 응답의 팀 행에 짧은 문자열(`strip`, `stripNext`, `src/lib/league-strip.ts`)을 더해 받는다(읽기 전용, SQL 변경 없음). 표시는 Team과 같은 `sideMark` 규칙이고, 컵 일정 미정 경기는 CUP, 중립 경기장은 잉크색이다.
- 붐비는 날은 `SeasonReportDay`에 그날 백투백 두 번째 밤을 치른 팀 수(`backToBacks`)를 더해 그린다.
- 팀별 성적(더 쉰 홈 팀, 더 지친 원정팀)은 20경기 미만이면 비율 대신 경기 수와 "Too few to read"를 보이고, 비율은 아무 홈 팀·아무 원정팀이 이기는 비율과 나란히 읽는다. 셀 수 없는 값은 0이 아니라 "—"다. 가치 삼각형은 표시 규칙(청록·주황은 홈에서 3 이상 더 쉰 팀과 그 원정팀만)에 따라 잉크색이다.
- 빠진 것: Schedule의 승수 시장 점검(`win-total-market-check.tsx`)과 Season Report의 "가장 큰 차이 5경기"(`loudestCalls`)는 `/schedule`, `/season`과 함께 사라졌다. 승수 점검은 REMOVALS.md대로 PR 13의 방법 허브에서 다시 만든다. audit-season-schedule의 "옛 응답 형태에서 비교 불가" 점검은 옮기지 않았다(League는 그 형태를 받지 않는다). `/api/season-readiness`와 그 훅·라이브러리·알림은 쓰는 화면이 없어 지웠다. `seasonExpectedTiming`은 남은 시즌 데이터 안내가 쓰므로 `src/lib/season-readiness.ts`에 남긴다.
- 덧붙여, Game과 Team의 제목 아래 줄(`fc-metarow`)이 `<p>` 안에 "How this works" 대화상자(h2 포함)를 품어 하이드레이션 오류를 냈으므로 `<div>`로 바꿨다.

## D-172 — Does rest matter?의 주소, 두 출처, 쉬운 판정, 빠진 것 (2026-12-09, PR 8)

- `/history`가 Does rest matter?(History 탭)다. `/analysis`는 `/history`로, `/home-court`는 `/history#home-court`로 임시 리디렉션(307)하며 쿼리를 그대로 넘긴다. History 탭, Find, 사이트맵, Data status, Explore의 두 카드, rest-advantage 글의 링크가 모두 `/history`를 가리킨다. `#home-court`는 데이터가 그려진 뒤 그 절로 스크롤한다(League의 `useHashTarget`을 `src/hooks/useHashTarget.ts`로 옮겨 함께 쓴다).
- 출처는 두 가지이고 각각 자기 경기 수와 범위를 적는다. 홈에서 더 쉰 팀(간격 크기별), 홈 기준선, 시즌별 홈 승률은 Tonight·Game·Team·League와 같은 `/api/analysis`(실시간 백테스트)에서 읽어, 기록 줄을 따라온 독자가 같은 숫자를 본다. 더 쉰 원정팀의 간격별·시대별 행과 홈 우위 점검 표는 공개된 측정(`ml/rest_split_facts.json`, `ml/home_rest_confound_facts.json`, 1985-86~2025-26)에만 있으므로 그것을 읽는다.
- 쉬운 판정은 95% Wilson 구간(`winRateInterval`)으로 정한다. 500경기 미만은 "Too few games to say", 구간이 0을 걸치면 "About the same as any home/visiting team", 아니면 "Clearly more/fewer …, about N more wins per 100"이다. 기준선 대비 수치는 출력된 두 비율의 차다(`liftOverBaseline`, D-93). 구간과 표준오차는 "How sure is each row?"와 "Show the likely ranges" 안에만 있다.
- 시즌별 홈 승률은 0부터 시작하는 막대로 모든 시즌을 그리고, 진행 중인 시즌은 속이 빈 막대와 고리로 표시하며 최고·최저에서 뺀다. 홈 수치가 없는 시즌은 0이 아니라 비어 있다.
- 빌더의 선택, 소유자 확인 필요: (1) 판정 최소 경기 수 500은 프로토타입 값이다. `THIN_SAMPLE_GAMES`(200)는 바꾸지 않았다. 200이면 248경기인 크게 더 쉰 원정팀 행이 "Clearly more"로 읽힌다. (2) 답 문장(h1)과 원정·시대 행은 서버 HTML에 있고, 실시간 수치는 클라이언트가 받는다. 페이지가 렌더할 때마다 전체 경기 읽기를 하지 않기 위해서다. (3) 옛 화면의 홈 5시즌 시대 차트, 시즌별 큰 간격 선택 표시, 시즌 조회 선택 상자는 프로토타입에 없어 옮기지 않았다. 시즌별 표("Every season, with the rested home team")가 시즌마다 홈 승률과 더 쉰 홈 팀의 승률을 경기 수와 함께 보인다.
- 빠진 것: `/analysis`의 경기 탐색기(변경 3, 과거 밤은 Tonight에서 본다)와 그 모달, `/api/games/search`(REMOVALS.md). 검색 서버 함수(`searchHistoricalGameEvidence`)와 `/api/home-court`, `home-court-study` 라이브러리는 테스트가 있는 읽기 전용 코드라 남겼다. `explore-game-parts.tsx`는 이제 테스트만 쓰며 PR 9에서 지운다.

## D-173 — More studies와 Shooting by rest: 주소, 선수 id, 판정 규칙, 타일 수치 (2026-12-09, PR 9)

- `/studies`가 More studies(Studies 탭)다. `/explore`는 `/studies`로 임시 리디렉션(307)하며 쿼리를 그대로 넘긴다. Studies 탭, Find, Find 시작 목록, 사이트맵이 `/studies`를 가리킨다. 다섯 타일은 질문, 큰 수치, 작은 그림, 개수 줄을 갖고 지금의 연구 주소(`/shooting`, `/playoffs`, `/availability`, `/shot-quality`, `/officiating`)로 간다. 서버 컴포넌트이고 `revalidate = 60`이다.
- 타일 수치는 모두 공개된 출처에서 온다(`src/lib/studies.ts`, 단위 테스트 있음). Shooting은 마지막 역사 시즌에 두 휴식 그룹 모두 50개 이상 슛을 쏜 선수를 ±0.5점으로 higher/lower/about the same으로 센다. Playoffs는 `PLAYOFF_GRIND_MATRIX`의 두 칸(상대가 긴 시리즈를 치른 경우와 일찍 끝낸 경우)과, 네 칸을 시리즈 수로 가중한 전체 기준선이다. Absences는 `AVAILABILITY_EFFECTS`, Officiating은 검토 경기 50개 이상인 가장 최근 시즌의 놓친 판정 비율이다. 확률, 배당, 픽은 없다.
- `/shooting`은 경력 목록이고 `/shooting?player=<id>`가 선수 한 명의 페이지다. 키는 안정적인 선수 id다(D-167). 2013-14의 두 Tony Mitchell(nba:203183, nba:203502)은 다른 페이지를 연다. 옛 `?player=<이름>` 링크는 이름이 하나뿐이면 그 선수를 열고, 같은 이름이 여럿이면 팀과 시즌으로 고르게 한다. Find의 선수 결과(`playerHref`)도 id 페이지로 간다. 필터(q, team, pos, vol, sort, n)는 URL에 있고 기본값은 URL에서 빠진다.
- 판정 규칙: 한 그룹 슛이 20개 미만이면 그 수치와 차이를 "—"로 보인다(O2). 경력 판정 "better/worse with rest"는 차이가 저장된 표준오차의 2배를 넘을 때만이고, 저장된 표준오차가 없으면 "too few shots to judge"다(O3). 차이는 반올림 전 분자로 계산한다. 50개 미만은 small sample로 흐리게 보이며, best/worst 정렬에서는 판정 가능한 선수 뒤에 온다.
- tau가 0이면(지금 데이터) 경력 추정치가 모든 적격 선수에게 같은 풀 평균이라는 것을 페이지가 그대로 말한다(D-165). 제목 "No player stands out from luck."과 히스토그램(선수별 z값 대 정규분포)은 tau = 0일 때만 쓴다.
- 진행 중인 시즌은 경력에 넣지 않고 선수 표에 "so far"로 보인다. 아직 두 그룹을 다 채운 선수가 없으면 목록이 그렇다고 말한다. 갱신 실패는 "Showing the last verified figures"로 알린다.
- 옛 테스트의 행방: shooting, shooting-current-season, shooting-early-season 스펙은 새 `e2e/shooting.spec.ts`(26개)로 옮겼다(악센트 없는 검색, 팀 필터, 양방향 정렬, `?player=` 링크, URL 공유, 현재 시즌, 로드 실패 재시도, 20개 미만 "—"). 옮기지 않은 것: 시즌 선택 상자와 그 16px 검사, 펼치는 행, 여섯 열 표와 열별 정렬, "1 PLAYER IN 2025-26" 단수 문구, 모바일 첫 화면에 첫 선수 행이 보여야 한다는 검사(새 디자인은 히스토그램이 먼저이고, answer-first.spec이 첫 화면 답을 맡는다). `game-status-row.test.ts`는 새 `WhenText`(Final, OT, Postponed, Live) 테스트로 바꿨다. 옛 탐색기 부품의 Cup 대기(TBD) 테스트와 uiux-defects의 "mobile player identity" 검사는 그 부품·표와 함께 지웠다.
- 지운 것: `explore-game-parts.tsx`, `player-rest-content.tsx`, `player-rest-lazy.tsx`, `player-rest.module.css`, `study-season-guide.tsx`, 옛 `/explore` 페이지. `study-link.tsx`는 About과 How it's measured가 아직 써서 PR 13까지 남긴다.
- 부호 숫자는 공용 `signedNumber`로 찍는다(`signed`는 소수 자릿수만 정하는 얇은 감싸개). 반올림해 0이 되는 음수는 그 규칙대로 "−0.0"이다.
- `.fc-textlink`에 호버 표시(밑줄 2px)를 더했다. History의 방법론 링크가 포인터에 반응하지 않던 것(legacy navigation-screens 검사)을 고친다.
- 빌더의 선택, 소유자 확인 필요: (1) Shooting 타일은 프로토타입의 better/worse 대신 higher/lower로 쓴다. 한 시즌의 차이는 판정이 아니라서다. (2) Shot value 타일은 표본 지도를 쓰지 않고 "The shot map" 안내만 둔다(가짜 수치 금지). (3) Officiating 타일은 검토 경기 50개 이상이면 진행 중인 시즌(지금 2026-27, 105경기)도 쓴다. (4) Playoffs 타일의 기준선은 네 칸의 시리즈 가중 평균이다. (5) 선수 페이지 주소는 새 경로가 아니라 `/shooting?player=<id>`다(옛 링크 호환).

## D-174 — Shot value: 두 모델, 차이, 두 시즌 나란히 (2026-12-09, PR 10)

- `/shot-value`가 Shot value 화면이다. `/shot-quality`는 `/shot-value`로 임시 리디렉션(307)하며 쿼리를 그대로 넘긴다. 옛 쿼리도 읽는다: `season`은 시즌 A, `mode=diff`는 Difference, `model=gbm-v1`은 Location model. 새 URL은 `model`(zone이 기본이라 빠짐), `a`, `b`다. Studies 타일, Studies 탭 매칭, Find, 사이트맵, Data status 링크, How it's measured의 surface 링크가 새 주소를 가리킨다. 데이터는 그대로 `/api/shot-quality`다(새 API 없음).
- 화면은 프로토타입 `pages/shot-value.js`를 실제 격자에 옮긴 것이다: 답 한 줄, Model(Zone average / Location model / Difference), Season, Compare with, 한 변 1피트 칸의 하프코트(크기는 시도 수, 색은 값), 범례, 구역 칩과 읽기 줄, 같은 수치의 구역 표(시도 수와 함께, 모델이 없으면 "—"), "What the two models are". 두 시즌은 한 색 척도를 쓰고, 폰에서는 A/B로 하나씩 본다. 계산은 `src/lib/shot-value.ts`(단위 테스트 있음).
- 구역은 출처의 `zoneBasic`(Restricted Area, In The Paint (Non-RA), Mid-Range, Left/Right Corner 3, Above the Break 3, Backcourt)을 다섯 구역으로 묶고, 출처 구역이 없는 현재 시즌 스냅샷은 칸 중심 좌표로 정한다(프로토타입의 `zoneOf`). 구역 수치는 시도 수 가중 평균이다. 지도는 골대에서 34피트까지만 그리고, 표와 합계에는 모든 시도가 들어간다.
- 시즌 상태: 격자가 없으면 none(1996-97 이전) 또는 unpublished(최신 공개 시즌 이후), 모델 값이 없으면 attempts(회색 칸, 값은 "—"), 위치 모델이 일부 칸에 없으면 partial(테두리 칸, Difference는 "Model comparison incomplete"), 나머지는 full. 기본 시즌은 공개된 최신 시즌이다(D-133).
- 옛 테스트의 행방: `shot-quality.spec.ts`, `shot-quality-early-season.spec.ts`와 다른 스펙의 Shot value 검사(release-smoke의 raw Shot Value, recruiter-polish 두 개와 October rollover의 슛 부분, result-season-policy, uiux-defects의 키보드 검사, redesign-release의 모바일 모델 전환)는 새 `e2e/shot-value.spec.ts`(8개)로 옮겼다: Studies 타일에서 현재 시즌, 모델과 시즌의 URL과 뒤로 가기, 수치마다 시도 수, 두 시즌 비교와 폰 A/B, partial, unpublished와 알 수 없는 시즌, 옛 링크, 로드 실패 재시도. 옮기지 않은 것: 칸 하나를 화살표 키와 포인터로 살피는 읽기(새 디자인은 구역 칩과 읽기 줄로 바꿨다), 복사 버튼, 모드 이름(SHOT ATTEMPTS, EXPECTED eFG%). `shot-quality-update-status.test.ts`와 holds 테스트의 Shot value 부분은 `shot-value-screen.test.ts`로 옮겼다.
- 지운 것: `shot-quality-content.tsx`, `shot-quality-lazy.tsx`, `src/lib/shot-court-area.ts`(와 테스트), 옛 `/shot-quality` 페이지. `court-mark.tsx`는 사이트 로고라 남긴다(REMOVALS의 "court drawing reused if it fits"는 해당 없음).
- 빌더의 선택, 소유자 확인 필요: (1) Difference의 답 한 줄은 프로토타입처럼 칸 하나의 최대 차이가 아니라 구역 평균 차이 중 가장 큰 것을 쓴다. 실제 2025-26에서 칸 하나는 31.7점까지 벌어져 소음이 크다(구역 평균은 골밑 9.3점). (2) Difference 색 척도의 끝은 시도 수가 충분한 칸의 차이 90번째 백분위(3~15점으로 제한)로, 옛 화면과 같다. (3) Location model의 답 한 줄은 20개 이상 시도한 골밑 칸의 범위만 쓴다. (4) 지도 범위는 34피트, 칸 하나를 살피는 읽기는 구역 칩으로 대신했다. (5) 실제 데이터에서 위치 모델이 골밑을 구역 평균보다 9.3점 낮게 본다. 공개된 수치 그대로이며 손대지 않았다.

## D-175 — Playoffs와 Absences: 시리즈 픽 제거, 시리즈 모델 중단 (2026-12-09, PR 11)

- `/playoffs`는 프로토타입 `pages/playoffs.js`를 옮긴 연구 화면이다: 2라운드부터, 홈코트 팀의 시리즈 승률을 양쪽 직전 시리즈의 길이로 나눠 본다. 모든 비율은 시리즈 가중 기준선(Studies 타일과 같은 `playoffFacts()`)과 시리즈 수와 함께 나온다. 네 조합, Game 1 전 휴식일, 비슷한 전력끼리의 확인. 수치는 `ml/playoff_rest_facts.json`(정적), 계산은 `src/lib/playoff-study.ts`(단위 테스트). 브래킷, 모델 픽, 확률, 맞음/틀림 표시, 시즌 선택, 복사 버튼이 사라졌다(ADR 0017 변경 2). 옛 `?season=` 링크는 같은 연구 화면에 닿는다.
- `/availability`는 주소를 그대로 두고 제목을 Absences로 바꿨다(REMOVALS). 프로토타입 `pages/absences.js`를 옮겼다: 최고 선수 결장을 최종 점수 차로, 홈코트와 일정 효과와 0에서 시작하는 한 축에, 얼마나 자주, 시즌별 한 점(측정 안 된 시즌은 빈칸), 결장을 넣었을 때 일정 효과의 변화. 계산은 `src/lib/absences.ts`(단위 테스트). 시즌 목록은 연구 첫 시즌부터 `NBA_SEASONS`의 마지막까지라 빈 시즌이 그대로 보인다.
- 시리즈 모델 중단(O5): 저장소에 이 모델을 돌리는 예약 작업은 없었다. `daily-update.yml`의 "predictions" 단계는 정규시즌 경기 예측(D-155)이라 O5 범위 밖이고 손대지 않았다. `.github/workflows/*`, `vercel.json`, `package.json`, `scripts/run-daily.ts`, 게시 스크립트 어디에도 `fetch_playoffs`, `build_series_dataset`, `compute_series_features`, `train_series_model`, `predict_series`가 없다. 그래서 중단은 손으로 돌리지 않는 것이며, `DATA_PIPELINE.md`, `ml/README.md`, `GENERATED_ARTIFACTS.md`에 중단으로 적었다. 테이블과 게시된 revision은 ADR 0012대로 그대로다. 작업이나 SQL 변경은 없다. 소유자 확인 사항: 저장소 밖(Supabase pg_cron, 외부 스케줄러)에 이 모델이 걸려 있지 않은지 읽기 전용으로 확인.
- 옛 테스트의 행방: `playoffs.spec.ts`(새로 씀)와 `playoff-labels.spec.ts`는 새 `e2e/playoffs.spec.ts`로: 결과가 먼저, 네 칸의 시리즈 수, 기준선, 픽·확률·맞음/틀림·시즌 선택이 없음, 옛 링크. `availability.spec.ts`와 `availability-effect-signs.test.ts`는 `e2e/absences.spec.ts`와 `absences.test.ts`로: 머리 수치와 단서, 효과별 부호(홈코트만 +), 시즌마다 한 점과 시즌별 수치와 팀-경기 수, 방법 링크, 탭이 아닌 Studies 경로. 다른 스펙에서 지운 것: result-season-policy와 recruiter-polish의 Playoff Rest 시즌·복사 검사 셋, redesign-release의 Availability 계수 비교 공개, season-navigation의 `/playoffs` 시즌 선택. 옮기지 않은 것: 시즌 선택과 선택된 해의 읽기(정적 점과 "Every season's figure" 표로 대신), 계수 비교 표.
- 지운 것: `playoffs-content.tsx`, `playoffs-lazy.tsx`, `playoff-rest-sections.tsx`, `playoff-grind-gap.tsx`, `availability-content.tsx`, `availability-trend.tsx`, `copy-finding-button.tsx`(REMOVALS, 이제 쓰는 곳 없음). 공용 부품을 넓혔다: `OfBars`에 단위(`series`)와 막대가 아닌 기준선, `StripKey`에 점 표시와 작은 표본 문구.
- 빌더의 선택, 소유자 확인 필요: (1) 픽 없는 브래킷(시리즈 결과 목록)도 옮기지 않았다. 프로토타입과 ADR 0017 표에 없다. (2) `/api/playoffs`, `playoff-bracket.ts`, `playoff-seasons.ts`, `playoff-model-*`는 남겼다. 읽는 화면은 없지만 API는 저장된 예측을 여전히 돌려준다(공개 여부는 소유자 결정). 방법 글 `/behind-the-data/playoff-predictions`는 PR 13에서 바뀐다. (3) Absences의 효과 막대 값은 부호를 붙여 쓴다(−3.03 pts, +2.70 pts). 프로토타입은 크기만 썼지만 옛 화면의 부호 규칙과 테스트를 지킨다. (4) 시즌별 수치는 닫힌 "Every season's figure" 표에 팀-경기 수와 함께 둔다(작은 표본은 회색, 측정 안 됨은 "—"). (5) 1997-98(210 팀-경기)은 작은 표본으로 속이 빈 점이다. (6) 문구 "it picks no one"을 "it names no winners"로 바꿨다(금지어 검사를 피하려는 것이 아니라 "pick"이라는 말 자체를 화면에서 뺐다).

## D-176 — 오피시에이팅 2.0 (2026-12-10, PR 12)

- `/officiating`에서 NBA 라스트 투 미닛 보고서를 시즌, 팀, 경기별로 읽는다. 팀 표는 양쪽 팀에 경기와 오류를 각각 집계한다. 어떤 팀이 판정으로 이득을 봤는지는 이 수치로 알 수 없다.
- 경기 화면에는 심판진, NBA 판정 등급과 근거, 제공된 영상을 싣는다. 개별 심판 수치는 이 화면에 싣지 않는다. 2017-18년 심사 기준 변경과 2014-15년 불완전한 표본을 표시한다.
- 공개 자료와 보고서 조회는 기존 배포 해시와 원본 검증을 유지한다. 날짜가 있는 단일 경기 링크에서 시즌을 추론하고, 기존 `type` 쿼리는 목록 필터로 읽는다.
- 구현자 선택, 오너 확인 필요 (builder's choice, owner to confirm). 콜 유형 막대는 최신 종료 시즌을 사용한다. 시즌과 팀 표의 비율은 오류가 10건 이상일 때 표시하며, 기간이 짧거나 검토 경기가 50건 미만인 시즌은 옅은 막대로 나타낸다. 공유는 주소로 하며 목록 페이지 크기는 50건이다.
- 검증은 `officiating.spec.ts`로 옮겼다. 단일 페이지의 선택 상자 자체를 비교하던 이전 테스트를 제거했고, 심판 연구 보관소 검증은 PR 13에서 옮긴다.

## D-177 — 방법, 데이터 상태, About과 개인정보 안내 (2026-12-10, PR 13)

- How it’s measured에서 열 개 주제 글과 휴식 점수 설명을 읽는다. 윈토털 검증은 Schedule edge에서 허브로 옮겼고, 기사에 있던 앵커는 허브로 이어진다. 심판 연구는 허브와 심판 글에서 같은 표를 쓴다. 열 개 검증과 커리어 차이의 관측치 옆에 같은 기준의 우연 기대치를 표시한다.
- 기존 글의 비교, 출처, 한계를 보존했다. Playoffs는 완료된 시리즈의 비교를 설명한다. 승자 선택, 모델 정확도, 확률 검증 표는 공개 글에서 제외했다. Absences와 데이터 설명의 제목을 실제 화면과 맞췄다.
- About에 기술 글 여섯 장과 개인정보 공지를 옮겼다. 개인정보 공지에서 기기에 저장되는 테마 설정을 설명한다. 이전 About 관련 주소와 두 연구 주소는 쿼리를 보존하는 307로 새 페이지나 섹션으로 연결된다.
- 구현자 선택, 오너 확인 필요 (builder's choice, owner to confirm). 심판 보관소는 개인별 순위 대신 프로토타입의 관측치와 우연 기대치 표를 쓴다. 기존 연구의 동일한 최근 200경기 표본, 최초 관측 시즌의 한계, 양쪽 방향의 극단값과 메이크업 콜 검증은 글에서 읽을 수 있다. 오해를 줄이기 위해 이름별 순위와 공식 이름이 붙은 비교 표는 옮기지 않았다. Data status 목록은 기존 공개 시점과 커버리지 조회를 사용하며, 프로토타입의 예시 날짜로 만든 스트립은 옮기지 않았다. Playoffs는 저장된 연구 결과로 표시한다.
- 기존 방법 및 심판 브라우저 검증은 `methods.spec.ts`, 심판 검증별 우연 기준은 렌더링 단위 테스트로 옮겼다.

## D-178 — 이전 주소와 릴리스 스모크 (2026-12-10, PR 14)

- 기존 주소 14개를 Next.js의 임시 리다이렉트로 통일했다. 이전 쿼리의 빈 값과 중복 키를 보존하며, `/season`, `/home-court`, About 및 심판 방법의 링크는 해당 절로 간다.
- Games 보드와 이전 탐색을 대상으로 한 검사는 현재 화면의 검사로 대체했다. 날짜와 게임 이동은 Tonight, 오래된 요청 폐기와 날짜 재시도는 슬레이트 상태 머신, 일정 밀도와 고도는 Game API, 드문 심판 유형 링크는 Officiating, 포인터 피드백은 공통 탐색에서 다시 확인한다. 방법 표는 첫 열과 마지막 열의 안쪽 여백이 가운데 열과 같은지 검사한다. Officiating 팀 필터는 Show를 누르면 적용되므로 이전 즉시 적용 검사는 새 폼 검사로 대체했다. PWA 설치 시작 주소는 Tonight이다. League의 시즌 성적 대기 상태는 보조 기술에 상태 메시지로 제공한다.
- 구현자 선택, 오너 확인 필요 (builder's choice, owner to confirm). 릴리스 스모크는 합성 데이터로 Tonight·Game·Find의 키보드 및 모션 동작을 검사하고, 별도로 전체 공개 화면의 응답과 주요 제목, 이전 주소의 HTTP 동작을 검사한다. 데스크톱과 모션을 줄인 휴대폰에서 수행한다.


## D-179 — FullCourt 2.0.0 릴리스 후보 (2026-12-10, PR 15)

- `redesign/v2`를 대상으로 2.0.0 후보를 준비한다. ADR 0017에 맞춰 프런트엔드와 새 화면 작업 지침을 갱신했다. 메인 병합, 태그, GitHub 릴리스는 오너가 프리뷰를 확인하고 승인한 뒤 진행한다.
- 구현자 선택, 오너 확인 필요 (builder's choice, owner to confirm). README는 2025-11-03 Tonight의 완료 경기와 홈에서 더 쉰 팀의 세 경기 카드를 보여준다. 캡처는 로컬 후보가 실제 공개 데이터로 렌더링한 화면이다.

## D-180 — 2.0.0 릴리스 판정: 구현자 선택 확정 (2026-12-10, PR 15)

- 오너가 최종 검토와 진행 여부를 위임했다(2026-12-10). 아래는 D-172~D-179의 "owner to confirm" 항목에 대한 판정이다. 근거는 ADR 0017, O1~O10, 제품 원칙(픽·확률 없음, 홈 기준선, "—", 비율마다 개수)이다.
- D-172 History: 모두 채택. 판정 최소 500경기는 `THIN_SAMPLE_GAMES`(200)보다 보수적이고, 248경기 원정 행을 "Clearly more"로 말하지 않게 한다. 제목과 정적 행의 서버 렌더, 옛 홈 5시즌 차트·선택 상자 생략도 채택한다(시즌별 표가 같은 수치를 경기 수와 함께 보인다).
- D-173 Studies·Shooting: 모두 채택. higher/lower 표기, 표본 지도 대신 안내, 검토 50경기 이상이면 진행 중 시즌도 쓰는 Officiating 타일, 시리즈 가중 기준선, `/shooting?player=<id>` 주소.
- D-174 Shot value: 모두 채택. 구역 평균 차이를 답에 쓰고(칸 하나 31.7점은 소음), 색 척도 90번째 백분위(3~15점), 20개 이상 골밑 칸, 34피트 지도 범위(표·합계는 전체 시도). 공개 수치 −9.3pp는 그대로 둔다.
- D-175 Playoffs·Absences: 모두 채택. `/api/playoffs`는 화면이 읽지 않지만 v1부터 공개된 저장 예측을 계속 돌려준다. API 제거는 공개 인터페이스 변경이라 2.0에 넣지 않고 후속 결정으로 남긴다(ROADMAP 후보). 저장소 밖 시리즈 모델 확인(읽기 전용, 2026-12-10): Supabase에 pg_cron 확장이 설치돼 있지 않다(`installed_version` 없음). Vercel cron은 `/api/cron/update`뿐이고 시리즈 코드를 부르지 않는다. GitHub 예약 워크플로(daily-update, season-publications, maintenance-health)에도 없다. 이 Mac의 crontab은 비어 있고 LaunchAgent는 백업뿐이다. 확인하지 못한 범위: Supabase Edge Function 일정, 다른 저장소나 클라우드 루틴. 2.0 화면은 시리즈 예측을 읽지 않으므로 릴리스를 막지 않는다.
- D-176 Officiating: 채택. 최신 종료 시즌의 콜 유형, 오류 10건 이상일 때 비율, 50경기 미만 시즌은 옅은 막대, 목록 50건.
- D-177 Methods: 채택. 심판 보관소는 관측치와 우연 기대치 표(이름별 순위 없음), Data status는 실제 공개 시점과 커버리지.
- D-178 스모크 범위와 D-179 README 캡처(2025-11-03 Tonight): 채택.
- 2026-27 ESPN 공개 행의 LeBron James `PHI`(18경기), Giannis Antetokounmpo `MIA`(20경기)는 ESPN 선수 API의 현재 팀과 같다. 출처 그대로 둔다. 프로즈 간격 검사의 `76ers` 예외는 정확히 그 단어만 허용하므로 유지한다.
- Methods 320px: 표준 200% 루트 글꼴 확대는 통과했다. 모든 요소의 계산 글꼴을 두 배로 만드는 별도 캡처(텍스트 전용 확대에 가까운, WCAG 1.4.4보다 엄격한 조건)에서 `sportsoddshistory.com`이 21px 넘쳤다. `Note`에 `overflow-wrap: anywhere`를 더해 고쳤다.
- 릴리스 후보에 `main`의 #298(Next 16.5.1, Sentry 11.23, Playwright 1.65.2)을 병합했다. lockfile은 main의 해석에서 redesign이 지운 `cmdk`만 빠진다. 검증은 이 병합 후보에서 다시 했다.

## D-181 — Tonight 읽기 순서와 팀 표기 (2026-12-10, 오너 데스크톱 피드백)

- 오너 피드백(2026-12-10): 화면이 빽빽하고, 흑백 위주라 어디서부터 읽어야 할지 모른다. 도시명 길이가 달라 행 정렬이 어긋나고, 날짜가 이름에 붙어 있다. 팀은 로고나 전체 이름으로 보여 달라. "Salt Lake City"가 아니라 Utah다.
- 팀 표기(#311): 표시 도시는 `teamPlaceName()`으로 정한다. `teams.city`는 경기장 좌표 기준점이라 화면에 쓰지 않는다(Utah, Golden State, Minnesota, Indiana).
- 경기 응답의 팀 이름과 도시는 그 시즌의 표기를 따른다(`teamSeasonLabels()` → `getTeamBranding()`). 예: 2005-06 Seattle SuperSonics, New Jersey Nets. 링크는 현재 약어를 유지한다. 로고도 그 시즌의 것을 쓰고, ESPN에 없는 옛 로고(Seattle, Vancouver 등)는 숨기되 자리를 남겨 열을 맞춘다.
- Tonight 구성:
  - 순서는 답, 그날 경기, Big gaps coming up, Browse nights다. 날짜 고르기는 도구라 마지막에 둔다.
  - 각 절은 테두리 있는 패널이다. 위계는 면, 테두리, 크기, 굵기로 만든다.
  - 청록은 여전히 홈에서 더 쉰 큰 격차(called side)만 표시한다. 행에서는 이를 채운 청록 배지로 그린다(대비: 라이트 5.18, 다크 7.24).
- 경기 행은 공통 열을 쓴다(CSS subgrid). 열은 시간 또는 날짜, 원정 로고와 전체 이름, at, 홈 로고와 전체 이름, 답이다. 이름 길이와 관계없이 열이 맞는다. 끝난 경기는 시간 열에 "Final", 점수는 각 팀 옆에 둔다. 휴대폰에서는 행이 세로로 쌓인다.
- 로고는 ESPN에서 직접 불러온다(D-74). 다크 테마는 ESPN `500-dark` 세트를 쓴다. 네츠·스퍼스·재즈 로고가 기본 세트에서는 검정이기 때문이다. 로고는 장식(`alt=""`)이고, 이름이 팀을 말한다.
- 카드가 하나뿐이면 44rem 폭을 쓴다. 그래야 한 줄의 3분의 1에 갇히지 않는다.
- 구현자 선택, 오너 확인 필요 (builder's choice, owner to confirm): 다른 화면에 같은 간격을 적용할지는 이 화면 검토 후 정한다.

## D-182 — 모든 화면에 같은 패널과 간격 (2026-12-10, 오너 지시)

- 오너 지시(2026-12-10): D-181의 패널과 간격을 다른 화면에도 똑같이 적용한다. D-181의 마지막 항목("다른 화면에 적용할지는 검토 후")을 이 지시로 닫는다.
- 규칙: `.fc-night` 안의 최상위 절은 모두 `fc-panel`이다. 패널 안에 패널을 두지 않는다. 안쪽 절(About의 chapter 등)은 패널 없이 둔다. 화면 제목과 답은 패널 밖에 둔다.
- 간격: 패널 사이 2rem, 52rem 이상에서 2.75rem. 패널 안쪽 1rem, 52rem 이상에서 1.5rem 1.75rem. 절 제목은 52rem 이상에서 1.375rem이다. 휴대폰에서는 1.25rem을 유지해 200% 글자에서도 긴 단어가 줄을 넘지 않게 한다.
- ADR 0017의 "차트 주위에 상자 없음"은 절 패널에 한해 이 지시가 우선한다. 차트 자체에는 따로 테두리를 두지 않는다. 패널이 유일한 상자다.
- 이미 상자인 카드, 타일, 버튼은 자기 테두리를 유지한다. Game 화면의 답 상자(`div.fc-panel`)는 같은 패널 규칙을 따른다.
- 화면별 오래된 절 간격(`.fc-study section`, `.reference-section`)이 패널 간격을 덮지 않도록 패널 간격 규칙은 `nights.css` 끝에 둔다.
- 검사: `e2e/layout.spec.ts`의 "every section sits in one panel"이 모든 경로에서 패널 누락, 패널 중첩, 테두리 누락을 잡는다.

## D-183 — `/api/playoffs`는 그대로 둔다 (2026-12-11, 오너 결정)

- 오너 결정(2026-12-11): `/api/playoffs`를 지금처럼 읽기 전용으로 남긴다. D-175와 D-180이 후속으로 남긴 질문을 닫는다.
- 근거: 저장소 안에서 이 엔드포인트를 부르는 것은 `src/app/api/__tests__/playoffs.test.ts`뿐이다. `/playoffs` 화면은 공유 쿼리를 직접 쓰고, `scripts/verify_playoff_revision.ts`도 마찬가지다. 저장소 밖 사용 여부는 알 수 없다. v1부터 공개된 인터페이스라 증거 없이 없애지 않는다.
- 데이터: 저장된 시리즈, 예측, 공개 개정본은 ADR 0012대로 보존한다. 시리즈 모델은 계속 돌리지 않는다(D-175).
- 다시 열 조건: 외부 사용 증거가 생기거나 폐기 공지 계획이 나오면 새 결정으로 다룬다.
- D-175 확인 범위 보완(2026-12-10, 읽기 전용): Supabase 프로덕션에 Edge Function이 0개이고 `pg_cron`이 설치돼 있지 않다. 다른 저장소와 외부 스케줄러는 여전히 확인 범위 밖이다.

## D-184 — 2026-27 NBA Cup 일정 마무리와 `--late-finals` (2026-12-10, 오너 지시)

- 오너 지시(2026-12-10): Cup 일정이 모두 확정됐으니 일정과 사이트를 갱신한다.
- 두 번째 묶음 5경기를 매니페스트(`scripts/cup-fixtures/2026-27.json`)에 넣는다. 준결승 2경기(12월 8일, BOS@ATL과 SAS@MEM, 둘 다 종료), 8강 탈락팀 경기 2경기(12월 10일, DET@PHI와 POR@DAL), 결승 1경기(12월 11일, SAS 대 BOS, 인디애나폴리스 Hinkle Fieldhouse, 중립 경기, 8:00 PM ET)다. NBA.com과 ESPN이 날짜, 팀, 팁오프, ID에서 일치했다. 증거는 `.local/cup-ingest-2026-12-10/`에 있다. 넣은 뒤 정규시즌은 1,230경기, 모든 팀이 82경기, 결승 1행이며 결승은 정규시즌 집계에서 빠진다.
- 준결승은 저장되기 전에 이미 끝났다. 12월 2일 런북의 "팁오프 전에 넣는다"를 지키지 못했고, 예약 클라우드 작업은 PR을 열지 않았다. 그래서 인제스트에 `--late-finals`를 더한다. ESPN이 final로 보이는 매니페스트 경기만 scheduled로 넣을 수 있다. 진행 중인 경기는 여전히 거부한다. 넣은 뒤에는 `sync_scores_espn.ts`로 점수를 쓰고 `backfill_fatigue.ts`로 실측 피로도를 계산한다. 다른 경기가 끝날 때와 같은 경로다.
- 끝난 경기에는 투영(`project_fatigue.ts`)을 돌리지 않는다. 결과가 알려진 경기에 예측이 열리기 때문이다. 그래서 두 준결승에는 경기 전 예측이 없다.
- Tonight의 12월 11일 안내문은 결승 대진(San Antonio vs. Boston)을 적는다. Tonight는 여전히 정규시즌 경기만 보여 준다.
- 옮겨진 경기(2026-12-11, 오너 승인): 리그가 IND@ATL(ESPN 401910085)과 TOR@SAS(401910088)를 12월 3일에서 12월 2일 8:00 PM ET로 당겼다. 8강 전날 연전을 피하려는 조정이다. 점수 동기화는 (날짜, 원정, 홈)으로 맞추므로 두 경기는 12월 3일 미경기로 남아 있었다. 경기 행의 날짜와 팁오프만 한 트랜잭션에서 옮겼다(행이 읽은 값과 다르면 거부). 그 뒤 점수 동기화로 종료를 쓰고, ATL·SAS·IND·TOR의 12월 2~8일 종료 경기 8개의 피로도를 다시 계산했다. 채점된 예측 2개는 건드리지 않았다. 재계산에는 `backfill_fatigue.ts --ids`를 더해 쓴다. 이름을 준 종료 경기만 다시 계산한다.
- 이미 팁오프한 경기는 투영하지 않는다. 투영은 열린 예측을 바꾸기 때문이다. 12월 10일 IND@WAS와 TOR@MIL은 종료 뒤 `--ids`로 피로도만 다시 계산한다.

## D-185 — Phase 5 reading hierarchy and schedule comparisons (2026-12-12)

The owner approved the consolidated Phase 4 design. Keep ADR 0017's device-first theme, Season Strip and analytical rules and D-182's section panels. The page and panel now use distinct tones. Use Georgia for editorial headlines, Geist with tabular figures for comparisons and an indigo treatment for selection. The two per-100 captions use a full-size count with a quieter denominator. Counts are rounded separately from the percentage-point comparison.

Keep a single selected matchup beside the slate, with its own game link. The league overview links to the corresponding strip. Size the shot-value header from all three model readings for the selected season. Show pooled shooting figures before seasonal detail. Count availability observations separately from the games matched for margin analysis.

D-74 still governs artwork. Do not distribute the study's reference images. Undated ESPN marks are limited to the reviewed current season. For earlier seasons use the season code and name, with canonical identifiers retained for navigation. Recheck artwork at season rollover. A future season needs a new review before enabling its marks.

## D-186 — Reading position and comparison labels (2026-12-12)

Show the group above each home-win grid and the rounded count and sample below it. Diamonds mark the difference between rounded counts, including in grayscale. Keep the percentage-point comparison separate. Explain alternative explanations at the opening.

Method articles show the current section in the contents without changing the URL on scroll. Formulas, notes and limitations use theme tokens. The Absences comparison labels the units before and after matching separately. If the active theme’s team image fails, show its season code even if the other theme’s image loaded. D-74 and D-185 still govern artwork.

## D-187 — Calendar scope and matchup navigation (2026-12-13)

The team calendar shows regular-season games. An empty date makes no claim about physical rest. The Cup championship counts toward the provider’s calendar total but is excluded from regular-season shots. The collector checks the season-specific championship ID and competition together before skipping it. Physical workload still includes the final.

Show League section links only when their destinations are available. On narrow screens, the selected game comparison provides a keyboard route back to its schedule row. Changing a team resets its failed artwork state.

Within one worker, concurrent requests for the same season and month may share a pending calendar read for up to five seconds. Discard the entry on success or failure. Keep the existing database connection limits and edge cache policy.

## D-188 — CI build job; serverless read cap left open (2026-12-13)

CI builds the app in its own `build` job beside `checks`; `browser` needs only `build`, and the required `verify` aggregates `checks`, `build`, `browser` and `postgres`. `scripts/check.sh --part checks` therefore leaves the build out, `--part build` runs it, and the default run still executes every step. `scripts/tests/release-gate.test.mjs` proves the three CI parts run exactly the default gate. A part with no `--fast` checks now fails instead of printing `GATE: PASS`. The browser gate still tests the same credential-free build artifact.

Read queries on Vercel still have no server-side statement cap, so a read that outlives the route's 30s `maxDuration` keeps running on Postgres. A session-level `statement_timeout` was tried and withdrawn: Vercel connects through the Supabase transaction pooler, which does not carry session state, and its effect there could not be shown from this branch. Any later cap must be proven through port 6543 on a preview, or set transaction-locally on the read paths as the writers already do.

## D-189 — Bound analytical reads and preserve missing overtime evidence (2026-12-14)

Historical fatigue evidence, coverage and shot-grid reads use read-only transactions with a transaction-local 20-second statement cap. Respect shorter database limits. This confines the extra round trips to these analytical queries and avoids leaking state through pooled connections. The limit is per statement, not an overall request deadline. Cron updates require a configured bearer secret on every host.

Stats schedule inserts still default to zero overtime periods when evidence is absent. On conflict, a skipped, failed or incomplete lookup preserves the existing count. A confirmed final period or accepted fixture correction can replace it. The CDN policy and blocked manual seed tasks remain unchanged.

## D-190 — Isolate publication credentials and exercise correction contracts (2026-12-14)

All checkouts discard credentials. Only the publishing steps receive Git push credentials through the GitHub CLI helper. Daily and seasonal database jobs require main. CI runs both correction transaction suites against synthetic templates in dedicated databases on the existing PostgreSQL service. Keep the tools' exact host, port and database guards. These tests do not attest to private source evidence or authorize a production correction.

## D-191 — Cap the reads production shows running for seconds (2026-12-14)

The completed-games fingerprint, the historical game search, the upcoming board, the Schedule Edge season read, the list of seasons with a published Season Report and the Season Report rows join the four reads of D-189 under the transaction-local 20-second statement cap. The first five were chosen from production `pg_stat_statements`: each had a worst case between 5 and 12 seconds. #324 capped the Season Report rows in place of the season list by mistake; #326 capped the list, and the rows cap stays because it is cheap. Small keyed reads stay uncapped, because the wrapper costs three round trips. Measured on the production deployments before and after #324, 16 uncached seasons each: Schedule Edge median 542 ms both ways, Season Report 271 to 298 ms. The fingerprint's own cost was not measured in isolation. `bounded-heavy-reads.test.ts` pins the list. This is a cap; it does not explain or close Sentry #4.

The fingerprint is also the largest single database cost (19,408 calls at 801 ms). No index helps it, because it hashes the whole history by design. Running it less often changes the freshness contract and is left for an owner decision. See the [follow-up record](research/2026-12-14-engineering-follow-up.md).

## D-192 — A schedule that moves mid-read is its own reason, read once more (2026-12-14)

Shot Quality collection reports `source-changed` when the provider's calendar or final-game set moves between the first read and the closing recheck, and the parent reads once more for that reason only. Other validation failures carry `site`, the function and line that refused the data, logged and never staged. Seven scheduled runs since November 19 failed with `validation-error`, and each recovered later with no code change. The cause is unknown. A game ending during a run that GitHub starts hours late is one candidate, but the Nov 21 failure and two Dec 12 dispatches (same commit as the run that passed seven minutes later) came before any game could end. The retry covers `source-changed` only; the next failure will name its reason and site. Statuses, last-good preservation, CAS and the Shooting gate are unchanged.

## D-193 — Service images by digest, batched schedule writes, no revalidate on request-time pages (2026-12-14)

Every workflow service image is pinned by digest, enforced by `release-gate.test.mjs`. Dependabot does not update service images; `ci.yml` carries the refresh command.

Schedule upserts send 200 statements per round trip through `execute_schedule_upserts`. Each row stays its own statement in input order, because the Stats policy takes a per-row overtime-evidence parameter in its conflict clause; a single multi-row `VALUES` would lose it.

A page that reads `searchParams` renders per request, so it must not export `revalidate`: the directive caches nothing and misleads. `/officiating` no longer carries one.

CI wall-clock fell from 279 to 177 seconds after D-188 while runner time rose from 337 to 389 seconds. The repository is public, so billed minutes are zero. The split stays.

## D-194 — One RLS policy per table; unindexed foreign keys to teams are accepted (2026-12-14)

Each public table carries one policy, `Allow public read`. The `Allow service role all` policy is gone: `service_role` and `postgres` bypass row security, so it granted nothing, and it was evaluated per row for anon. New tables get the read policy only. `drizzle/0016` has the checks and the rollback.

Six foreign keys to `teams` stay without a covering index, and the two rarely scanned `team_id` indexes stay. Such an index is only used when a `teams` row is deleted or re-keyed, which does not happen. Supabase's linter will keep listing the six as notes.

A full audit on 2026-12-14 found no security findings, no orphaned rows, no duplicate game keys and integer keys under 0.05% used. The two largest database costs are application behavior and were left alone: the completed-games fingerprint (15,558 s since June 29) and Realtime change polling for live scores (9,868 s).

## D-195 — The completed-games stamp is reused for 60 seconds per server instance (2026-12-15)

`getCompletedGamesStamp` keeps its last result for 60 seconds in each server instance. Callers that arrive during a run share it, and a failed run is not kept. The fingerprint query and what it hashes are unchanged. The memo is module state in `src/lib/timed-memo.ts`, not a Next.js cache.

The D-194 audit measured this query as the largest database cost. On 2026-12-14 14:06 UTC `extensions.pg_stat_statements` showed 19,515 calls at a mean of 797.4 ms (15,560.5 s in total, slowest 10.2 s) since the statistics reset on 2026-06-29. Every stamped read of completed games ran it, and a page that made several such reads ran it several times.

The cost is freshness: a newly finished game, or a corrected score or fatigue row, can take up to 60 seconds longer to reach pages built from completed games. The 60 seconds count from the start of a run. Season reports and Schedule Edge use `getSeasonGamesStamp`, which is not memoized.

No route, pipeline step or revalidation path reads the stamp right after a write. `scripts/verify_completed_games_stamp.ts` does, against the local recalculation database, so it calls `resetCompletedGamesStampMemo()` before each read. Any new code that writes rows and then reads this stamp in the same process must do the same.

## D-196 — Live-score Realtime stays; the 2026-12-14 database follow-ups are closed (2026-12-15)

Realtime change polling stays as it is. On 2026-12-14 `extensions.pg_stat_statements` showed 1,896,779 calls to `realtime.list_changes` at a mean of 5.2 ms since 2026-06-29: 9,890 s in total, about 59 seconds of database time a day. It runs only while a visitor has the slate open. Removing it would save no money and would make a finished result appear up to a minute later, because the slate's own refresh runs every 60 seconds. The owner chose to keep it.

The other items left open by the D-194 audit and by D-195 are closed:

- **Anon access after the policy drop (D-194).** Checked on production on 2026-12-14 with the browser's own anon key: the slate joins its Realtime channel and receives `Subscribed to PostgreSQL`, a Data API read of `games` returns 200, and a read of `teams` returns 401 as `drizzle/0013` intends. A pushed change frame was not observed, because no game row changed during the check. If Realtime ever stopped delivering, the slate's 60-second refresh would still pick the change up.
- **The 60-second memo (D-195) works in production.** Twelve uncached requests to `/api/analysis` within six seconds added one fingerprint run (19,526 to 19,527 calls). Before the memo each request ran at least one. The planned one-week comparison is dropped; this is the measurement.
- **`scripts/verify_completed_games_stamp.ts` runs again.** It had failed since D-191 put the fingerprint inside `boundedRead`, which opens a transaction that the script's reserved connection could not start. The script now runs that read in a savepoint. All 11 cases passed and the rollback check held, against a throwaway local PostgreSQL 16 database with a five-game fixture, not against a copy of production.
- **`fatigue_scores_latest_idx` is applied** (`drizzle/0015`), so its roadmap item is removed.

## D-197 — The week strip replaces the 10-day strip; five charts are redrawn (2026-12-15)

The owner chose these from mock-ups on 2026-12-15, after finding the 10-day strip unreadable without its key. ADR 0017 carries the amendment.

- **Week strip (Tonight, Game).** Seven days and the game, not ten. The days-off number leads; each game is a dot with "vs" or "at" and the opponent under it; days are labelled; the days off since the last game are shaded. `recentDays` in `/api/games/[date]` now covers 7 days and carries `opponent`.
- **Travel on Game.** Two bars on one scale that ends at the next 1,000 miles above the longer week. A "typical week" band was mocked from 634 team-games of one season and is not shipped; it needs a figure derived over full seasons first.
- **One wording.** "vs" at home or at a neutral site, "at" on the road, on every strip. The "@" prefix and the leading "*" of D-164 are retired (the neutral-site star now follows the code, and the site is still named in the reading); `opponentParts` replaces `opponentCode`.
- **Team.** The scrolling lane and the small overview become one row of marks with a tally sentence and a key in view. The row is one slider, so no game is a target of its own; the ten-day row and the Earlier game and Later game buttons reach the same games at 44 px.
- **League.** The season strips stay, with the key in view and unplayed games outlined. The column chart above them repeated the Net column and is removed. Under 34rem a row shows games with less rest and games with more as two bars.
- **Does rest matter?** Rested visitors by era are two dots per era on a scale cut to the figures. Home court by season is a line on a scale from just below the lowest season to just above the highest; the scale's ends are written under each chart. The home-court title is unchanged. A season in progress joins the line once it has 100 home games, so an opening week cannot stretch the scale.
- **Loading.** Tonight, Game, Teams and League keep the loaded screen's headline block while loading, and their placeholder is tall enough that nothing below it is on screen to move. The same collapse on a team, season or night change is not addressed here.

## D-198 — The 2026-12-15 engineering audit: what was changed and what was turned down (2026-12-16)

An unattended audit of security, performance and architecture, fixed on one branch. The owner asked for the recommended fix on every finding, with the choice and the rejected alternative recorded. The report itself is local (`docs/audit/2026-12-15-engineering-audit.md`, git-ignored).

- **Officiating reports are checked in the browser without zod.** `src/lib/officiating.ts` is imported by a client component, and its one schema put the whole library in the page script. A hand-written check returns the same value for all 4,548 bundled reports. Client chunks for `/officiating`: 65,330 to 35,614 bytes gzip.
- **A slate read sends 4 statements, not 7.** The 4-in-6, 3-in-4 and 30-day counts are windows inside the Season strip's own 30-day read, so they count its rows. A window longer than that read throws. Responses were byte-identical over 86 slates of a fixture database.
- **Pinned publication hashes have a budget.** The officiating routes fetch `blobs/<name>-<hash>.json` for the hash in the query string. A hash this instance has seen in a manifest or has verified is always read; any other shares 20 reads a minute per instance, and past that only a hash the manifest lists is fetched. Rejected: the manifest as the only allowlist, which would empty the game list of a tab pinned to yesterday's publication.
- **Unverified database TLS is logged, not refused.** Without `DATABASE_SSL_CA` the connection string decides whether the certificate is checked. Pool creation in production now logs one error with the reason. Rejected: refusing to connect. Production's environment was not read during the audit, and a refusal there would take every database page down. If the log line appears, set `DATABASE_SSL_CA` (D-126).
- **Year 0000 is a 400 on `/api/games/[date]`.** Postgres has no such year and failed the read as a 500.
- **The game search's server half is deleted.** D-172 kept `searchHistoricalGameEvidence` and its query `searchRegularSeasonGames` as tested read-only code after `/api/games/search` left. This reverses that: no route or script reaches them, and each extra reader is one more place the publishing rules must hold. Rejected: keeping them. The pure half, `buildHistoricalGameSearch` and its response types, stays although nothing calls it: `src/lib/rest-advantage-evidence.ts` is protected engine source in the arena-correction contract (`scripts/arena-correction/sources.test.ts`), which accepts only comment and format changes to it.
- **Seven modules only their tests imported are deleted:** `db/reconnect`, `home-findings-server`, `home-win-trend`, `matchup-flags`, `nba-team-colors`, `rank`, `season-readiness`. Kept: `playoff-seasons` and `playoff-model-metrics` (D-175, D-183), `game-storyline` (two regression tests read real queries through it), `analysis-claims` and `rest-advantage-display` (see the last point).
- **D-75 is superseded.** Its two-second cap lived in `db/reconnect.ts`, written for the postgres.js driver. D-126 replaced that driver with node-postgres, which opens a fresh client on demand and has no reconnect backoff, and nothing imported the module. A connection that cannot be opened now fails at `connectionTimeoutMillis`, 5 seconds, in `src/lib/db/pool.ts`. Lowering that to 2 seconds was not tried: a slow first TLS handshake would then fail reads that succeed today.
- **Python gets no scheduled Dependabot updates.** The audit first proposed them and then turned them down. CI installs only `ml/requirements.txt`, the pinned modeling environment, so a routine bump elsewhere would merge untested. Advisories already open PRs: the dependency graph tracks the three files.
- **The Cup schedule read is unchanged.** `getCupSchedulePending` reads every 2026-27 game on each slate, game, team and schedule read from 2026-12-05. Caching it would weaken the rule that an estimate with incomplete inputs is withheld, and trimming columns saves little. It needs `pg_stat_statements` from production before anything is changed. Its season is now bound from the targets, not written into the SQL.
- **D-98 and the Game screen, settled by D-200.** ADR 0017 says D-98 (one decimal, cut) still holds, but "The numbers behind it" on Game prints two decimals, as the approved prototype did and as `e2e/game.spec.ts` pins. `cutToTenths()` is imported by no page. Either the Game line moves to one decimal or ADR 0017 and D-98 say that this line shows two. Nothing was changed.

## D-199 — Error reports match the privacy page (2026-12-26)

The privacy page says that a Sentry report has the error, the page address and the browser type, with no cookies and no recorded IP address. D-76 relied on `sendDefaultPii: false` for that. Sentry 11 dropped the option without an error, so from October until 2.3.2 the reports said more. A recording of a production build against a stand-in Sentry showed it. Server reports had the IP address, the cookies and the request headers, including the city and coordinates that Vercel adds. Only values whose names look like a credential arrived as `[Filtered]`. Browser reports had the previous page, the language, the time zone and recent clicks. Every visit was counted, even when nothing failed. The owner chose to change the reports, not the notice.

- **The settings name what may be sent.** `src/lib/sentry-options.ts` covers every kind of data the SDK can collect and allows the page address and the `User-Agent` header. The names of other headers still arrive, each with `[Filtered]` as its value. A caller that sends Sentry's own `baggage` header still gets those values into a report; the site sends none.
- **An SDK update gets checked.** The type check fails if an option used here disappears or `dataCollection` gets a new key. `sentry-report-server.test.ts` and `sentry-report-browser.test.ts` start the real SDK with the site's own settings. They fail if another part of it starts to run, or if a report holds one of the private values they plant. Any other new option, or a change on Sentry's servers, would pass, so read the release notes before an update.
- **No location.** Sentry's server looks up a city from the connection even when it is told not to keep the address. It skips that when a report already has a location, so each report carries an empty one.
- **Given up:** the clicks and requests that led to an error, and Sentry's counts of visits, requests and crash-free sessions.

## D-200 — The owner's answers to the 2026-12-15 audit (2026-12-28)

D-198 and the audit report left these choices to the owner, who took the recommended answer on each.

- **"The numbers behind it" on Game keeps two decimals.** This revises D-98 for that one line. The line shows how the gap was made, and at two decimals the two scores always subtract to the printed gap. Cut to one, they are off by 0.1 in 20,889 of 48,431 games (D-98). No code changed.
- **A database connection still has 5 seconds to open** (`connectionTimeoutMillis` in `src/lib/db/pool.ts`). Rejected: a shorter limit, which could fail a slow first TLS handshake that succeeds today.
- **GitHub refuses an action that is not pinned to a full commit.** Every workflow here already pins its actions, so this stops a later edit or a compromised tag, not a current job. An action that itself calls an unpinned one is refused too, so check that before you add or update one.
- **GitHub deletes a branch once its pull request is merged.** `data-publications` is safe while it is never the source of a pull request.
- **Actions may still create pull requests.** The officiating refresh opens one for each data update.

Still open: whether the Cup schedule read needs a bound. That takes `pg_stat_statements` from production.
