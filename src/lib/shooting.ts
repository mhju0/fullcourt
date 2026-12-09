/**
 * Shooting by rest for the 2.0 screens (ADR 0017, change 9; D-165, D-167, D-173): the player list,
 * one page per player keyed by the stable player id, the league's season averages and the
 * histogram of career gaps. Pure, on top of `@/lib/player-rest`, so the published career figures
 * stay the ones `careerTotals` gives.
 *
 * Owner rules (PR_PLAN O2, O3):
 * - A rest group with fewer than 20 shots is too few to read: its rate and the gap show "—".
 * - "Better" or "worse" only when the career gap clears twice the player's own stored standard
 *   error. Players the export stores no error for read "too few shots to judge"; nothing is
 *   estimated in its place. A single season has no stored error, so a season says direction only.
 */
import {
  careerTotals, hasQualifiedRestSample, indexPayload, MIN_COLOUR_SHOTS, S, searchKey, seasonLabel,
  type PlayerRestIndex, type PlayerRestPayload,
} from "@/lib/player-rest"
import { signedNumber } from "@/lib/signed-number"

/** The player index plus the stable ids, which `indexPayload` does not carry. */
export type ShootingIndex = PlayerRestIndex & { playerIds?: string[]; estimateShots: number }

export function indexShooting(payload: PlayerRestPayload): ShootingIndex {
  return {
    ...indexPayload(payload),
    playerIds: payload.playerIds?.length === payload.names.length ? payload.playerIds : undefined,
    estimateShots: payload.empiricalBayes?.minimumArmFga ?? 150,
  }
}

/** Below this many shots in a rest group the group's rate is not printed (O2). */
export const MIN_GROUP_SHOTS = 20
/** Below this many shots in either group a row is a small sample, drawn hollow (D-141's colour floor). */
export const THIN_SHOTS = MIN_COLOUR_SHOTS
/** Shots per group for a career estimate, when the payload does not say. */
export const ESTIMATE_SHOTS = 150
/** A gap must clear this many of the player's own standard errors to read better or worse (O3). */
export const VERDICT_SE = 2
/** Within this many points a league season average reads "about the same". */
export const SAME_POINTS = 0.5
/** Players shown per step of the list. */
export const PAGE_SIZE = 50

export type Kind = "none" | "thin" | "flat" | "up" | "down"

export const CAREER_READ: Record<Kind, string> = {
  none: "Not measured",
  thin: "too few shots to judge",
  flat: "can't tell",
  up: "better with rest",
  down: "worse with rest",
}
export const SEASON_READ: Record<Kind, string> = {
  none: "Not measured",
  thin: "small sample",
  flat: "level",
  up: "higher with rest",
  down: "lower with rest",
}

/** A group's eFG% in percent, or null when it has too few shots to read. */
export function groupEfg(numerator: number, fga: number): number | null {
  return fga >= MIN_GROUP_SHOTS ? (50 * numerator) / fga : null
}

/** Rested minus no rest from the unrounded figures; null when either group is too small. */
export function groupGap(noRestNum: number, noRestFga: number, restedNum: number, restedFga: number): number | null {
  return noRestFga >= MIN_GROUP_SHOTS && restedFga >= MIN_GROUP_SHOTS
    ? 50 * (restedNum / restedFga - noRestNum / noRestFga)
    : null
}

export function careerKind(gap: number | null, noRestFga: number, restedFga: number, storedSe: number | null): Kind {
  if (gap === null) return "none"
  if (storedSe === null || !hasQualifiedRestSample(noRestFga, restedFga)) return "thin"
  if (Math.abs(gap) <= VERDICT_SE * storedSe) return "flat"
  return gap > 0 ? "up" : "down"
}

export function seasonKind(gap: number | null, thin: boolean): Kind {
  if (gap === null) return "none"
  if (thin) return "thin"
  return gap > 0 ? "up" : gap < 0 ? "down" : "flat"
}

