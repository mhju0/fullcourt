# Frontend

The application uses Next.js App Router, React, Tailwind, Base UI, Recharts, and SWR.
Dependency versions live in `package.json` and `pnpm-lock.yaml`. The shared visual direction is
[Brand grammar](design/BRAND_GRAMMAR.md); owner decisions are in the [design record](design/fullcourt-decision-record.md).

## Page ownership

| Route | Main question and presentation |
| --- | --- |
| `/` | Tonight (ADR 0017, D-169): the night in one line ("N clear rest gaps tonight with the rested team at home"), a card per called game with both teams' 10-day strips and the history line against home court, the other games as rows, the night picker with per-night counts ("—" when unmeasured, a dashed line when projected), and "Big gaps coming up"; any night by `?date=` |
| `/game` | One game (`?id=&date=&team=`): who is more rested and why, both strips, what history says against home court with counts, each team's week in full and its last 5 results |
| `/teams` | Team (ADR 0017, D-170): one team's season from its side. The next game in one line (the called team in the accent), then the whole season on one strip: an overview to scrub, then every game on the line, a mark above for more rest and below for less, teal or orange only for the board's mark (`restEdgeSize`), `@` away, `*` at a neutral site, CUP for a pending Cup pair, NEXT, today marked ("Today, no game" on an off day). A tap reads the game in words (a final as a neutral score, never won or lost) and links it to `/game?id=&date=&team=`. Team and season selects and all 30 teams; the record by rest at home and on the road against what any home team and any visitor win, with counts and "—" for none; the schedule rank from League. `?team=` and `?season=` |
| `/league` | League (ADR 0017, D-171): one season. The friendliest and toughest schedules in one line, all 30 schedules ranked on their season strips, travel, time zones, worth and two records per team read against home court (sortable, each team opening its breakdown), the crowded days, and the season so far against home court. A season whose results are not published shows its ranking and holds the rest |
| `/studies` | More studies: five question tiles, each opening its study (`/explore` redirects here) |
| `/history` | Does rest matter? (ADR 0017, D-172): the answer in one line, then 100 home games with a big gap as dots against any home team, the plain-verdict ladder (the rested team at home gap by gap against any home team from the live backtest; rested visitors as their own hollow group and by era from `ml/rest_split_facts.json`), home court season by season from 0 with the season so far hollow, and the exact figures. 95% intervals sit behind "How sure is each row?" and "Show the likely ranges" |
| `/shooting` | Shooting by rest: career list against luck with URL filters, and one page per player at `?player=<id>` (D-167, D-173); "—" under 20 shots, better/worse only past twice the stored error |
| `/shot-value` | Shot value (ADR 0017, D-174): where shots came from and what each spot is worth. The answer in one line, then one half court in one-foot squares (size is attempts, color is value) for the zone average, the location model or their difference; a second season side by side on one color scale (one at a time on a phone, A/B); zone chips with a readout; the same figures as a zone table with counts and "—" where no model covers a season. `?model=&a=&b=`; `/shot-quality` redirects here and its `season`, `mode` and `model` still read |
| `/availability` | Absences (ADR 0017, D-175): a missing best player in points of final margin, next to home court and the schedule on one axis from 0, each signed by the way it moves the margin; how often it happens with its counts; one mark per season with unmeasured seasons kept as gaps, and each season's share with its team-games behind a disclosure; schedule effects with and without absences. A finished study, not a live injury feed |
| `/playoffs` | Playoffs (ADR 0017, change 2; D-175): rounds 2 on, how home-court teams did by how long each side's last series ran, every rate against the series-weighted baseline with its series count; the four combinations, days off before Game 1, and the close-matchup check. History only: no bracket, picks, chances or right-or-wrong marks, and no season control (old `?season=` links land on the study) |
| `/officiating` | NBA Last Two Minute reports by season, team and game, with crew, grades, source verdicts and video |
| `/about` | Product purpose, author and engineering walkthrough entry |
| `/about#how-it-was-built` | Problem, data flow, implementation tradeoffs, verification and limits |
| `/about#privacy` | What a visit records, the four outside services that receive a request, the non-affiliation notice and the contact address |
| `/behind-the-data/*` | Seven-topic overview; ten method articles with visible scope limits, compact topic/contents disclosures and expandable evidence |
| `/behind-the-data/referees#archive` | Earlier referee research and its historical table |

