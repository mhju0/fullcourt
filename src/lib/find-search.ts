/**
 * Find's matching: teams, pages and players from one box (ADR 0017, change 13). Pure, so the
 * ranking is tested without a browser.
 */
import { FIND_PAGES, FIND_START_PAGES, playerHref, teamHref } from "@/lib/shell-nav"
import { defaultNbaSeason } from "@/lib/nba-season"
import { CURRENT_TEAM_ABBREVIATIONS, getTeamBranding } from "@/lib/team-history"

export type FindKind = "Team" | "Page" | "Player"

export interface FindItem {
  /** Stable across renders: a team code, a page path or a player id (D-167). */
  id: string
  kind: FindKind
  name: string
  sub: string
  href: string
  /** Folded name plus keywords, with a leading space so word starts match " q". */
  key: string
}

/** `public/data/player-search.json`: rows of [name, last team, first season, last season, id]. */
export interface PlayerSearchIndex {
  fields: string[]
  players: [string, string, number, number, string][]
}

export const PLAYER_SEARCH_URL = "/data/player-search.json"

/** Case and accents fold away, so "jokic" finds Jokić. */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
}

function seasonLabel(year: number): string {
  return `${year}-${String(year + 1).slice(2)}`
}

export function seasonSpan(first: number, last: number): string {
  return first === last ? seasonLabel(first) : `${seasonLabel(first)} to ${seasonLabel(last)}`
}

export const PAGE_ITEMS: readonly FindItem[] = FIND_PAGES.map((page) => ({
  id: page.href,
  kind: "Page",
  name: page.label,
  sub: "",
  href: page.href,
  key: " " + fold(`${page.label} ${page.keywords}`),
}))

export const TEAM_ITEMS: readonly FindItem[] = CURRENT_TEAM_ABBREVIATIONS.map((abbreviation) => {
  const { city, name } = getTeamBranding(abbreviation, defaultNbaSeason())
  const full = `${city} ${name}`
  return {
    id: abbreviation,
    kind: "Team",
    name: full,
    sub: abbreviation,
    href: teamHref(abbreviation),
    key: " " + fold(`${full} ${abbreviation}`),
  }
})

export function playerItems(index: PlayerSearchIndex): FindItem[] {
  return index.players.map(([name, team, first, last, id]) => ({
    id,
    kind: "Player",
    name,
    sub: `${team}, ${seasonSpan(first, last)}`,
    href: playerHref({ id, name }),
    key: " " + fold(name),
  }))
}

export const START_ITEMS: readonly FindItem[] = FIND_START_PAGES.map(
  (href) => PAGE_ITEMS.find((item) => item.href === href)!,
)

/** Names first: a name that starts with the query, then a word of it, then a keyword, then anywhere. */
export function score(item: FindItem, query: string): number {
  const name = fold(item.name)
  if (name.startsWith(query)) return 5
  if (name.includes(" " + query)) return 4
  if (item.key.includes(" " + query)) return 3
  if (name.includes(query)) return 2
  return item.key.includes(query) ? 1 : 0
}

const KIND_RANK: Record<FindKind, number> = { Team: 0, Page: 1, Player: 2 }
const LIMIT: Record<FindKind, number> = { Team: 4, Page: 4, Player: 8 }

export interface FindResult {
  items: FindItem[]
  /** Every match, before each kind is cut to its limit. */
  total: number
}

export function search(raw: string, players: readonly FindItem[] | null): FindResult {
  const query = fold(raw.trim())
  if (!query) return { items: [...START_ITEMS], total: START_ITEMS.length }
  const ranked: { item: FindItem; score: number }[] = []
  let total = 0
  for (const group of [TEAM_ITEMS, PAGE_ITEMS, players ?? []]) {
    const hits = group
      .map((item) => ({ item, score: score(item, query) }))
      .filter((hit) => hit.score > 0)
      .sort((a, b) => b.score - a.score)
    total += hits.length
    if (hits.length) ranked.push(...hits.slice(0, LIMIT[hits[0].item.kind]))
  }
  ranked.sort((a, b) => b.score - a.score || KIND_RANK[a.item.kind] - KIND_RANK[b.item.kind])
  return { items: ranked.map((hit) => hit.item), total }
}

/** The line under the list, read out by screen readers as it changes. */
export function statusText(raw: string, result: FindResult, playersLoaded: boolean): string {
  const query = raw.trim()
  if (!query) return "Try a team, a player or a page name."
  const loading = playersLoaded ? "" : " Player names are still loading."
  if (!result.items.length) {
    return playersLoaded
      ? `Nothing matches "${query}". Try a team city, a nickname or a player's last name.`
      : "Loading player names…"
  }
  const count = result.items.length
  const shown =
    result.total > count
      ? `Showing ${count} of ${result.total}. Keep typing to narrow it down.`
      : `${count} ${count === 1 ? "match" : "matches"}.`
  return shown + loading
}