/** Points with a true minus sign; "0.0" when it rounds to nothing. */
/** Points of shooting %, one decimal by default, through the site's one signed formatter. */
export function signed(v: number, digits = 1): string {
  return signedNumber(v, digits)
}

export function pct(v: number): string {
  return `${v.toFixed(1)}%`
}

/** The season span a player covers: "2016-17" or "2016-17 to 2025-26". */
export function span(first: number, last: number): string {
  return first === last ? seasonLabel(first) : `${seasonLabel(first)} to ${seasonLabel(last)}`
}

// ─── Exact group numerators ──────────────────────────────────────────

/** A season's 2*FGM+3PM numerators, or the stored rate times attempts for legacy rows. */
function numerators(r: number[]): { nn: number; rn: number } {
  const exact = [S.NO_REST_NUMERATOR, S.RESTED_NUMERATOR].every((c) => Number.isSafeInteger(r[c]) && r[c] >= 0)
  return exact
    ? { nn: r[S.NO_REST_NUMERATOR], rn: r[S.RESTED_NUMERATOR] }
    : { nn: (r[S.NO_REST_EFG] * r[S.NO_REST_FGA]) / 50, rn: (r[S.RESTED_EFG] * r[S.RESTED_FGA]) / 50 }
}

// ─── Players ─────────────────────────────────────────────────────────

export interface ShootingPlayer {
  /** Index into the payload's arrays. */
  player: number
  /** The stable id (D-167), or `p<index>` for a payload exported without ids. */
  id: string
  name: string
  /** Team label in the player's latest historical season, e.g. "LAL" or "LAL/CLE". */
  team: string
  pos: "G" | "F" | "C" | ""
  games: number
  noRestFga: number
  restedFga: number
  noRestEfg: number | null
  restedEfg: number | null
  gap: number | null
  kind: Kind
  /** The export's stored career gap, standard error and pooled estimate; null below its shot floor. */
  storedDelta: number | null
  storedSe: number | null
  estimate: number | null
  firstYear: number
  lastYear: number
  seasons: number
  /** Folded name for search. */
  key: string
}

export function playerId(index: ShootingIndex, player: number): string {
  return index.playerIds?.[player] ?? `p${player}`
}

/** Seasons from the historical export only: a current-season publication is not in a career yet. */
function historicalSeasons(index: PlayerRestIndex, player: number): number[][] {
  return (index.seasonsByPlayer.get(player) ?? []).filter((r) => !index.overlayYears.has(r[S.YEAR]))
}

/**
 * Every player with a historical career, one row each. Current-season-only players (no earlier
 * record joined to them) are left out, as the old career view left them out.
 */
export function shootingPlayers(index: ShootingIndex): ShootingPlayer[] {
  const out: ShootingPlayer[] = []
  for (const player of index.seasonsByPlayer.keys()) {
    if (index.seasonOnlyPlayers.has(player)) continue
    const rows = historicalSeasons(index, player)
    if (!rows.length) continue
    const totals = careerTotals(rows)
    let nn = 0, rn = 0
    for (const r of rows) { const n = numerators(r); nn += n.nn; rn += n.rn }
    const noRestEfg = groupEfg(nn, totals.noRestFga)
    const restedEfg = groupEfg(rn, totals.restedFga)
    const gap = groupGap(nn, totals.noRestFga, rn, totals.restedFga)
    const est = index.career.get(player)
    const pos = index.pos[player]
    out.push({
      player,
      id: playerId(index, player),
      name: index.names[player],
      team: index.teams[rows[rows.length - 1][S.TEAM]],
      pos: pos === "G" || pos === "F" || pos === "C" ? pos : "",
      games: totals.games,
      noRestFga: totals.noRestFga,
      restedFga: totals.restedFga,
      noRestEfg,
      restedEfg,
      gap,
      kind: careerKind(gap, totals.noRestFga, totals.restedFga, est?.se ?? null),
      storedDelta: est?.delta ?? null,
      storedSe: est?.se ?? null,
      estimate: est?.shrunk ?? null,
      firstYear: rows[0][S.YEAR],
      lastYear: rows[rows.length - 1][S.YEAR],
      seasons: rows.length,
      key: searchKey(index.names[player]),
    })
  }
  return out
}