`/referees` redirects to `/officiating`; `/upcoming` and `/games` redirect to `/`; `/games/team` redirects to `/teams` with its `team` and `season`. `/schedule` redirects to `/league` and `/season` to `/league#so-far`, and `/analysis` to `/history` and `/home-court` to `/history#home-court`, all with their query. They remain for
existing links. No active page uses the retired OTHER menu or onboarding dialog.

## Shell and navigation

`src/app/layout.tsx` owns the 2.0 shell (ADR 0017): the header, the main landmark and the
footer. `src/lib/shell-nav.ts` defines the five tabs (Tonight, Teams, League, Does rest matter?,
Studies) on every width; a menu replaces them when the width or the text size leaves no room,
and there is no phone bottom bar. Find (button, ⌘K, Ctrl K or /) searches teams, players
(`public/data/player-search.json`, keyed by player id) and pages. Light and dark themes follow
the device until the footer pins one (`fc-theme` in localStorage), set before first paint.

Explore uses seven equal-height navigation tiles in two columns from 640px. Below 640px,
its approved compact-card variant uses one content-height column, a 10px gap, 8px radius,
14px vertical padding, 18px titles, 15px descriptions and 13px actions. The 18px arrow is
unboxed; category spacing is 8px and the card has no drop shadow. The mobile introduction
is one sentence, and four longer questions have concise mobile descriptions. Desktop copy
and composition remain unchanged. This exception is opt-in and does not change other tiles.
`StudyLink` supplies a full-surface link with a visible arrow, descriptive action, and immediate
interaction feedback. Each tile uses the same category, question, and action structure; numerical findings stay on the destination page. Research and archive links remain compact. This pattern is for choosing
a destination; tables retain their existing density. See D-63 and D-134 for the owner selections.

Standard study pages pair `PageHeader` and the compact `MethodLink` in `.page-intro`.
Games and Shooting use a 24px entry gap so the first complete row fits the first phone screen.
About and the engineering walkthrough share `reading.module.css`: numbered chapters, a lead
sentence on an accent rule, tinted notes, labelled Problem / Built / Tradeoff rows and study cards.
The walkthrough adds `ReadingRail`, a sticky section list from 1024px that marks the section being
read. A method article's topic list opens over the page and closes on Escape or an outside press.
The footer exposes How it's measured, Data status, About, How it was built, Privacy, Source, Report an error and the theme switch.

Use `PageHeader`, `MethodLink`, `SeasonSelector`, `DataTable`, `StatTile`, `StatFigure`, and
`MessageCard` where their contracts fit. The homepage and Officiating have approved presentation
exceptions. See [Adding a surface](ADDING_A_SURFACE.md) and its source tests before extending them.

## State and data

Games shows a small, muted regular-season `(W–L)` beside each team name. These are records
entering the matchup; upcoming games use completed results available now. Missing record
fields in older cached responses render no record. The current game's stored OT count formats
the final status as `FINAL`, `FINAL/OT`, or `FINAL/2OT` and is included in the row's spoken name.

Cup-dependent estimates render `TBD` with one quiet inline explanation, while confirmed
fixtures, times, scores, records and a known opponent's fatigue remain visible. Pending sides
have no flags or fatigue narrative; their paired rest comparison has no directional colour or
edge badge. A slate containing pending estimates keeps its actual game count but withholds
both aggregate rest metrics. These rules also cover By Team and the game detail modal (D-146).

