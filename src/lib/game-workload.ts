import { z } from "zod"

/**
 * "Who's been playing": per-game player minutes for each team's last ten completed regular-season
 * fixtures, split into an earlier five and a recent five (D-162, docs/research/2026-12-03-game-workload-panel-spec.md).
 *
 * The producer (`scripts/publish_game_workload.py`) classifies every box row and picks the four players
 * with the most court time in the recent five; the arithmetic that reads those cells is here, once, so
 * it can be tested against the spec's regression values. Minutes describe court exposure. Physical
 * fatigue is not measured.
 */
export const WORKLOAD_VERSION = "game-workload-1"
export const WINDOW_SIZE = 5
export const FIXTURES = WINDOW_SIZE * 2
/** A change in minutes per appearance reads "longer" or "shorter" only from this size up. */
export const LENGTH_CHANGE_MIN = 1.0

/**
 * One team fixture of one player.
 * - `m`  an appearance with recorded minutes (seconds > 0)
 * - `z`  a recorded 0:00 with participation evidence (a shot attempt or a positive stat): an appearance of zero seconds
 * - `d`  did not play (DNP, DND, NWT, inactive)
 * - `n`  not on the box score
 * - `?`  minutes missing: empty or unreadable minutes, or a rounded 0:00 with no participation evidence (ADR 0013)
 */
export const CELL_CODES = ["m", "z", "d", "n", "?"] as const
export type CellCode = (typeof CELL_CODES)[number]
export type Cell = [CellCode, number | null]

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const cell = z
  .tuple([z.enum(CELL_CODES), z.number().int().min(0).max(5 * 60 * 60).nullable()])
  .refine(([code, seconds]) => (code === "m" ? seconds !== null && seconds > 0 : code === "z" ? seconds === 0 : seconds === null))

const player = z
  .object({ id: z.string().min(1).max(40), name: z.string().min(1).max(80), cells: z.array(cell).length(FIXTURES) })
  .strict()

const side = z
  .object({
    team: z.string().regex(/^[A-Z]{2,4}$/),
    /** ET dates of the ten fixtures, oldest first; the cells of every player align with them. */
    dates: z.array(dateKey).length(FIXTURES),
    /** First day not covered: no fixture on or after it is in the window. */
    cutoff: dateKey,
    /** Full days off before this game, from the team's previous game (null for a first game). */
    daysOff: z.number().int().min(0).nullable(),
    fourInSix: z.boolean(),
    /** Players with at least one appearance across the ten fixtures; `players` holds the top four. */
    playersAppeared: z.number().int().min(0),
    players: z.array(player).max(4),
  })
  .strict()

/** `games.external_id` as stored: ten-digit NBA ids, or `espn-<id>` from the 2026-27 re-key. */
export const GAME_KEY = /^(?:\d{10}|espn-\d{6,12})$/

const game = z.object({ date: dateKey, away: side.nullable(), home: side.nullable() }).strict()

export const gameWorkloadSchema = z
  .object({
    version: z.literal(WORKLOAD_VERSION),
    generatedAt: z.string().datetime({ offset: true }),
    season: z.string().regex(/^20\d{2}-\d{2}$/),
    /** Games keyed by `games.external_id`: an NBA id, or `espn-<id>` for seasons re-keyed from ESPN (2026-27). */
    games: z.record(z.string().regex(GAME_KEY), game),
  })
  .strict()

export type WorkloadPayload = z.infer<typeof gameWorkloadSchema>
export type WorkloadGame = z.infer<typeof game>
export type WorkloadSide = z.infer<typeof side>
export type WorkloadPlayer = z.infer<typeof player>

