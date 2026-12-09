# Redesign: build plan

Proposed, 2026-12-07, for [ADR 0017](../adr/0017-the-season-strip-redesign-replaces-earlier-ui-rules.md).
Go given on 2026-12-07. The owner answered O1–O10, asked for one more design refinement (graphics polish, a lighter Studies, a white-background exploration), chose the white page and the at-a-glance Studies from the concepts, saw the polish pass and said go ("Keep going! Everything looks great"). PR 1 merged as #293; `redesign/v2` was branched from `main` after it.

## The 13 approved changes

The owner said yes to all 13 on 2026-12-07.

1. The front page is Tonight. The four front-page findings move to where their figures live: the
   big-gap lift to History, season to date and the friendliest schedules to League, shooting
   coverage to Data status.
2. No playoff series picks. Playoffs keeps the finding and drops the bracket's picks and
   right-or-wrong marks.
3. No won or lost marks on single games. Browsing any past night on Tonight replaces the game
   explorer, showing totals only, with "one night proves nothing".
4. The referee archive lives in How it's measured.
5. The win-total check lives in How it's measured.
6. How it was built is part of About, every chapter in its words.
7. Five top tabs and a menu replace the phone bottom bar.
8. No "5 widest gaps and whether the rested team won". League keeps the season's totals, read
   against home court.
9. Shooting gets filters, sort, a page per player and the career estimate. Since the data cannot
   tell players apart, the page says the estimate is the pool average.
10. Officiating gets a by-team table per season and each game's reviewed plays: crew, grade, the
    NBA's reasoning and video. No per-official figures.
11. Shot value shows both models, where they differ, and two seasons side by side.
12. League shows travel, time zones, worth in wins and rested-at-home records per team.
13. Find: a team, a player or a page, from every page.

Two more owner calls were made on 2026-12-07:

- 95% intervals and standard errors go behind opt-in details.
- The Behind the data articles stay, one per topic, under the How it's measured hub.

## Owner decisions

Answered by the owner on 2026-12-07.

