import { HOME_REST_CONFOUND } from "@/lib/home-rest-confound-facts"
import { SIZE_WORDS } from "@/lib/night-answer"
import { type GapRangeKey } from "@/lib/rest-advantage-evidence"
import {
  liftOverBaseline,
  REST_SPLIT_BASELINE,
  REST_SPLIT_SAMPLE,
  RESTED_ON_ROAD,
  RESTED_ON_ROAD_BY_ERA,
  type RestGapRange,
} from "@/lib/rest-split-facts"
import { winRateInterval } from "@/lib/season-report"
import type { AnalysisResponse } from "@/types"

/**
 * Does rest matter? (ADR 0017, D-172): the History screen's figures, as rows the screen draws.
 *
 * Two sources, each with its own count and coverage:
 *
 * - The rested team at home, the venue baseline and home court by season come from the live
 *   backtest (`/api/analysis`), the same response Tonight, Game, Team and League quote, so a
 *   reader who follows a history line here finds the same rate and count.
 * - The rested visitor by gap size and by era exist only in the published measurement
 *   (`ml/rest_split_facts.json`, through its last season), so those rows read it, and say so.
 *
 * Every "over baseline" figure is the two printed rates subtracted (`liftOverBaseline`, D-93).
 */

/** A row reads "Too few games to say" below this many games, whatever its interval says. */
export const VERDICT_MIN_GAMES = 500

/** Wins per 100 over a baseline: the estimate and its 95% Wilson interval, one decimal each. */
export interface Lift {
  est: number
  lo: number
  hi: number
}

export interface LadderRow {
  key: string
  label: string
  games: number
  wins: number
  /** The group's win rate, 0–100, one decimal. */
  winPct: number
  /** What the matching baseline wins, 0–100, one decimal. */
  basePct: number
  lift: Lift
  verdict: string
  /** A rested visitor: read against visitors, drawn hollow, never a call. */
  visitor: boolean
  /** Below `VERDICT_MIN_GAMES`. */
  thin: boolean
}

/** The lift of `wins` of `games` (printed as `winPct`) over `basePct`, with its interval. */
export function liftOf(wins: number, games: number, winPct: number, basePct: number): Lift | null {
  const interval = winRateInterval(wins, games)
  if (!interval) return null
  return {
    est: liftOverBaseline(winPct, basePct),
    lo: liftOverBaseline(interval.lower, basePct),
    hi: liftOverBaseline(interval.upper, basePct),
  }
}

/** One plain line per row: the verdict casual readers get instead of an interval. */
export function verdict(lift: Lift, games: number, who: "home" | "visiting"): string {
  if (games < VERDICT_MIN_GAMES) return "Too few games to say"
  if (lift.lo <= 0 && lift.hi >= 0) return `About the same as any ${who} team`
  const k = Math.round(Math.abs(lift.est))
  const more = lift.est > 0
  const by = k === 0 ? `by less than 1 win per 100` : `about ${k} ${more ? "more" : "fewer"} ${k === 1 ? "win" : "wins"} per 100`
  return `Clearly ${more ? "more" : "fewer"} than any ${who} team, ${by}`
}

/** A signed lift as printed: "+5.2", "−1.3", "0.0". */
export function signedLift(v: number): string {
  if (Math.abs(v) < 0.05) return "0.0"
  return `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`
}

function row(key: string, label: string, r: { games: number; wins: number; winPct: number }, basePct: number, who: "home" | "visiting"): LadderRow | null {
  const lift = liftOf(r.wins, r.games, r.winPct, basePct)
  if (!lift || r.games <= 0) return null
  return {
    key, label, games: r.games, wins: r.wins, winPct: r.winPct, basePct, lift,
    verdict: verdict(lift, r.games, who), visitor: who === "visiting", thin: r.games < VERDICT_MIN_GAMES,
  }
}

const present = <T,>(rows: (T | null)[]): T[] => rows.filter((r): r is T => r !== null)

/** The rested team at home, gap by gap, against any home team (live). */
export function homeRows(analysis: Pick<AnalysisResponse, "gapRanges" | "venueBaseline">): LadderRow[] {
  const base = analysis.venueBaseline
  if (!base || base.games <= 0) return []
  return present(analysis.gapRanges.map((r) =>
    row(`home-${r.key}`, SIZE_WORDS[r.key], { games: r.games, wins: r.restedTeamWins, winPct: r.winPct }, base.homeWinPct, "home")))
}

/** The rested visitor, gap by gap, against any visitor (the published measurement). */
export function roadRows(): LadderRow[] {
  return present(RESTED_ON_ROAD.ranges.map((r: RestGapRange) =>
    row(`road-${r.key}`, SIZE_WORDS[r.key], r, REST_SPLIT_BASELINE.roadWinPct, "visiting")))
}

/** Every rested visitor together, against any visitor (the published measurement). */
export function roadAll(): LadderRow | null {
  return row("road-all", "Any rested visitor", RESTED_ON_ROAD, REST_SPLIT_BASELINE.roadWinPct, "visiting")
}

export interface EraRow extends LadderRow {
  seasons: number
  ranges: readonly RestGapRange[]
}

/** Rested visitors by era, each against what any visitor won in the same seasons. */
export function eraRows(): EraRow[] {
  return present(RESTED_ON_ROAD_BY_ERA.map((era) => {
    const r = row(`era-${era.seasons}`, era.label, era, era.roadBaselinePct, "visiting")
    return r ? { ...r, seasons: era.seasons, ranges: era.ranges } : null
  }))
}