// ─── The list's filters ──────────────────────────────────────────────

export type Volume = "q" | "150" | "all"
export type ListSort = "shots" | "best" | "worst" | "name"

export interface ListFilters {
  q: string
  team: string
  pos: "" | "G" | "F" | "C"
  vol: Volume
  sort: ListSort
  n: number
}

export const VOLUME_LABEL: Record<Volume, string> = { q: "Qualified (50+ in each group)", "150": "150+ in each group", all: "Everyone" }
export const SORT_LABEL: Record<ListSort, string> = { shots: "Most shots", best: "Biggest gain with rest", worst: "Biggest drop with rest", name: "Name, A to Z" }
export const POS_LABEL: Record<"G" | "F" | "C", string> = { G: "Guards", F: "Forwards", C: "Centers" }

/** Historical tricodes fold into the franchise they became, so OKC finds the Seattle years. */
const FOLD: Record<string, string> = { SEA: "OKC", VAN: "MEM", NJN: "BKN", NOH: "NOP", NOK: "NOP", CHH: "CHA" }
export function franchises(label: string): string[] {
  return label.replace(/\+$/, "").split("/").map((t) => FOLD[t] ?? t)
}

export function teamCodes(players: readonly ShootingPlayer[]): string[] {
  return [...new Set(players.flatMap((p) => franchises(p.team)))].sort()
}

/** Filters from the URL. Unknown values fall back to the defaults, which stay out of the URL. */
export function readFilters(params: URLSearchParams, codes: readonly string[]): ListFilters {
  const get = (k: string) => (params.get(k) ?? "").trim()
  const vol = get("vol")
  const sort = get("sort")
  const team = get("team").toUpperCase()
  const pos = get("pos").toUpperCase()
  const n = Math.round(Number(get("n")) / PAGE_SIZE) * PAGE_SIZE
  return {
    q: get("q"),
    team: codes.includes(team) ? team : "",
    pos: pos === "G" || pos === "F" || pos === "C" ? pos : "",
    vol: vol === "150" || vol === "all" ? vol : "q",
    sort: sort === "best" || sort === "worst" || sort === "name" ? sort : "shots",
    n: Number.isFinite(n) ? Math.min(5000, Math.max(PAGE_SIZE, n)) : PAGE_SIZE,
  }
}

/** The URL values for a set of filters: defaults become null, so they are removed. */
export function filterParams(f: ListFilters): Record<string, string | null> {
  return {
    q: f.q || null,
    team: f.team || null,
    pos: f.pos || null,
    vol: f.vol === "q" ? null : f.vol,
    sort: f.sort === "shots" ? null : f.sort,
    n: f.n > PAGE_SIZE ? String(f.n) : null,
  }
}

export function isFiltered(f: ListFilters): boolean {
  return Boolean(f.q || f.team || f.pos || f.vol !== "q" || f.sort !== "shots")
}

const minGroup = (p: ShootingPlayer) => Math.min(p.noRestFga, p.restedFga)