Games steps one day at a time at every width (`DAY_SHIFTED`); on a phone the Sunday-to-Saturday
strip follows the selected date, so a step past Saturday shows the next week (D-78 amendment). Exact four-night and six-night counts use
prior games, played or still scheduled, plus the selected game (D-82). ALT means the team is playing at a high-altitude arena away from home (the visitor, or both sides at a neutral site); the ALT TRIP carryover flag was removed with its term (D-100).

Team carries the two-week calendar of D-164 on its season strip: the opponent code with `@` for an away game and `*` for a neutral site, the site named in the readout, days off, back-to-back and four-in-six from the season list the screen already loaded (`buildTeamCalendar`), today marked and "Today, no game" on an off day. A pending Cup fixture keeps its opponent and states no rest. Arriving from a 10-day strip's team link, the season grows out of it (D-170).

Games shares `season`, `date`, and expanded `game`; an old `view` parameter is ignored. Explicit historical selection wins
over offseason defaults. Invalid dates fall back; valid no-game dates remain selected. A date
change clears the previous expanded game. Upcoming seasons are offered only when schedule data
is available.

Games / Season Report / Schedule Edge preserve valid season context across navigation, with a
visible fallback on unsupported seasons. Shooting shares year, search, team, position, attempt
floor, uncertainty, sort, and player expansion. Officiating shares season, team, category, and game.
Reload and Back/Forward restore the view. Query controls read committed router search parameters
(`useSeasonUrl.ts`); synchronous competing URL snapshots caused a production history race. The
one exception is the hook's own write: Next commits a `pushState` in a later transition, so the
URL a control just wrote is shown until the route moves or the address bar leaves it. Without it
a changed select snapped back for a few hundred milliseconds (`shooting.spec.ts`, "same tick").

No account, localStorage preference, or first-visit tracking is required. Cache refresh errors keep
usable data visible with an error label. Loading, unavailable data, zero, and empty filters remain
distinct. Report files load on expansion and expose retry/source links on failure.

## Visual and mobile rules

Geist carries prose; Geist Mono and tabular numerals carry values. Use tokens from
`src/lib/terminal-styles.ts` and `globals.css`. Explanation text is 15px; shared filters use 16px text and a 44px minimum height at all
viewport sizes. Analysis filters use equal-width columns. Season Report separates its result
and interpretation with contrasting surfaces and a responsive divider. Short structural labels may use compact uppercase mono. Hairline dividers
and section spacing provide hierarchy without a card around every paragraph. Where a page is
several unlike blocks of text, each block is one bordered unit with its title in a tinted band
(D-79): `.fc-report-section` on Season Report and Home Court, and each play in an open
Officiating report. A table inside such a block has a 2px header rule and alternate-row tint;
a caveat that must be read with a table sits in `.fc-report-note`. `--term-border` and
`--term-hairline` are dark enough to show on the page ground; do not lighten them.

The app has a light and a dark theme (ADR 0017): tokens in `src/app/shell.css`, the old
`--term-*` slots aliased onto them in dark until each screen is rebuilt. Fatigue/rest semantics retain their existing
palette. Better or worse than a baseline reads one shared green/red pair (D-140): `--term-better` /
`--term-worse` for fills, the `-text` pair for small text, and the six-step `--term-better-N` /
`--term-worse-N` cell ramp with `--term-diff-neutral`. Shooting difference cells, Model Results
baseline bars and the Season Report gap scale all use it. Shooting shades on fixed bands (1, 2.5, 4, 6, 8, 12
eFG points) under one stripe, prints the number on a white plate, and stays grey until both rest groups
have 50 shots (`gapShade`, D-141). Officiating uses
blue for missed calls and gray for incorrect whistles, with direct text labels. Color never
replaces the number, sign, category, or uncertainty text.