/** The rested visitor's published sample, for the rows that read it. */
export const ROAD_SAMPLE = Object.freeze({
  firstSeason: REST_SPLIT_SAMPLE.firstSeason,
  lastSeason: REST_SPLIT_SAMPLE.lastSeason,
  seasons: REST_SPLIT_SAMPLE.seasons,
  roadWinPct: REST_SPLIT_BASELINE.roadWinPct,
  baselineGames: REST_SPLIT_BASELINE.games,
  roadWins: REST_SPLIT_BASELINE.games - REST_SPLIT_BASELINE.homeWins,
})

export interface LadderScale {
  min: number
  max: number
  ticks: number[]
}

/**
 * One scale for every ladder on the screen, fitted to what is drawn: steps of 2 (or 4 when the
 * spread passes 12), always holding 0. With `whiskers`, the intervals are fitted too.
 */
export function ladderScale(rows: readonly LadderRow[], whiskers: boolean): LadderScale {
  const values = rows.flatMap((r) => (whiskers ? [r.lift.est, r.lift.lo, r.lift.hi] : [r.lift.est]))
  if (values.length === 0) return { min: -2, max: 4, ticks: [-2, 0, 2, 4] }
  const step = Math.max(...values) - Math.min(0, ...values) > 12 ? 4 : 2
  const min = Math.min(0, Math.floor(Math.min(...values) / step) * step)
  const max = Math.max(step * 2, Math.ceil(Math.max(...values) / step) * step)
  const ticks: number[] = []
  for (let t = min; t <= max; t += step) ticks.push(t)
  return { min, max, ticks }
}

/** Where `v` sits on `scale`, in percent of the track, clamped to it. */
export function at(scale: LadderScale, v: number): number {
  return Math.max(0, Math.min(100, ((v - scale.min) / (scale.max - scale.min)) * 100))
}

/** The 100-dot picture: any home team against the much more rested home team (live). */
export interface DotFigure {
  base: number
  baseGames: number
  wins: number
  games: number
  /** 0–100, one decimal. */
  winPct: number
  basePct: number
  /** The interval's low end clears the baseline. */
  clear: boolean
  enough: boolean
}

export function dotFigure(analysis: Pick<AnalysisResponse, "gapRanges" | "venueBaseline">, key: GapRangeKey = "large"): DotFigure | null {
  const big = analysis.gapRanges.find((r) => r.key === key)
  const base = analysis.venueBaseline
  if (!big || big.games <= 0 || !base || base.games <= 0) return null
  const interval = winRateInterval(big.restedTeamWins, big.games)
  return {
    base: Math.round(base.homeWinPct), baseGames: base.games, basePct: base.homeWinPct,
    wins: big.restedTeamWins, games: big.games, winPct: big.winPct,
    clear: interval !== null && interval.lower > base.homeWinPct,
    enough: big.games >= VERDICT_MIN_GAMES,
  }
}

/** One season of home court, with the rested home team beside it when it is countable. */
export interface HomeCourtSeasonRow {
  season: string
  /** False for a season still being played: drawn hollow and kept out of the highs and lows. */
  complete: boolean
  home: { wins: number; games: number; pct: number } | null
  rested: { wins: number; games: number; pct: number } | null
  /** Rested home rate minus that season's home rate, both as printed (D-93). */
  gap: number | null
}

type SeasonRate = AnalysisResponse["seasonWinRates"][number]

/** Every season the backtest has, oldest first. A season without a home figure is null, never 0. */
export function homeCourtSeasons(analysis: Pick<AnalysisResponse, "seasonWinRates">): HomeCourtSeasonRow[] {
  return [...(analysis.seasonWinRates ?? [])]
    .sort((a, b) => a.season.localeCompare(b.season))
    .map((s: SeasonRate) => {
      const homeGames = Number.isFinite(s.homeGames) ? s.homeGames : 0
      const homeWins = Number.isFinite(s.homeWins) ? s.homeWins : 0
      const home = homeGames > 0 && Number.isFinite(s.homeBaselinePct) ? { wins: homeWins, games: homeGames, pct: s.homeBaselinePct } : null
      const rested = s.games > 0 ? { wins: s.restedTeamWins, games: s.games, pct: s.winPct } : null
      return {
        season: s.season,
        complete: s.isComplete === true,
        home,
        rested,
        gap: home && rested ? liftOverBaseline(rested.pct, home.pct) : null,
      }
    })
}

/** The highest and lowest home rate among finished seasons. */
export function homeCourtExtremes(rows: readonly HomeCourtSeasonRow[]) {
  const done = rows.filter((r) => r.complete && r.home)
  if (done.length < 2) return null
  let high = done[0]
  let low = done[0]
  for (const r of done) {
    if (r.home!.pct > high.home!.pct) high = r
    if (r.home!.pct < low.home!.pct) low = r
  }
  return { high, low, seasons: done.length }
}

/** The checks on the home edge: home win rate in other groups of games (published). */
export const HOME_EDGE_CHECKS = Object.freeze([
  { label: "Both teams had travelled in", ...HOME_REST_CONFOUND.bothTravelledIn },
  { label: "Home team had flown farther", ...HOME_REST_CONFOUND.homeFlewFarther },
  { label: "Home team travelled in on a back-to-back", ...HOME_REST_CONFOUND.homeTravelledInOnBackToBack },
])

