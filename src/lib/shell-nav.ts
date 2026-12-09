/**
 * The shell's one map of the site: the five tabs, the footer and the pages Find lists (ADR 0017).
 *
 * The hrefs are interim. Until each screen is rebuilt (redesign PRs 5 to 13), a tab points at the
 * route that serves it today, and the screen's PR moves the href to its new address. `match` lists
 * every route a tab owns, so `aria-current` stays right through the move.
 */

export interface ShellTab {
  key: "tonight" | "teams" | "league" | "history" | "studies";
  href: string;
  label: string;
  /** Shown instead of `label` when the tab row is tight. */
  shortLabel?: string;
  /** Route prefixes this tab owns. */
  match: readonly string[];
}

export const SHELL_TABS: readonly ShellTab[] = [
  { key: "tonight", href: "/", label: "Tonight", match: ["/", "/game"] },
  { key: "teams", href: "/teams", label: "Teams", match: ["/teams"] },
  { key: "league", href: "/league", label: "League", match: ["/league"] },
  { key: "history", href: "/analysis", label: "Does rest matter?", shortLabel: "History", match: ["/analysis", "/home-court"] },
  {
    key: "studies",
    href: "/explore",
    label: "Studies",
    match: ["/explore", "/shooting", "/shot-quality", "/playoffs", "/availability", "/officiating", "/referees"],
  },
];

function owns(pathname: string, prefix: string): number {
  if (prefix === "/") return pathname === "/" ? 1 : 0;
  return pathname === prefix || pathname.startsWith(prefix + "/") ? prefix.length : 0;
}

/** A tab's current address, so a link into another screen follows it when that screen moves. */
export function tabHref(key: ShellTab["key"]): string {
  return SHELL_TABS.find((tab) => tab.key === key)!.href;
}

/** The tab a route belongs to. The longest matching prefix wins. */
export function currentTab(pathname: string): ShellTab | undefined {
  let best: ShellTab | undefined;
  let bestLength = 0;
  for (const tab of SHELL_TABS) {
    for (const prefix of tab.match) {
      const length = owns(pathname, prefix);
      if (length > bestLength) {
        best = tab;
        bestLength = length;
      }
    }
  }
  return best;
}

export interface ShellLink {
  href: string;
  label: string;
}

/** The footer's pages. About and privacy become one page, and How it was built joins About, in PR 13. */
export const FOOTER_LINKS: readonly ShellLink[] = [
  { href: "/behind-the-data", label: "How it's measured" },
  { href: "/data-status", label: "Data status" },
  { href: "/about", label: "About" },
  { href: "/how-it-was-built", label: "How it was built" },
  { href: "/privacy", label: "Privacy" },
];

export interface FindPage extends ShellLink {
  /** Extra words a reader might type for this page. */
  keywords: string;
}

/** Every page Find lists. These are also the site's product routes. */
export const FIND_PAGES: readonly FindPage[] = [
  { href: "/", label: "Tonight", keywords: "games night slate schedule today tonight date picker" },
  { href: "/teams", label: "Teams", keywords: "team season calendar games by team schedule" },
  { href: "/league", label: "League", keywords: "schedule edge friendliest toughest travel miles time zones worth season report so far" },
  { href: "/analysis", label: "Does rest matter?", keywords: "history evidence model results analysis" },
  { href: "/home-court", label: "Home court over time", keywords: "home court advantage home win rate history" },
  { href: "/explore", label: "Studies", keywords: "research explore" },
  { href: "/shooting", label: "Shooting by rest", keywords: "players shooting efg" },
  { href: "/shot-quality", label: "Shot value", keywords: "shot quality court map expected" },
  { href: "/playoffs", label: "Playoffs", keywords: "playoff series rest" },
  { href: "/availability", label: "Absences", keywords: "injuries best player out availability" },
  { href: "/officiating", label: "Officiating", keywords: "referees l2m last two minute calls" },
  { href: "/behind-the-data", label: "How it's measured", keywords: "methods methodology behind the data articles" },
  { href: "/data-status", label: "Data status", keywords: "freshness coverage updated" },
  { href: "/about", label: "About", keywords: "who built contact" },
  { href: "/how-it-was-built", label: "How it was built", keywords: "build story engineering" },
  { href: "/privacy", label: "Privacy", keywords: "analytics visit records data" },
];

/** The screens that show figures. Each is documented by a How it's measured article. */
export const PRODUCT_ROUTES: readonly string[] = [
  "/",
  "/league",
  "/home-court",
  "/shooting",
  "/playoffs",
  "/analysis",
  "/availability",
  "/officiating",
  "/shot-quality",
];

/** The pages Find shows before anything is typed. */
export const FIND_START_PAGES: readonly string[] = ["/", "/teams", "/league", "/analysis", "/explore", "/shooting"];

/** A team's page, in one season when it is given. */
export function teamHref(abbreviation: string, season?: string): string {
  return `/teams?team=${encodeURIComponent(abbreviation)}${season ? `&season=${encodeURIComponent(season)}` : ""}`;
}

/** League, in one season when it is given; `hash` jumps to a section (`so-far`). */
export function leagueHref(season?: string, hash?: string): string {
  return `/league${season ? `?season=${encodeURIComponent(season)}` : ""}${hash ? `#${hash}` : ""}`;
}

/**
 * A player's page. Until Shooting gets its player pages keyed by id (PR 9, D-167), this opens
 * Shooting's career view filtered to the name. Two players can share a name, so the filter may
 * show both; the id stays the key everywhere else.
 */
export function playerHref(player: { id: string; name: string }): string {
  return `/shooting?year=career&q=${encodeURIComponent(player.name)}`;
}