Line breaks (2026-10-16 audit). `globals.css` sets `text-wrap: pretty` on running text (`p`,
`li`, `dd`, `td`, `figcaption`) and `balance` on headings, `th` and `summary`, so a last line
does not hold one word or a lone arrow. Chrome breaks after a hyphen that precedes a digit, so a
season, an ISO date or a "3-in-4" needs `nowrap`; an operator needs a no-break space to the
operand after it. `keepTogether()` (`src/components/ui/keep-together.tsx`) does both for string
children; `Prose`, `Note`, `LimitList`, `DataTable` headers and the Data Status values already
apply it. Elsewhere, write a number and its unit with U+00A0 (`61.2 pp`), keep a season
column `nowrap`, and keep a table header to two lines on a phone. Under 360px every `.fc-table`
cell drops to 4px side padding, so a four-column table does not scroll for a few pixels of
whitespace (D-157).

Behind the Data method pages (2026-10-21). A `Formula` line is at most 38 characters, the most
12px Geist Mono fits at 375px; break a long expression across aligned lines instead of letting
it scroll. `behind-the-data-formula-width.test.ts` renders every method page and enforces it.
A method table keeps its rate and baseline columns on a phone: no `minWidth`, at most four
columns, and a row's sample count goes under its label rather than in its own column. Where the
data has wins, the count is "W / G" under the rate instead (D-143, D-144). An ablation table may keep separate counts when they are the quantities being compared. A list of named
inputs with long explanations is a list, not a table. `Subhead` groups a long section and `Term`
pairs one named term with its formula (`src/components/behind-the-data-parts.tsx`).