export function runFilters(players: readonly ShootingPlayer[], f: ListFilters, estimateShots = ESTIMATE_SHOTS): ShootingPlayer[] {
  const q = searchKey(f.q)
  const code = f.q.trim().toUpperCase()
  const rows = players.filter((p) => {
    if (f.vol === "q" && minGroup(p) < THIN_SHOTS) return false
    if (f.vol === "150" && minGroup(p) < estimateShots) return false
    if ((f.sort === "best" || f.sort === "worst") && p.gap === null) return false
    if (f.pos && p.pos !== f.pos) return false
    if (f.team && !franchises(p.team).includes(f.team)) return false
    if (q && !p.key.includes(q) && !franchises(p.team).includes(code)) return false
    return true
  })
  const byName = (a: ShootingPlayer, b: ShootingPlayer) => a.key.localeCompare(b.key) || a.firstYear - b.firstYear
  if (f.sort === "name") return rows.sort(byName)
  if (f.sort === "best" || f.sort === "worst") {
    const dir = f.sort === "best" ? -1 : 1
    // Players with enough shots to judge first, then small samples; each by the raw gap.
    return rows.sort((a, b) => Number(a.kind === "thin") - Number(b.kind === "thin") || dir * (a.gap! - b.gap!) || byName(a, b))
  }
  return rows.sort((a, b) => b.noRestFga + b.restedFga - (a.noRestFga + a.restedFga) || byName(a, b))
}

// ─── One player ──────────────────────────────────────────────────────

export type PlayerLookup =
  | { kind: "found"; player: number }
  | { kind: "ambiguous"; name: string; players: number[] }
  | { kind: "missing"; value: string }

/**
 * `?player=` is the stable id (D-167). An older shared link carried the name, so a name still
 * opens its player when only one player has it; two players with one name get a choice.
 */
export function findPlayer(index: ShootingIndex, value: string): PlayerLookup {
  const v = value.trim()
  const byId = index.playerIds ? index.playerIds.indexOf(v) : -1
  if (byId >= 0 && index.seasonsByPlayer.has(byId)) return { kind: "found", player: byId }
  const internal = /^p(\d+)$/.exec(v)
  if (!index.playerIds && internal && index.seasonsByPlayer.has(Number(internal[1]))) return { kind: "found", player: Number(internal[1]) }
  const key = searchKey(v)
  const named = index.names.map((n, i) => (searchKey(n) === key && index.seasonsByPlayer.has(i) ? i : -1)).filter((i) => i >= 0)
  if (named.length === 1) return { kind: "found", player: named[0] }
  if (named.length > 1) return { kind: "ambiguous", name: index.names[named[0]], players: named }
  return { kind: "missing", value: v }
}

export interface SeasonItem {
  year: number
  season: string
  team: string
  games: number
  noRestFga: number
  restedFga: number
  noRestEfg: number | null
  restedEfg: number | null
  gap: number | null
  thin: boolean
  kind: Kind
  /** From the current-season publication rather than the historical export. */
  current: boolean
}

export function seasonItems(index: PlayerRestIndex, player: number): SeasonItem[] {
  return (index.seasonsByPlayer.get(player) ?? []).map((r) => {
    const { nn, rn } = numerators(r)
    const nf = r[S.NO_REST_FGA], rf = r[S.RESTED_FGA]
    const gap = groupGap(nn, nf, rn, rf)
    const thin = !hasQualifiedRestSample(nf, rf)
    return {
      year: r[S.YEAR],
      season: seasonLabel(r[S.YEAR]),
      team: index.teams[r[S.TEAM]],
      games: r[S.GAMES],
      noRestFga: nf,
      restedFga: rf,
      noRestEfg: groupEfg(nn, nf),
      restedEfg: groupEfg(rn, rf),
      gap,
      thin,
      kind: seasonKind(gap, thin),
      current: index.overlayYears.has(r[S.YEAR]),
    }
  })
}

export interface SeasonCounts { higher: number; lower: number; level: number; counted: number; small: number }

/** Seasons that can be read (both groups 50+), by direction; small samples counted apart. */
export function seasonCounts(items: readonly SeasonItem[]): SeasonCounts {
  const counted = items.filter((i) => i.gap !== null && !i.thin)
  const higher = counted.filter((i) => i.kind === "up").length
  const lower = counted.filter((i) => i.kind === "down").length
  return { higher, lower, level: counted.length - higher - lower, counted: counted.length, small: items.filter((i) => i.gap !== null && i.thin).length }
}

