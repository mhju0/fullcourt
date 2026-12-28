# ADR 0017: The Season strip redesign replaces every earlier UI rule

Status: accepted on the `redesign/v2` integration branch, 2026-12-07. The owner approved the final
prototype ("looks good. keep going"), chose the polish pass's result and said go on the build
("Keep going! Everything looks great"). On `main` this record takes effect with the 2.0.0 release,
when `redesign/v2` merges; until then the live site and its rules stand. The prototype is kept in
[docs/redesign/prototype](../redesign/prototype/README.md).

## Context

The owner asked for a full UI/UX revamp in four phases, stopping at each checkpoint:

- inventory;
- three directions;
- one chosen direction extended to every screen;
- a build plan.

Phase 2 built three directions: A · Tug, B · Season strip and C · Daily sheet. The owner chose
B and asked for it on every page: "incorporate the same season strip UI/UX into all other pages
... take care of a lot more details and polish in every screen" (2026-12-06). On 2026-12-07 the
owner approved all 13 changes in the prototype's site map ("I want to do all 13 in this
session"). The owner then moved 95% intervals off the main path ("Not everyone is a
statistician"), asked for the Behind the data articles to be kept, and approved the result after a
critique pass ("looks good").

The prototype is `.scratch/redesign/b2-strip/` (17 screens, git-ignored). It was checked by:

- `.scratch/redesign/qa/run.mjs`: phone and desktop, light and dark, rich and thin data, 320 px
  at 200% text, axe, 44 px targets, no console errors, no overflow, no probability words;
- `.scratch/redesign/qa/flows.mjs`: 222 click-through steps.

Its real figures were spot-checked against the files in this repo. The critics compared the
rest-advantage, schedule-edge, time-zones, playoffs and referee articles with their sources. The
other five articles and the rewritten hub sentences were not compared line by line, so the port
takes its copy from the real pages, not from the prototype. Its illustrative figures are labelled as
sample data on screen.

## Decision

### Direction

**Season strip.** Rest is about the days before a game, so time is the axis. One motif is used
wherever the data is time:

- a line;
- one mark per unit (a game, a day, a season);
- "now" as a ring at the right edge;
- up for more rested, down for more tired.

It has four scales:

| Scale | Used on |
| --- | --- |
| 10 days per team | Tonight and Game |
| One season | Team and League |
| Days of the season | the date picker and league load |
| Seasons | Does rest matter?, Shooting, Absences and Officiating |

Data that is not time keeps its own form. A shot map is a court, and a table is a table.

### Screens

| Screen | Answers | Replaces today's |
| --- | --- | --- |
| Tonight | How many clear rest gaps tonight have the rested team at home, then each game's answer; any night by date | `/`, `/games`, Edges Ahead |
| Game | Who is more rested and why, then what history says, read against home court | the expanded row on `/games`, the `/analysis` game modal |
| Team | The next game and its gap, then every game of the season | `/games/team` |
| League | Which teams got the friendliest schedule, with travel, time zones, worth in wins, rested-at-home records, the season so far and crowded days | `/schedule`, `/season` |
| Does rest matter? | When rest has gone with more wins over 41 seasons, always against what home teams win anyway | `/analysis`, `/home-court` |
| Studies | Five questions, each with its one-line finding and sample size | `/explore` |
| Shooting by rest | Per-player shooting with 2+ days off against no rest; filters, sort, a page per player | `/shooting` |
| Shot value | What a shot from each spot was worth under two models, across two seasons | `/shot-quality` |
| Playoffs | How series went after a long or short previous round. **No series picks** | `/playoffs` |
| Absences | What missing a best player is linked to, against home court and a back-to-back | `/availability` |
| Officiating | Of the graded errors in close-game endings, how many were missed calls, by team and by game | `/officiating` |
| How it's measured | The hub: what goes into a team's load, what we never claim, the win-total check, the referee archive, and the 10 articles | `/behind-the-data` |
| One article | How one number is made, with its limits and sources | `/behind-the-data/*` |
| Data status | How current each dataset is and which are still filling in | `/data-status` |
| About and privacy | What FullCourt is, how it was built, what a visit records | `/about`, `/how-it-was-built`, `/privacy` |
| Not found and errors | A clear way back to tonight's games | the 404 and error pages |

The shell has the same five tabs on every page: Tonight, Teams, League, History and Studies. A
menu takes over when the screen or the text size leaves no room. Find (a team, a player or a
page) is on every page, also on ⌘K or Ctrl K and the `/` key. The footer leads to How it's
measured, Data status, About and privacy. Every study ends with a link to its own article.

