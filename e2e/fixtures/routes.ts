/**
 * Every route the shell specs walk (shell, answer-first, accessibility, layout, truths), and the
 * checks each route is known to fail until its screen is rebuilt.
 *
 * The 2.0 redesign lands one screen per PR (docs/redesign/PR_PLAN.md, PRs 5 to 13). The five
 * specs run on every route from PR 4 on; a screen that predates the redesign may still fail one,
 * so it is listed here with the reason. A known failure is checked the other way round: the test
 * passes while the route still fails, and fails once the route is fixed, so the entry cannot
 * outlive its reason. Each screen's PR deletes its own entries.
 *
 * `src/app/__tests__/page-contract.test.ts` fails when a page exists that is not listed here.
 */

export type Check =
  /** truths.spec: no win probability, pick, odds or betting words. */
  | "no-forecast-words"
  /** answer-first.spec: the h1 is whole on the first 390×844 screen. */
  | "answer-first"
  /** accessibility.spec: axe finds nothing serious, light theme. */
  | "axe-light"
  /** accessibility.spec: axe finds nothing serious, dark theme. */
  | "axe-dark"
  /** accessibility.spec: every control is at least 44×44 CSS px. */
  | "targets"
  /** accessibility.spec: at 320 px with 200% text nothing scrolls sideways. */
  | "reflow-200"
  /** layout.spec: no element clips its own text. */
  | "no-clipped-text"
  /** layout.spec: no figure, date or unit breaks across lines, at any width. */
  | "figures-whole"
  /** layout.spec: the same, where it breaks only at 320 px. */
  | "figures-whole-320"

export interface Route {
  path: string
  /** The shell tab this route sits under, or null for reference pages. */
  tab: "Tonight" | "Teams" | "League" | "History" | "Studies" | null
  /** Known failures, each with its reason, until the screen's own redesign PR. */
  known?: Partial<Record<Check, string>>
}