// ─── The league, season by season ────────────────────────────────────

export interface LeagueSeason { year: number; season: string; players: number; mean: number; higher: number; lower: number; same: number }

/**
 * For each historical season: the players with 50+ shots in both groups, the average of their
 * rested-minus-no-rest gaps, and how many were higher, lower or within half a point.
 */
export function leagueSeasons(index: PlayerRestIndex): LeagueSeason[] {
  const by = new Map<number, number[]>()
  for (const rows of index.seasonsByPlayer.values()) {
    for (const r of rows) {
      if (index.overlayYears.has(r[S.YEAR])) continue
      if (!hasQualifiedRestSample(r[S.NO_REST_FGA], r[S.RESTED_FGA])) continue
      const { nn, rn } = numerators(r)
      const gap = groupGap(nn, r[S.NO_REST_FGA], rn, r[S.RESTED_FGA])
      if (gap === null) continue
      const list = by.get(r[S.YEAR]) ?? []
      list.push(gap)
      by.set(r[S.YEAR], list)
    }
  }
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([year, gaps]) => ({
    year,
    season: seasonLabel(year),
    players: gaps.length,
    mean: gaps.reduce((a, g) => a + g, 0) / gaps.length,
    higher: gaps.filter((g) => g > SAME_POINTS).length,
    lower: gaps.filter((g) => g < -SAME_POINTS).length,
    same: gaps.filter((g) => Math.abs(g) <= SAME_POINTS).length,
  }))
}

// ─── Luck: the histogram of career gaps in their own errors ──────────

/** Standard normal CDF (Abramowitz and Stegun 26.2.17). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989423 * Math.exp((-z * z) / 2)
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
  return z > 0 ? 1 - p : p
}

export interface ZBins { observed: number[]; expected: number[]; beyond: number; luck: number; players: number }

/** Half-unit bins centred on −3 to +3, tails folded into the end bins, with what luck alone gives. */
export function zBins(zs: readonly number[]): ZBins {
  const observed = Array<number>(13).fill(0)
  for (const z of zs) observed[Math.max(0, Math.min(12, Math.floor((z + 3.25) / 0.5)))]++
  const expected = observed.map((_, i) =>
    zs.length * ((i === 12 ? 1 : normalCdf(-3.25 + (i + 1) * 0.5)) - (i === 0 ? 0 : normalCdf(-3.25 + i * 0.5))))
  return { observed, expected, beyond: zs.filter((z) => Math.abs(z) > 2).length, luck: zs.length * 2 * normalCdf(-2), players: zs.length }
}

/** Career gap over its stored error, for every player the export estimated. */
export function careerZ(players: readonly ShootingPlayer[]): number[] {
  return players.filter((p) => p.storedDelta !== null && p.storedSe).map((p) => p.storedDelta! / p.storedSe!)
}

// ─── The current season ──────────────────────────────────────────────

export interface CurrentSeason { season: string; games: number; through: string | null; players: number; bothGroups: number }

/** The published current season, when the payload carries one beyond the historical export. */
export function currentSeason(index: PlayerRestIndex): CurrentSeason | null {
  const year = Math.max(-Infinity, ...index.overlayYears)
  if (!Number.isFinite(year)) return null
  const season = seasonLabel(year)
  const pub = index.publications?.[season] ?? (index.publication?.season === season ? index.publication : undefined)
  let players = 0, bothGroups = 0
  for (const rows of index.seasonsByPlayer.values()) {
    const r = rows.find((x) => x[S.YEAR] === year)
    if (!r) continue
    players++
    if (r[S.NO_REST_FGA] >= MIN_GROUP_SHOTS && r[S.RESTED_FGA] >= MIN_GROUP_SHOTS) bothGroups++
  }
  return { season, games: pub?.observedGames ?? 0, through: pub?.through ?? null, players, bothGroups }
}