Games exposes Season → Month → Date selection, and none of it scrolls sideways (D-78). From `sm`
the month buttons and date chips wrap, so a whole month shows at once. Both are the same 60×48 box
(`PICKER_BOX`), so each month sits exactly over a date chip. From `sm` the previous/next day arrows sit at the
right of the DATE label's line, clear of its rule, so they never move; the selected date's long
form is in the Matchups heading (D-99). BY DATE / BY TEAM tabs (`GamesViewTabs`) sit under the
header on both Games views and carry the season across; below `sm` the method link moves to the
right of that row, so the first matchup clears the phone dock at 390×844. Below `sm` the page shows
one Sunday-to-Saturday week of seven 44px cells, with days that have no games at a count of 0;
the Calendar button opens the month buttons and a month grid, and a pick there closes the panel
and returns focus to the button. The three slate measures are one line above the matchups
at every width, and Edges Ahead follows the list. There is no Skim/Deep Dive toggle and no
side rail (D-79): from `sm` the matchup table always carries the fatigue and
gap-size columns at the full content width, and narrower desktop/tablet tables scroll in a
keyboard-focusable region. The header row reserves the same 3px accent edge as a row, so each label starts or ends where its cells do; a unit goes in parentheses. There is no days-rest column (D-95); days rest is in the expansion. FATIGUE SCORE takes no range: the score has a floor of 0 and no ceiling, and the bar is full at 10. The score leads its cell, on the label's left rail, with the bar after it. The rest advantage figure reads team, gap, ADVANTAGE ("PHI 4.0 ADVANTAGE"); an even game reads EVEN and its gap. Every fatigue score and rest gap on the site prints at one decimal, cut rather than rounded (`cutToTenths`, D-98): 2.96 prints 2.9, so a figure is never on the other side of a line from its label. Comparisons still read the two-decimal value (D-87). The host line carries HOME, or the city at a neutral site, where the model scores the host as a road team; its expansion reads HOST · city. The last column, EDGE, is blank except on a game where the rested team is at home, off a neutral site, by 3 or more: it carries an outlined MEDIUM REST EDGE badge from 3 to 5 or a filled LARGE REST EDGE badge at 5+, and the row takes the accent edge (`restEdgeSize`, D-96, D-101). A small gap (0.5–3) is home court and earns no mark. The slate summary's 3+ REST EDGES tile counts the marked games and carries the note AT HOME beside its figure (`SummaryItem.note`, D-108). The column's 160px minimum holds the wider badge beside the chevron. The heading row reads Matchups, the game count, and "Checked" with the time the view arrived, in ET like the tip times (`formatEasternTipTime`), beside a 32px outline refresh button in a 44px target (named Refresh view, or Try again after a failure; `aria-disabled` while refreshing). Under the heading, a closed "How to read the board" toggle (`BoardGuide`) explains the fatigue score and its flags, the rest advantage, and both badges with each size's rate read live from `/api/analysis` (`restEdgeRates`); on a phone it sits after the list so the first game stays above the fold. Its rate is quoted without the venue baseline by owner decision (D-96). Flag chips are scoped per team, host included, and a line shows as many as fit its fixed strip (`inlineFlags`, at most four) before a +N count. Every game row is one height: the schedule sentence sits in the expansion, a projected gap carries no mark on the board (the owner judged the note clutter, 2026-10-16), and an upcoming game shows its tip time with no status label. No in-game score is shown: once the tip time passes a row reads LIVE over its tip time for three hours, then PENDING until the score is stored and FINAL sits over it (`gamePhase`, D-81), all on the table's one clock (`useNow`). The top line of the cell is always the state and the bottom line the data. LIVE is a label with a still dot and no row tint, so the accent edge stays the one accent, and the row button's name carries the state and score (`spokenGameState`) because a button's name replaces its contents for a screen reader. The board opens on the game day until 6 AM ET (`slateDateKey`). Matchups are ordered by tip-off time, then by the source event id
(`slateOrder()` in `src/lib/db/slate-order.ts`). Season selectors share one labeled component across studies.
Mobile Games shows teams, status, and rest advantage without sideways scrolling; the other
columns are under each row's expansion. A Games team line shows the city only where the team
column is at least 248px, so the city never shortens the team's name; under 203px the line's
gaps tighten and the record and HOME stay (D-157). Shooting keeps
identity, both splits, and samples available in compact rows. Its difference heading is one line from 701px (a 210px column) and wraps on a phone inside the same header height; the player column is never narrower than 136px (D-157). Shooting keeps a short "With rest" definition and the shade scale visible; rest definitions, uncertainty
explanation and coverage expand on demand. Officiating initially offers the common call types
plus an All call types control, and always includes a selected rare category. Its filter row centers the chips, the All call types button and the
team select on one line, and the select fills the row on a phone. Advanced filters and secondary
tables use native disclosures. The Schedule Edge fatigue chart is the whole league by week:
dated axis, a readout for the selected week with Previous/Next buttons, and lighter bars for
weeks well below the median. Wide detail tables retain sticky identity columns. Every
`DataTable` and the matchup table scroll inside `ScrollCue`
(`src/components/ui/scroll-cue.tsx`): the edge that hides content fades, a hint line follows a
table while it is wider than its box, and touch screens get no scrollbar. A new sideways
scroller uses `ScrollCue` rather than a bare `overflow-x-auto`, with `data-pinned` when its
first column is sticky so the start edge never fades over it. The Home Court season table and
Officiating's season strip and call-type row use it too; the season strip stretches its
columns so a whole number fills the width, since it opens scrolled to the newest season and a
half-cut column misread its figure (89.9% as "9.9%"). Schedule Edge's full breakdown
drops its rank and bar columns below `lg` and the team name below `sm`, since the chart above
it already draws them; it fits a tablet without scrolling. Officiating
chips scroll horizontally; expanded reports fill the row width. All interactive targets and
focus states follow the accessibility contracts, including reduced motion.

## Motion

Repeated controls and record expansions are immediate. Keyboard navigation and same-path
navigation bypass the route cross-fade. Reduced motion suppresses movement while retaining
static feedback. The homepage has one 450ms CSS hero entrance and one 500ms draw on the two
finding bars; the remaining content is visible without scroll reveals. Figures never count up.
No GSAP runtime or animation library is used. Chart readouts and fatigue fills update
immediately. Threshold drills scroll smoothly in normal mode and instantly under reduced
motion. Games date chips and day/week arrows reuse the shared button feedback below; the
Schedule column-guide chevron retains its 200ms rotation only in normal mode.