export const ROUTES: readonly Route[] = [
  { path: "/", tab: "Tonight" },
  {
    path: "/games",
    tab: "Tonight",
    known: {
      "axe-light": "the upcoming-edge rows have a visible label that is not part of its accessible name (WCAG 2.5.3); Tonight (PR 5) replaces them",
      "axe-dark": "the upcoming-edge rows have a visible label that is not part of its accessible name (WCAG 2.5.3), and the date strip's border text misses contrast on the interim dark aliases; Tonight (PR 5) replaces both",
      "reflow-200": "the old season select is wider than 320 px at 200% text; the 2.0 season control replaces it in PR 5",
    },
  },
  {
    path: "/games/team",
    tab: "Teams",
    known: {
      "no-forecast-words": "its lede says the gap is \"not a win probability\"; the Team screen (PR 6) drops the phrase",
      "reflow-200": "the old season select is wider than 320 px at 200% text; the 2.0 season control replaces it in PR 6",
    },
  },
  {
    path: "/schedule",
    tab: "League",
    known: {
      "axe-light": "the team links in the ranking have a visible label that is not part of its accessible name (WCAG 2.5.3); League (PR 7) replaces them",
      "axe-dark": "the team links in the ranking have a visible label that is not part of its accessible name (WCAG 2.5.3); League (PR 7) replaces them",
      "targets": "the team abbreviations are 40 px wide and the per-team links 22 px; League (PR 7) replaces the ranking",
    },
  },
  {
    path: "/season",
    tab: "League",
    known: {
      "axe-dark": "the edge-conversion rows miss contrast on the interim dark aliases; League (PR 7) replaces the table",
      "reflow-200": "the old season select is wider than 320 px at 200% text; the 2.0 season control replaces it in PR 7",
    },
  },
  {
    path: "/analysis",
    tab: "History",
    known: {
      "axe-light": "the claim rows have a visible label that is not part of its accessible name (WCAG 2.5.3); History (PR 8) replaces them",
      "axe-dark": "the claim rows have a visible label that is not part of its accessible name (WCAG 2.5.3); History (PR 8) replaces them",
      "reflow-200": "the claim pager (\"1 / 14\") does not wrap at 200% text; History (PR 8) replaces it",
      "figures-whole": "the pager strands \"/\" from its count; History (PR 8) replaces it",
    },
  },
  {
    path: "/home-court",
    tab: "History",
    known: {
      "targets": "the season checkbox is 18 px square; History (PR 8) takes this page over",
      "figures-whole-320": "a date (2026-12-06) splits at its hyphen; History (PR 8) takes this page over",
    },
  },
  { path: "/explore", tab: "Studies" },
  {
    path: "/shooting",
    tab: "Studies",
    known: {
      "axe-light": "the player-name cells have a visible label that is not part of its accessible name (WCAG 2.5.3); the player screen (PR 9) replaces them",
      "axe-dark": "the player-name cells have a visible label that is not part of its accessible name (WCAG 2.5.3); the player screen (PR 9) replaces them",
      "targets": "the filter checkboxes are 13 px wide and the name link 21 px tall; the player screen (PR 9) replaces them",
      "figures-whole-320": "a season (2019-20) splits at its hyphen; the player screen (PR 9) replaces the table",
    },
  },
  {
    path: "/shot-quality",
    tab: "Studies",
    known: {
      "reflow-200": "the old season select is wider than 320 px at 200% text; the 2.0 season control replaces it in PR 10",
    },
  },
  {
    path: "/playoffs",
    tab: "Studies",
    known: {
      "no-forecast-words": "the bracket still shows series picks (\"Model pick:\"); PR 11 removes them (change 2)",
      "axe-light": "the series buttons have a visible label that is not part of its accessible name (WCAG 2.5.3); PR 11 rebuilds the bracket",
      "axe-dark": "the series buttons have a visible label that is not part of its accessible name (WCAG 2.5.3); PR 11 rebuilds the bracket",
      "reflow-200": "the old season select is wider than 320 px at 200% text; the 2.0 season control replaces it in PR 11",
    },
  },
  { path: "/availability", tab: "Studies" },
  {
    path: "/officiating",
    tab: "Studies",
    known: {
      "axe-dark": "the bar captions' blue misses contrast on the interim dark aliases; Officiating (PR 12) restyles them",
    },
  },
  { path: "/behind-the-data", tab: null },
  { path: "/behind-the-data/rest-advantage", tab: null },
  { path: "/behind-the-data/schedule-edge", tab: null },
  { path: "/behind-the-data/time-zones", tab: null },
  { path: "/behind-the-data/player-shooting", tab: null },
  { path: "/behind-the-data/shot-value", tab: null },
  { path: "/behind-the-data/availability", tab: null },
  { path: "/behind-the-data/playoff-predictions", tab: null },
  {
    path: "/behind-the-data/officiating",
    tab: null,
    known: {
      "targets": "an inline source link is 19 px tall; the reference pages are restyled in PR 13",
    },
  },
  { path: "/behind-the-data/referees", tab: null },
  {
    path: "/behind-the-data/referees/archive",
    tab: null,
    known: {
      "targets": "a filter checkbox is 13 px square; the reference pages are restyled in PR 13",
    },
  },
  { path: "/behind-the-data/data-and-limits", tab: null },
  { path: "/data-status", tab: null },
  { path: "/about", tab: null },
  { path: "/how-it-was-built", tab: null },
  { path: "/privacy", tab: null },
]

/** Routes that only redirect: walked by shell.spec for their landing tab, not by the page checks. */
export const REDIRECTS: readonly { from: string; to: string }[] = [
  { from: "/referees", to: "/officiating" },
  { from: "/upcoming", to: "/games" },
]

/** Is `check` a known failure on `route`? */
export function knownFailure(route: Route, check: Check): string | undefined {
  return route.known?.[check]
}
