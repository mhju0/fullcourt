# Frontend

In FullCourt 2.0, the Season strip design puts the answer first and the schedule or evidence next. [ADR 0017](adr/0017-the-season-strip-redesign-replaces-earlier-ui-rules.md) governs the UI and [the approved prototype](redesign/prototype/README.md) shows its layout and interactions. The application reads the published data and APIs. The prototype's sample figures are for design review.

## Page ownership

| Route | What the screen does |
| --- | --- |
| `/` | Tonight gives the number of clear gaps with the rested team at home, explains each matchup, and opens any night from the date picker or a `?date=YYYY-MM-DD` link. |
| `/game` | The matchup reached by `?id=` and `date=` shows who is more rested and why, the record against home court, each team's week and its recent games. |
| `/teams` | One team's season (`?team=&season=`), from its next game through the season strip (one row, one slider) and a closer look at ten days. |
| `/league` | The schedule ranking, season strips, travel and time zones, crowded days, and the season so far against home court. `?season=` selects a season and `#so-far` opens the results section. |
| `/history` | Does rest matter? The rest-gap comparisons keep their venue baselines and sample sizes. `#home-court` opens the home win-rate history. |
| `/studies` | Five questions with one finding and its sample size. Each tile opens its study. |
| `/shooting` | Career and player shooting splits with rest, current-season coverage and optional technical details. Share a player at `?player=<id>`. |
| `/shot-value` | Where shots came from and what they were worth, by zone or location, with a Difference view. Pick seasons with `a` and `b` and compare on one scale. |
| `/playoffs` | Completed series grouped by the two teams' preceding round lengths. The comparison uses a series-weighted home-court baseline. |
| `/availability` | Absences groups the historical margin effects, how often each team played without its best player, and the comparisons above and below that split. |
| `/officiating` | NBA Last Two Minute errors by season, team and game, with the original assessments and source links. `season`, `team` and `game` make a view shareable. |
| `/behind-the-data` | How it's measured, the win-total and referee archive checks, and ten articles with their sources and limits. |
| `/data-status` | Dataset coverage, freshness, and database reachability. Each status has its own source. |
| `/about` | The project, the engineering walkthrough at `#how-it-was-built`, and the privacy notice at `#privacy`. |

The canonical routes are in [the Playwright fixture](../e2e/fixtures/routes.ts). [Next.js configuration](../next.config.ts) keeps old URLs working through 307s. The redirect tests check the whole query, including repeated keys and blank values, and the intended section fragment.

## Shell and reading order

[The root layout](../src/app/layout.tsx) owns the skip link, header, `main` gutter, footer and first-paint theme. [Shell navigation](../src/lib/shell-nav.ts) owns tab matching and the Find pages. The five tabs are Tonight, Teams, League, Does rest matter? (History on narrow screens), and Studies. The Menu button takes their place when there is insufficient room. Game belongs to Tonight, and each study keeps Studies active. Find opens by button, `⌘K`, `Ctrl+K` or `/` and loads the search index on demand. Escape closes an overlay and returns focus to its opener. A navigation moves focus into the destination.

The answer is the page's single `h1`, visible on a 390 × 844 viewport. Put a short reading of each chart or table before it and keep any count, unit and baseline beside the figure. Use closed details for intervals and supporting tables when the first answer can stand on its own. Topic links lead from studies to the relevant methods. Error and empty views should explain what happened and give a usable next action.

## Shared styles and components

- [`shell.css`](../src/app/shell.css) defines the layout gutter, fonts, colors, controls and focus treatment. Light is white and dark has its own palette. Both themes work on every route. The theme follows the device until the footer control pins it. Geist carries text and Geist Mono carries figures, with tabular numerals. Cap a Geist text measure with `calc(62 * var(--ch))`, not `62ch`: `ch` follows the font being drawn, so the measure changes when Geist replaces its fallback. Serif rules set `--ch: 1ch`. The fallback face, `Geist Fallback`, is declared in `shell.css` with a measured width.
- [`publication.css`](../src/app/publication.css) applies the approved editorial hierarchy, selected matchup, team detail window, linked league ranking, model comparison and article contents. Keep heading and court geometry stable when the data changes. See D-185 for the palette and team identity policy.
- [`nights.css`](../src/app/nights.css) styles the answer screens and their shared charts. Reuse `.fc-lede`, `.fc-stbl`, `details.fc-more`, `.fc-caveat` and `.fc-link-row`. Modifiers on one element use a compound selector such as `.fc-night.fc-study`.
- Use the shared [game parts](../src/components/nights/game-parts.tsx) for `OfBars`, the [strip](../src/components/nights/strip.tsx) for a game's recent days, and [study charts](../src/components/studies/charts.tsx) for `StripKey` and the waffle. Space, marks, text and shape carry meaning together. Teal and orange-red indicate the rested and tired sides of a called gap. Shot value uses its own comparison colors.
- Time reads from left to right across a week, season, day-of-season or multi-season strip. Home and away read "vs" and "at". The strip uses one mark per time unit and an end ring for the current state where relevant. Use tables for exact comparisons and a half court for locations. Give wide semantic tables a named, keyboard-scrollable region so the page stays within the viewport.
- Keep targets at least 44 × 44 CSS px. Use visible focus, honor reduced motion, and check 320 px at 200% text. Use `.fc-nb` around season labels and let groups of labels or controls wrap. A chart has a textual reading and must remain intelligible in both themes. Navigation and the answer work with reduced motion and without View Transitions.

## Data and state

Share a view through the route's query and use stable source ids. Read league dates through [`nba-season.ts`](../src/lib/nba-season.ts) in America/New_York. Keep game publication and rest definitions in their shared helpers, including `publishableGames()`, `isCalledSide()` and `restEdgeSize()`. The Tonight count is the home's called games at the clear-gap threshold. A single matchup can show its final score without tagging its result as won or lost by the rested side.

Every displayed rate carries `data-fc-rate` and its count in `data-fc-n`. Compare it with the relevant home or visiting baseline, or the published chance baseline for a per-official figure. A missing measurement shows “—” with the accessible label “Not measured” and `data-fc-missing`. Use `of100` for the rounded per-100 display and `signedNumber` for signed differences. Preserve the precision of source data for calculations.

When a picker changes what Teams shows, keep the previous team or season on screen under its own labels, with `aria-busy` on the screen and a `role="status"` line, until the new data arrives. A failed replacement shows the error, not the previous data.

Use [`api-route.ts`](../src/lib/api-route.ts) for `{ data, error }` envelopes and [`MessageCard`](../src/components/ui/message-card.tsx) with `errMsg` for recoverable failures. Keep publication data separate from database connectivity. See [API](API.md), [data pipeline](DATA_PIPELINE.md) and [generated artifacts](GENERATED_ARTIFACTS.md) for ownership.

## Verify a change

Run `scripts/check.sh --fast` while working and `scripts/check.sh` for the branch gate. The gate includes the built-app fixture smoke on desktop and a reduced-motion phone. The database-backed tests add the actual screens, query and history flows, first-screen answers, accessibility, layout and product truths. Follow [Adding a surface](ADDING_A_SURFACE.md) and [Testing and CI/CD](TESTING_AND_CICD.md).