Hover and press feedback is separate from motion moments. `.fc-control-button` shows an inset
ring on hover and scales to 0.97 while pressed; `.fc-sort` headers and `.fc-text-link` underline;
`.fc-table` rows tint. These rules use `box-shadow` and `transform` because several controls set
colors inline, which outranks a hover class. Keep comments in that block to plain words:
a comment containing backticks, an apostrophe and `#` caused the build to drop the block.

The existing route transition, homepage navigation retraction, live-score feedback, and their
exceptions are governed by `src/lib/route-transition.ts`, `globals.css`, the component modules,
and [ADR 0010](adr/0010-the-ui-redesign-was-decided-at-the-bench.md), as amended by the design
record. A page that writes its own URL after load asks `isLeavingPage()` first: a history
write from the page being left cancels a navigation that has not committed yet. Do not add decorative or per-row entry animation during routine maintenance.

## Verification and screenshots

`e2e/` covers mobile layout, keyboard behavior, URL/history, source/error states, motion, and axe
scans. `src/app/__tests__/page-contract.test.ts` guards route inventories and design conventions.
Run the checks for changed behavior; automation does not claim physical-device or screen-reader
validation. [UI/UX checklist](UIUX_CHECKLIST.md) lists the remaining manual checks.

`node scripts/screenshots.mjs` updates the README captures and their manifest from a running,
populated application. The generator waits for actual content and fails on missing anchors.
See [Testing and CI/CD](TESTING_AND_CICD.md) for release steps.


## Methodology reading controls

The shared method shell is server-rendered. Native disclosures work without JavaScript;
optional client controls expand or collapse technical sections. Existing section IDs remain
stable when visible headings change. Hash navigation opens the linked evidence, and printing
temporarily opens every technical disclosure before restoring the reading state. Related links
return to the relevant study or coverage page. Definition tables scroll within their own
keyboard-focusable region on narrow screens. The overview retains four qualified null findings
and compact archive links; technical tables and generated analytics retain their existing data.

[Verified] The homepage full-bleed width uses `50cqw` from a query container scoped to `#main:has(.home)` in `src/components/home.module.css`. It measures available content width with classic scrollbars; other routes retain normal containment. `e2e/home.spec.ts` covers auto/stable gutters at 390/1440px.


## Closeout interaction safeguards (2026-10-18)

Calendar dates and the selected Games slate have independent request generations and loading
states. A valid explicit date can show its slate while calendar counts remain pending; no empty
month or zero-count calendar is inferred from that pending request. A calendar failure has one
application error card and a dates-only retry that preserves the loaded slate.

Model Results retains one shared page heading and one live loading status during both lazy
chunk and API loading. Decorative skeletons are hidden from announcements. Its recent-game
modal uses native list items containing buttons and 44px control targets. Calendar controls
wrap at narrow widths; Home's definition-list figures wrap with enlarged text. Computed-font
stress simulation does not establish native zoom or real-device behavior.

Explicit postponed/cancelled game states override the clock on board/team/detail labels and
accessible names. They show neither a score nor a workload/storyline claim. Future fatigue
may temporarily be unavailable during transactional invalidation and recovery; it remains
missing rather than becoming a fabricated zero. [Lifecycle contract](GAME_STATUS_LIFECYCLE.md).

## Season-data guides

`SeasonDataGuide` uses shared 15px body type and 44px link targets. Each module opens
when its own validated observations exist; no all-teams-ten-finals gate or expected release
date controls descriptive data. Empty cohorts, pending source publication, failed collection
and an unavailable model are distinct states. Raw rates keep numerator/denominator; n=0 is
unavailable. Wilson intervals and exact weighted eFG moments replace assumptions that relied
on a hidden sample floor. See [publication policy](EARLY_SEASON_PUBLICATION.md).

