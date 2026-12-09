import { gapRangeByKey, isCalledSide, winPct } from "@/lib/rest-advantage-evidence"
import type { RestAdvantage, ThresholdBucket } from "@/types"

// ─── Rest edge size ──────────────────────────────────────────────
//
// One definition for server code (the date index's clear-gap counts) and every screen, outside
// any client module.

/**
 * Where the rested home team's record steps up. Over every called game since 1985-86 it won about
 * 60% at any gap from 0.5 to 3, which is home court and nothing more, then about 62% from 3 to 5
 * and about 65% at 5 or more (D-96, D-101). A small gap earns no mark for that reason. Both lines
 * are thresholds the backtest already counts, so the rates the board quotes are published ones.
 * Both read the gap sizes' floors, so the board and every other tab share one definition.
 */
export const MEDIUM_REST_EDGE_THRESHOLD = gapRangeByKey("medium").min
export const LARGE_REST_EDGE_THRESHOLD = gapRangeByKey("large").min

export type RestEdgeSize = "medium" | "large"

/**
 * The size of edge the board marks, or null for none. Only the called side counts
 * (`isCalledSide`): a rested visitor still loses most often at every size, so marking one would
 * put the loudest badge on the row beside a team that usually loses.
 */
export function restEdgeSize(
  restAdvantage: RestAdvantage | null,
  neutralCity: string | null
): RestEdgeSize | null {
  if (restAdvantage === null || !isCalledSide(restAdvantage.advantageTeam, neutralCity !== null)) return null
  const gap = Math.abs(restAdvantage.differential)
  if (gap >= LARGE_REST_EDGE_THRESHOLD) return "large"
  if (gap >= MEDIUM_REST_EDGE_THRESHOLD) return "medium"
  return null
}

// Moved unchanged from `src/components/matchup-parts.tsx` when its last screen (Team) was rebuilt.

/**
 * Each size's record, from the backtest's cumulative buckets: large is the 5+ bucket as shipped,
 * medium is the 3+ bucket less the 5+ one. Null for a size whose buckets are missing or empty.
 */
export function restEdgeRates(
  thresholds: readonly ThresholdBucket[]
): Record<RestEdgeSize, { games: number; winPct: number } | null> {
  const at = (threshold: number) => thresholds.find((t) => t.threshold === threshold)
  const medium = at(MEDIUM_REST_EDGE_THRESHOLD)
  const large = at(LARGE_REST_EDGE_THRESHOLD)
  const rate = (games: number, wins: number) => (games > 0 ? { games, winPct: winPct(wins, games) } : null)
  return {
    medium: medium && large ? rate(medium.games - large.games, medium.restedTeamWins - large.restedTeamWins) : null,
    large: large ? rate(large.games, large.restedTeamWins) : null,
  }
}

/** Each size's name, as the old board's badge printed it. */
export const REST_EDGE_LABEL: Record<RestEdgeSize, string> = {
  medium: "MEDIUM REST EDGE",
  large: "LARGE REST EDGE",
}