The 13 approved changes are listed in [PR plan](../redesign/PR_PLAN.md#the-13-approved-changes).
Three of them drop things the site shows today:

- playoff series picks and their right-or-wrong marks;
- won or lost marks on single games;
- "the 5 widest gaps and whether the rested team won".

### The answer-first rule

Every screen opens with its answer in one sentence, visible at 390×844 without scrolling. On
Tonight that is the night in one line plus the first game's answer.

- A sentence comes before every chart and table.
- Every figure carries its own count.
- Rate charts start at zero or label their baseline, for example "0 = what any home team wins".
- Rates are read against home court (60 of 100), or against the visitor baseline (40 of 100) for
  visitors. Never against 50%.
- Depth is one tap away: every game links to Game, every team to Team, every history line to
  Does rest matter?
- Uncertainty for casual readers is a plain verdict: "Clearly more than any home team", "About
  the same as any home team" or "Too few games to say". Intervals and standard errors sit only
  inside opt-in details.
- Thin, empty and first-visit states are written as content, not as apologies.

### The mark (unchanged rule, new form)

The accent marks only the called side with a clear gap. That is `isCalledSide()` (rested team
at home, not at a neutral site) with a gap of 3 or more, as `restEdgeSize()` marks medium and
large today.

| Game | Mark |
| --- | --- |
| Rested team at home, gap of 3 or more | Teal with an upward triangle; its tired visitor orange-red with a downward triangle |
| Rested team at home, small gap | Ink |
| Rested visitor, any gap | Hollow triangle and ink; never a call |

The gap sizes stay 0.5 / 3 / 5 (`GAP_RANGES`).

### Visual system

- **Type.** Geist for words and Geist Mono, with tabular numerals, for figures: the fonts the
  site already self-hosts (`src/app/fonts`), which the Split Ink wordmark's kerning (D-40) was
  tuned with. The owner chose to keep them (O9, 2026-12-07).
- **Colour.** A white page (the owner chose it over the prototype's tinted paper on 2026-12-07):
  white surfaces, hairline borders, and a faint grey only where something is grouped. Tokens, both
  themes designed; the theme follows the device, with a toggle (O4):

  | Token | Light | Dark |
  | --- | --- | --- |
  | bg | `#ffffff` | `#0c1210` |
  | surface | `#ffffff` | `#131a17` |
  | sunk | `#f2f4f1` | `#080c0a` |
  | ink | `#121815` | `#e4ebe4` |
  | ink-2 | `#4a554f` | `#9daaa2` |
  | rule | `#dde2dc` | `#26302b` |
  | rule-strong | `#77837b` | `#6c7a72` |
  | rest (teal) | `#007a78` | `#22b3a1` |
  | tired (orange-red) | `#bc3a12` | `#f06a3c` |
  | rest-soft | `#dcefec` | `#10302c` |
  | focus | `#007a78` | `#6fe0d0` |

  Teal and orange-red keep one meaning, more rested and more tired. Soft tints may tell the
  studies apart and never carry that meaning. Colour never carries meaning alone: a triangle direction or a word goes with it. Shot value uses
  its own blue and pink pair for its two seasons.
- **Shape.**
  - Hairline rules.
  - 12 px card radius.
  - Spacing in multiples of 0.25 rem.
  - Every target at least 44×44 CSS px.
- **Motion.**
  - Colour changes take 150 ms, and presses 120 ms with an ease-out curve.
  - The one longer motion is the season strip's zoom between screens: a 420 ms view transition,
    used only where the browser supports View Transitions.
  - Under `prefers-reduced-motion` every motion is removed and nothing depends on it.
- **Fallbacks.**
  - Without View Transitions, navigation is instant.
  - A missing value shows "—" with "Not measured", never 0.
  - A study with no data yet says which data and when.
  - Proposed for the port (neither the prototype nor the owner decided it): pages render the
    answer on the server, so it does not wait on script.
  - Find loads its index on first use.

### Graphics

On 2026-12-07 the owner asked for graphics that draw the reader in before the numbers, and
approved these rules, taken from Tufte, Few, Wong, Ware, Knaflic, the FT Visual Vocabulary and
Datawrapper:

- A picture that carries the answer comes first; the paragraph moves one level down.
- The most important element is the largest. One big number per study card.
- Counts are drawn as counts where natural (263 players as 263 squares).
- A comparison puts its yardstick in the picture (a missing star beside home court).
- No boxes, shading or heavy gridlines around charts; hairline axes only where a value is read.
- One accent per chart; everything else ink and grey.
- Bars start at zero, and every rate chart names its baseline.
- Small multiples share one scale.
- The chart form follows the message: deviation, part-to-whole, distribution, change over time.

### Voice

- Plain words, short sentences, active verbs.
- The first screen never uses these words: fatigue score, differential, RA, venue baseline, eFG,
  xPPS, L2M, model. They may appear one tap deep, explained.
- Rates are written as "62 of 100", with the count beside them.
- Association, not cause: "has gone with", never "causes" or "because of rest".
- No win probabilities, odds, picks or betting words. A rested visitor is never a call.
- No em dashes in prose.

### What this replaces

These are superseded as rules for the UI and stay as history:

- **ADRs:** [ADR 0010](0010-the-ui-redesign-was-decided-at-the-bench.md) (the bench redesign).
- **Docs:**
  - [Frontend](../FRONTEND.md): its page-ownership table and presentation rules are rewritten
    in the port.
  - [UI/UX checklist](../UIUX_CHECKLIST.md): replaced by the invariants above and their tests.
  - [Adding a surface](../ADDING_A_SURFACE.md): its UI steps.
  - Every file in [docs/design](../design/): [brand grammar](../design/BRAND_GRAMMAR.md),
    [design decision record](../design/fullcourt-decision-record.md) and the dated review notes.
  - [Live UI audit remediation](../audit-remediation-live-ui.md) and
    [UI polish audit remediation](../audit-remediation-ui-polish.md).
- **Decisions, UI and presentation:**
  - Before D-81: D-14, D-17, D-25, D-26, D-27, D-28 (front door and page roles), D-31, D-32,
    D-39, D-41, D-46, D-53, D-56, D-57 (placement), D-59, D-61, D-63, D-65, D-66, D-67, D-68,
    D-70, D-73, D-78 and D-79.
  - From D-81: D-95, D-96, D-99, D-101 (the badge form; the thresholds stay), D-107, D-108,
    D-111, D-112, D-113, D-114 and its amendment, D-115, D-116, D-119, D-127, D-133, D-134,
    D-135, D-138, D-140, D-141, D-142, D-143, D-144, D-156, D-157, D-158, D-159 (its timeline
    form), D-162 (placement) and D-164 (the calendar's placement).
- **Presentation only.** For D-28, D-57, D-70, D-96, D-101, D-159, D-162 and D-164, only the
  presentation is superseded. Their measurements, thresholds, data rules and non-causal wording
  stay.
- **Agent rules and terms, changed in the port:**
  - AGENTS.md: "App is light-only except `/` (`fc-chrome-front`)".
  - `docs/agent-notes.md` line 25, the same rule.
  - `docs/GLOSSARY.md`: the "3+ rest edge" label (D-108); the redesign says "clear rest gap" for
    the same medium-plus-large gaps. The definitions stay.

### What this does not replace

- The product truths and the method:
  - D-18 / `isCalledSide`;
  - D-22 (venue baseline);
  - D-52;
  - D-55;
  - D-86, D-87 and D-98 (precision), except that "The numbers behind it" on Game shows two decimals (D-200);
  - D-91;
  - D-92;
  - D-109 ("rested team at home");
  - D-125.
- Publication and data decisions: D-10, D-35, D-60, D-74, D-118, D-145, D-146, and every
  pipeline, model and data decision.
- ADRs 0001–0009 and 0011–0016. [ADR 0009](0009-nulls-live-behind-the-data.md) still places
  nulls; the hub keeps them.
- The ratified fatigue coefficients ([ADR 0006](0006-fatigue-weights-were-fitted-and-the-model-was-not-changed.md)).
- The Split Ink mark (D-40), unless the owner retires it.
- The anti-slop rules, and the accessibility floors of D-42 and D-54, which the new tests keep.

## Consequences

- The port is a rebuild of the presentation layer on the existing data and API. No
  model, coefficient or published figure changes.
- Several URLs change. Each old URL redirects, and the owner confirms each one in the
  [removal list](../redesign/REMOVALS.md).
- Old UI tests are replaced with tests for the invariants above, not deleted outright.
- Some prototype screens use sample figures where the real data has not been exported. Those
  exports come first; see the [PR plan](../redesign/PR_PLAN.md).
- The release is a major version (2.0.0).

### 2026-12-12 · Approved Phase 4 refinements (D-185)

D-185 supersedes the earlier palette and display type. The order below is light then dark.

| Token | Light | Dark |
| --- | --- | --- |
| Page | #f2f6f4 | #0c1515 |
| Surface | #ffffff | #142321 |
| Inset | #e4efea | #213531 |
| Ink | #132822 | #eff6f2 |
| Secondary | #465951 | #b2c7c1 |
| Rule | #c4d1cc | #3c534d |
| Strong rule | #61716c | #91a9a2 |
| Rest | #006954 | #65e3bf |
| Less rest | #a33909 | #ffad78 |
| Rest tint | #d8eee5 | #143e34 |
| Focus | #3e478f | #bac5ff |
| Selection | #e5eafb | #2a3854 |

Use editorial serif headlines and tabular Geist for aligned findings. Preserve the rest and venue definitions, including the difference between no measurement and a measured zero.

### 2026-12-15 · The week strip and the chart revisions (D-197)

The owner found the 10-day strip hard to read without its key and chose a replacement from two rounds of mock-ups ("I like version1 for the strip"). D-197 amends the first row of the scale table above: Tonight and Game now show **7 days per team**, not 10, the same 7 days the games-in-7-days and travel figures cover.

- The days-off number comes first, then the week: a dot per game with "vs" or "at" and the opponent under it, weekday and date under that, the game ringed at the right edge, the days off since the last game shaded.
- Game adds each team's estimated travel as two bars on one scale. No "typical week" band is drawn: that reference has not been derived over full seasons.
- The key under the strip is gone; the marks are named in How this works.
- Home and away read "vs" and "at" on every strip, the Teams ten-day row included. A neutral site reads "vs" and is starred on Teams.
- Team: the season is one row of marks that works as a single slider. League: the season strips stay, with the key in view, unplayed games outlined, and two bars per team under 34rem. Does rest matter?: the eras are two dots per era, and home court by season is a line on a scale cut to its figures.

The motif (a line, one mark per unit, "now" at the right edge, up for more rested) is unchanged.
