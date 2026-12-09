/**
 * The figures on the Absences page (ADR 0017; D-175), from the published availability study.
 * Retrospective only: who sat is known because the game was played, so none of it forecasts.
 * Pure, so the page's rules are tested without a page.
 */
import {
  AVAILABILITY_EFFECTS,
  AVAILABILITY_SAMPLE,
  AVAILABILITY_TREND_SEASONS,
  type BestOutSeason,
} from "@/lib/availability-facts"
import { NBA_SEASONS } from "@/lib/nba-season"

/** A season with fewer team-games than this is drawn hollow, as a small sample. */
export const SMALL_SAMPLE_TEAM_GAMES = 500

export type EffectKey = "bestPlayerOut" | "homeCourt" | "backToBack" | "visitingAltitude" | "priorOvertime"

export interface EffectRow {
  key: EffectKey
  label: string
  /** Size, in points of final margin. */
  points: number
  /** Which way it moves the margin of the team carrying it. Home court is the one that helps. */
  direction: "helps" | "hurts"
}

const EFFECTS: readonly Omit<EffectRow, "points">[] = [
  { key: "bestPlayerOut", label: "Best player out", direction: "hurts" },
  { key: "homeCourt", label: "Home court, for the home team", direction: "helps" },
  { key: "backToBack", label: "On a back-to-back", direction: "hurts" },
  { key: "visitingAltitude", label: "Visiting altitude", direction: "hurts" },
  { key: "priorOvertime", label: "Off an overtime game", direction: "hurts" },
]

/** The stored effects are sizes; the direction gives each its sign. */
export function effectRows(effects: Record<EffectKey, { points: number }> = AVAILABILITY_EFFECTS): EffectRow[] {
  return EFFECTS.map((e) => ({ ...e, points: effects[e.key].points }))
}

/** "−3.03 pts" for a cost, "+2.70 pts" for home court. */
export function signedPoints(row: Pick<EffectRow, "points" | "direction">, digits = 2): string {
  const v = row.points.toFixed(digits)
  return `${row.direction === "helps" ? "+" : "−"}${v} pts`
}

/** A round axis end above the largest effect, so no bar is drawn as the whole track. */
export function effectScale(rows: readonly { points: number }[]): number {
  return Math.ceil(Math.max(3, ...rows.map((r) => r.points)) * 2 + 0.5) / 2
}

export interface AbsenceSeason {
  label: string
  /** Share of team-games with the best player out, 0-100; null when the season is not measured. */
  v: number | null
  kind: "plain" | "thin" | "none"
  /** Team-games the share is measured on. */
  n: number
}

/**
 * One entry per season from the study's first season to the newest season the site knows, so
 * seasons with no eligible sample show as gaps rather than closing up.
 */
export function absenceSeasons(
  rows: readonly BestOutSeason[] = AVAILABILITY_TREND_SEASONS,
  firstSeason: string = AVAILABILITY_SAMPLE.firstSeason,
  seasons: readonly string[] = NBA_SEASONS,
): AbsenceSeason[] {
  const by = new Map(rows.map((r) => [r.season, r]))
  return seasons
    .filter((s) => s >= firstSeason)
    .map((label) => {
      const r = by.get(label)
      if (!r || r.teamGames <= 0) return { label, v: null, kind: "none" as const, n: 0 }
      return { label, v: r.rate * 100, kind: r.teamGames < SMALL_SAMPLE_TEAM_GAMES ? "thin" as const : "plain" as const, n: r.teamGames }
    })
}

/** Runs of consecutive unmeasured seasons, as [first, last] labels. */
export function unmeasuredRuns(items: readonly AbsenceSeason[]): [string, string][] {
  const runs: [string, string][] = []
  let start: string | null = null
  let prev: string | null = null
  for (const it of items) {
    if (it.kind === "none") {
      if (start === null) start = it.label
      prev = it.label
    } else if (start !== null) {
      runs.push([start, prev!])
      start = prev = null
    }
  }
  if (start !== null) runs.push([start, prev!])
  return runs
}

/** The first well-sampled season and the newest measured one, for the sentence above the strip. */
export function seasonEnds(items: readonly AbsenceSeason[]) {
  const measured = items.filter((i) => i.kind === "plain")
  return { first: measured[0] ?? null, last: measured.at(-1) ?? null }
}