| # | Decision | Proposal | Owner's answer |
| --- | --- | --- | --- |
| O1 | Each row of the [removal list](REMOVALS.md) | As listed | Confirmed: every address row as listed |
| O2 | Shooting shows "—" when a rest group has fewer than 20 shots | Yes. A 2-shot group printed an eFG of 125%. | Yes, 20 shots |
| O3 | Shooting labels a player better or worse only when the gap clears twice the player's own stored standard error; players without one read "too few shots to judge" | Yes. The prototype briefly used an estimated error, which was removed as invented. | Yes |
| O4 | Theme | Follow the system setting, with a toggle in the footer remembered on the device; both themes on every page | Follow the device, with a toggle |
| O5 | Playoffs: the bracket's series picks leave the site. Does the playoff series model keep running unpublished, with its history kept as [ADR 0012](../adr/0012-playoff-data-revisions-preserve-model-history.md) requires, or stop? (D-155's daily grading is of regular-season game predictions, a separate store not shown in the redesign; it is not touched here) | Keep it running unpublished, so no history is lost; decide its fate separately | **Stop it.** The series model stops running; its stored history and published revisions are kept as ADR 0012 requires, nothing is deleted |
| O6 | The Split Ink mark (D-40) | Keep it as the wordmark | Keep Split Ink |
| O7 | The prototype is git-ignored (`.scratch/redesign/b2-strip`, 15 MB, mostly copies of real data). The port, and a cloud session, need to read it | Commit it without its copied data files under `docs/redesign/prototype/`, about 1 MB, before the port starts | Commit it without the copied data |
| O8 | Release shape | An integration branch `redesign/v2`. Each PR below targets it and gets its own Vercel preview. Only the final release PR touches `main`, after the owner's go, as 2.0.0 | Integration branch, one 2.0.0 release |
| O9 | Fonts: keep the self-hosted Geist and Geist Mono (the wordmark's kerning was tuned with them) or move to the prototype's system stacks | Keep Geist and Geist Mono; check the instrument look with them in PR 4 | Keep Geist and Geist Mono |
| O10 | `/privacy` folds into About (D-74 named a privacy page) | Fold it, with the redirect; the notice and contact address move intact | Fold it, with the redirect |

## Prerequisites (before the screens)

The prototype is static, so some of its figures are sample data. The real app already serves
almost all of them. Each row says where the real figure comes from.

| Need | Real source | Work |
| --- | --- | --- |
| Shooting positions | `public/data/player-rest.json` | Merge PR #291, then the owner re-runs `scripts/export_player_rest.py` (it needs the database) |
| Tonight's 10-day strip for both teams of every game: game days, home or away, and miles per leg over the 9 days before | `/api/games/[date]` gives each team's `FatigueInfo` (counts and 7-day miles), not the days | Add each team's recent game days and legs to the slate response, from the games table. Read-only. Team gets them from `/api/games/team` |
| The date picker's per-day count of clear gaps with the rested team at home | `/api/games/dates` gives games per date only | Add a `clearHomeRested` count per date, using `restEdgeSize()` / `isCalledSide()`. Read-only; no schema change |
| Find's player index | `public/data/player-rest.json` (2,837 names) | `public/data/player-search.json`: name, last team, first and last season and the stable player id, written by `export_player_rest.py` (or `--search-index-only`, no database). The id is the player's key: names and seasons are not unique (two Tony Mitchells played only 2013-14), and the prototype's name-and-seasons key collides for them, so the port must not copy it |
| League columns: travel, time zones, worth in wins, rested-at-home records | `/api/schedule-disparity`, `/api/season-report` | None; the screens read them |
| Shot value: both models, difference, two seasons | `/api/shot-quality` | None |
| Game: each team's last 5 | `GameDetailResponse` | None |
| Absences, Playoffs, Officiating, referee archive | `ml/*.json`, `src/data/*`, `public/data/officiating/*` | None |
| The gate from the main checkout | `eslint.config.mjs` ignores `.local/**` but not `.scratch/**`, so `scripts/check.sh` fails on prototype files | Add `.scratch/**` to the ignores (its own small PR) |

## PRs, in order

Each PR targets `redesign/v2`, runs `scripts/check.sh --fast` while it is being built, and ends
with a full `scripts/check.sh`. It also runs the e2e specs it adds, against one reused
`pnpm build && pnpm start`. When a PR adds a screen spec, it deletes the old specs that
spec replaces ([removal list](REMOVALS.md#end-to-end-tests-e2e)).

1. **chore: ignore the prototype folder in ESLint.** Into `main` directly, a one-line config
   change.
2. **docs: commit the prototype for reference** (O7: yes), without its copied data files, which `tools/build_prototype_data.py` rebuilds. ADR 0017 accepted on this branch.
3. **feat(api): the strip's recent game days, per-day clear-gap counts and the player search index.** Plus unit tests. No UI. Per date the index also gives `measuredGames`, so a date with no measured game reads "—", not 0. Counts after the season's first unplayed date come from projected fatigue; the screens (PR 5) label them so.
4. **feat: tokens, both themes, the shell.**
   - Five tabs, the menu, Find, the footer, the 404 and error pages.
   - New `shell.spec.ts`, `answer-first.spec.ts`, `accessibility.spec.ts`, `layout.spec.ts`
     and `truths.spec.ts`, run against the screens as they land.
5. **feat: Tonight and Game.**
   - `/` becomes Tonight, and `/games` redirects.
   - The 10-day strip, the date picker and the past/future nights.
   - `tonight.spec.ts` and `game.spec.ts`.
6. **feat: Team.** `/teams`, `/games/team` redirects. `team.spec.ts`.
7. **feat: League.** `/league`, with `/schedule` and `/season` redirecting. `league.spec.ts`.
8. **feat: History (Does rest matter?).**
   - `/history`, with `/analysis` and `/home-court` redirecting.
   - The plain-verdict ladder; ranges behind details.
   - `history.spec.ts`.
9. **feat: Studies and Shooting.** `/studies` (`/explore` redirects), the Shooting list and
   player pages. `shooting.spec.ts`.
10. **feat: Shot value.** `/shot-value` (`/shot-quality` redirects). `shot-value.spec.ts`.
11. **feat: Playoffs and Absences.** Picks dropped from the UI. The playoff series model stops (O5): its scheduled run is removed, and its tables and published revisions stay as they are (ADR 0012). Any job or SQL change is handed to the owner, not applied. `playoffs.spec.ts`,
    `absences.spec.ts`.
12. **feat: Officiating.** By team and per game. `officiating.spec.ts`.
13. **feat: How it's measured, the articles, Data status, About and privacy.**
    - Article, About and privacy copy is ported from the real pages (`src/app/behind-the-data/**`,
      `how-it-was-built`, `about`, `privacy`), changed only by the removals listed in ADR 0017 and
      this plan, not from the prototype's `data/method.js`.
    - The `/how-it-was-built`, `/privacy`, `playoff-predictions` and `referees/archive` redirects.
    - `methods.spec.ts`.
14. **test: redirects and the release smoke.** `redirects.spec.ts`, the new
    `playwright.smoke.config.ts` set, and the removal of any old spec still left.
15. **release: 2.0.0.**
    - Rewrite `docs/FRONTEND.md`, `docs/ADDING_A_SURFACE.md` and the AGENTS.md theme line.
    - ADR 0017 is already accepted and ADR 0010 superseded on `redesign/v2` (PR 2); they take effect on `main` with this merge.
    - Retake the README screenshot.
    - Bump `package.json` to 2.0.0 and add a dated `CHANGELOG.md` entry.
    - Merge `redesign/v2` into `main` only on the owner's go, after the owner checks the preview.
    - Tag and publish the GitHub release.

## Goal, guardrails and done-when

**Goal.** Ship FullCourt 2.0.0 with the Season strip design on every route, as
[ADR 0017](../adr/0017-the-season-strip-redesign-replaces-earlier-ui-rules.md) records it, on the
existing data and API.

**Guardrails.**

- **Unchanged:**
  - No change to `src/lib/fatigue.ts` coefficients, any model, or any published figure.
  - No hand edits to generated artifacts (`src/data`, `public/data`, model facts).
- **Database:**
  - No database writes, migrations or `drizzle-kit` runs.
  - Any SQL is handed to the owner, never applied.
- **Product truths, enforced by `truths.spec.ts` on every route:**
  - No picks, probabilities or odds.
  - No road calls.
  - Rates read against home court, never 50%.
  - Missing values show "—", not 0.
  - Every rate has its count.
- **Shared helpers:**
  - `isCalledSide()`, `restEdgeSize()`, `publishableGames()`, `formatEasternDateKey()`,
    `signedNumber()`, `MessageCard`/`errMsg`.
  - API routes return `{ data, error }`.
- **Releases and old URLs:**
  - Nothing reaches `main`, and nothing deploys to production, without the owner's go.
  - Every old URL redirects with its query.
  - No old spec is deleted without its successor in the same PR.
- **Work style:** no force-push; explicit staging; conventional commits.

**Done when.** On `redesign/v2`, from the repo root:

```
scripts/check.sh
```

ends with `GATE: PASS`, and then:

```
~/.agents/bin/heavy browser -- pnpm test:e2e \
  e2e/truths.spec.ts e2e/redirects.spec.ts e2e/answer-first.spec.ts e2e/accessibility.spec.ts \
  e2e/layout.spec.ts e2e/shell.spec.ts e2e/tonight.spec.ts e2e/game.spec.ts e2e/team.spec.ts \
  e2e/league.spec.ts e2e/history.spec.ts e2e/shooting.spec.ts e2e/shot-value.spec.ts \
  e2e/playoffs.spec.ts e2e/absences.spec.ts e2e/officiating.spec.ts e2e/methods.spec.ts
```

passes with no failures. `pnpm test:e2e` starts its own server (`playwright.config.ts`). The e2e run needs a populated database, so it runs locally or against
the Vercel preview (`PLAYWRIGHT_BASE_URL=<preview URL>`), not in a cloud session without one. The
owner then reviews the preview before the release PR merges.

**Size.** Many sessions over several days. The repo is CLOUD-OK. Screen PRs whose checks do not
need the database can run in the cloud from the integration branch; the e2e checks run where a
database or the preview is reachable.