Static/pipeline-driven studies retain their latest published coverage. Schedule Edge is
available as a provisional outlook before results. Absences remains a retrospective.
Expected Shot Value opens on the current display season, showing the existing missing-data
guide rather than automatically selecting the latest historical grid. Explicit season and map
selections remain shareable. Technical publication failures belong on Data Status, while the
chart retains unavailable-data/model states and actual request errors (D-148).
Visible publication timestamps use Eastern date and minute precision with an ET label;
date-only metadata stays a date without an invented refresh time.
The homepage's period follows the finding explanation. Games keeps its compact wrapping
strip under “Upcoming large rest edges,” with readable title/body tokens and rested-home
5+ chronological selection (D-115/D-116).


### Chart inspection (D-142, v1.2.6)

Charts are inspected on the chart itself, and the values print in a fixed readout panel
beside it. No chart uses a floating tooltip. Each inspectable chart has a focusable frame with a visible help line (`aria-describedby`). Recharts'
`accessibilityLayer` is turned off so the frame owns the keyboard.

- Series (Home Court, Model Results trend and eras, Availability):
  hover with a mouse or tap to pick; with the frame focused, ← → move one item and Home/End
  jump to the ends (`inspectionStep`, src/lib/chart-inspection.ts). A pointer pick is
  computed from `.recharts-cartesian-grid` geometry (`plotIndexAt`, src/hooks/useChartInspection.ts),
  because Recharts' own active index trails the click by one frame.
- Schedule Edge opens its daily fatigue timeline on the last measured slate of the selected season.
  Pan to inspect the calendar, select measured points, or use the day and viewport controls.
  Home/End stay within the season. Verified All-Star gaps have an inline button that reveals the dates.
- Long season series (Home Court, Availability) include individual season lookup.
  The gap-size chart has three group buttons and Browse.
- Shot maps: hover or tap picks the nearest location; the four arrow keys move to the nearest
  location on that side of the court (`courtNeighbour`). There is no location slider.

Charts are allowed to differ beyond this contract. The default selection is per chart: the
latest plotted season, the peak week, the latest era, or no selection on the gap-size chart.

### Counts and rates in tables (D-143, v1.2.7)

A table that pairs a rate with its count writes the rate first and the count as
"wins / games", with spaces around the slash and thousands separators (`679 / 1,225`).

- Where readers sort by either number (Shooting), the rate and the count get separate
  columns under one group header.
- Elsewhere (Season Report team records, Home Court season data) they share one cell: the rate
  on top, the count under it in muted type. The header reads "win % · W / G". Under 640px the
  Season Report table shortens its headers and moves that key to one line above the table (D-156).
- A rate with no games is a dash, never a word in the cell. One muted line under the table
  says what the dash means, and it appears only when a dash does.
- Header case follows the table: `DataTable` stays uppercase, and the hand-built Season Report
  and Home Court tables stay in sentence case.

### Method tables (D-144, v1.2.9)

- The Behind the Data tables whose data has wins follow D-143: Rest Advantage's three rest
  tables and the Schedule Edge market check write the rate with `W / G` (overs / team-seasons)
  beneath it. Playoff and Time Zones tables have no win counts and keep "N series" or
  "N games" under the row label.
- A clear better/worse comparison takes the D-140 pair through `deviationText`
  (`src/lib/deviation-color.ts`, shared with Model Results): the Rest Advantage gap columns,
  the Playoff calibration verdict, and the model's round-split accuracy against the
  home-court rule. A thin sample stays muted rather than coloured. ValueGrid tiles stay blue.
- `method-table-rules.test.ts` renders the pages and checks both rules.

### Readable comparisons (D-119, v1.0.2)

Home-court history inspects seasons directly through hover, tap or keyboard, with an
"Inspect season" menu beside it (D-133). The optional large-gap series and stacked
same-season readout stay. Model Results plots annual home rates beside a dashed,
game-weighted five-completed-consecutive-season average. Its short caption links
to a native calculation disclosure; missing and incomplete windows are not joined.
Playoffs shows the earlier-history Model pick first, with the known-results fit in
separate native details; primary verdicts never fall back to that retrospective fit.
Season Report retains its four-column team table and adds a league-centered color
key, direct comparison labels and a rest/venue caveat. Gaps round once from counts.