export function parseGameWorkload(value: unknown): WorkloadPayload | null {
  const parsed = gameWorkloadSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

const DAY_MS = 86_400_000
function dayNumber(key: string): number {
  const [y, m, d] = key.split("-").map(Number)
  return Date.UTC(y, m - 1, d) / DAY_MS
}

export const isAppearance = (c: Cell) => c[0] === "m" || c[0] === "z"

export interface WindowStats {
  /** Fixtures in the window where the player appeared. */
  appearances: number
  /** Court time over those appearances, in seconds. */
  seconds: number
  /** Minutes per recorded appearance; null when there is none. */
  average: number | null
}

/** Appearances, court time and minutes per appearance for a run of cells. Missing minutes never enter the denominator. */
export function windowStats(cells: readonly Cell[]): WindowStats {
  let appearances = 0
  let seconds = 0
  for (const c of cells) {
    if (!isAppearance(c)) continue
    appearances += 1
    seconds += c[1] ?? 0
  }
  return { appearances, seconds, average: appearances ? seconds / appearances / 60 : null }
}

export interface PlayerSummary {
  earlier: WindowStats
  recent: WindowStats
  /** Recent average minus earlier average, from unrounded values; null if either window has no appearance. */
  change: number | null
  /** Seconds over the seven days before the cutoff (cutoff − 7 through cutoff − 1). */
  sevenDaySeconds: number
  /** ET date of the last appearance in the ten fixtures, or null. */
  lastAppearance: string | null
  /** Full days off between that appearance and the game, or null. */
  daysOffSinceLast: number | null
  cause: string
}

export function summarizePlayer(p: WorkloadPlayer, s: Pick<WorkloadSide, "dates" | "cutoff">, gameDate: string): PlayerSummary {
  const cells = p.cells as Cell[]
  const earlier = windowStats(cells.slice(0, WINDOW_SIZE))
  const recent = windowStats(cells.slice(WINDOW_SIZE))
  const change = earlier.average !== null && recent.average !== null ? recent.average - earlier.average : null
  const cutoff = dayNumber(s.cutoff)
  let sevenDaySeconds = 0
  let last: string | null = null
  cells.forEach((c, i) => {
    if (!isAppearance(c)) return
    const day = dayNumber(s.dates[i])
    if (day >= cutoff - 7 && day < cutoff) sevenDaySeconds += c[1] ?? 0
    if (last === null || s.dates[i] > last) last = s.dates[i]
  })
  const daysOffSinceLast = last === null ? null : dayNumber(gameDate) - dayNumber(last) - 1
  return {
    earlier,
    recent,
    change,
    sevenDaySeconds,
    lastAppearance: last,
    daysOffSinceLast,
    cause: causeLine(earlier, recent, change),
  }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

/** One sentence on what moved court time between the windows: how often the player appeared, and for how long. */
export function causeLine(earlier: WindowStats, recent: WindowStats, change: number | null): string {
  const delta = recent.appearances - earlier.appearances
  const count =
    delta === 0 ? "" : `${plural(Math.abs(delta), "more appearance")}`.replace("more", delta > 0 ? "more" : "fewer")
  let length = ""
  if (change !== null && Math.abs(change) >= LENGTH_CHANGE_MIN) {
    length = `${change > 0 ? "longer" : "shorter"} appearances (${signed(change)} min each)`
  }
  if (earlier.appearances === 0 && recent.appearances === 0) return "No appearances in these ten games."
  if (earlier.appearances === 0) return `First appearances in the recent five (${plural(recent.appearances, "appearance")}).`
  if (recent.appearances === 0) return `No appearance in the recent five (${plural(earlier.appearances, "appearance")} before).`
  if (count && length) return `${count} and ${length}`
  if (count) return `${count}; appearance length about the same`
  if (length) return `Same number of appearances, ${length}`
  return "Same number of appearances, about the same length."
}

/** "+4.4" or "−1.2", with U+2212 for the minus, from the unrounded change (the site's signed-number rule). */
export function signed(value: number): string {
  const tenths = Math.round(Math.abs(value) * 10) / 10
  return `${value < 0 && tenths !== 0 ? "−" : "+"}${tenths.toFixed(1)}`
}

/** 5586 s → "93:06". */
export function clock(seconds: number): string {
  const total = Math.round(seconds)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`
}

/** Bar height as a share of a 48-minute game, capped at 1. */
export function barShare(seconds: number): number {
  return Math.min(1, seconds / (48 * 60))
}

export interface GameWorkloadResponse {
  /** The panel for this game, or null when the daily publication holds none (not upcoming, no complete window, or unpublished). */
  game: WorkloadGame | null
  generatedAt: string | null
}
