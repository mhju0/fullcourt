/**
 * The figures on the Studies tiles (D-173), each from the published source its study page reads.
 * Pure, so the tile numbers are tested without a page.
 */
import { AVAILABILITY_EFFECTS, AVAILABILITY_SAMPLE } from "@/lib/availability-facts"
import type { PlayerRestPayload } from "@/lib/player-rest"
import { PLAYOFF_GRIND_MATRIX } from "@/lib/playoff-rest-facts"
import { currentSeason, indexShooting, leagueSeasons } from "@/lib/shooting"
import type { LeagueSeason } from "@/lib/shooting"

export interface StudiesFacts {
  shooting: { last: LeagueSeason; current: { season: string; bothGroups: number } | null } | null
  playoffs: { long: { winPct: number; n: number }; early: { winPct: number; n: number }; base: { pct: number; n: number } }
  absences: { bestOut: number; homeCourt: number; backToBack: number; games: number; first: string; last: string }
  officiating: { season: string; missed: number; wrong: number; games: number } | null
}

/** A season needs this many reviewed endings to stand for the season on the tile. */
export const MIN_REVIEWED_GAMES = 50

export function shootingFacts(payload: PlayerRestPayload | null): StudiesFacts["shooting"] {
  if (!payload) return null
  const index = indexShooting(payload)
  const last = leagueSeasons(index).at(-1)
  if (!last) return null
  const current = currentSeason(index)
  return { last, current: current ? { season: current.season, bothGroups: current.bothGroups } : null }
}

/** Every home-court series in the four grind groups, weighted by series. */
export function playoffFacts(matrix = PLAYOFF_GRIND_MATRIX): StudiesFacts["playoffs"] {
  const cells = [matrix.ownLowOppLow, matrix.ownLowOppHigh, matrix.ownHighOppLow, matrix.ownHighOppHigh]
  const n = cells.reduce((a, c) => a + c.n, 0)
  return {
    long: { winPct: matrix.ownLowOppHigh.winPct, n: matrix.ownLowOppHigh.n },
    early: { winPct: matrix.ownLowOppLow.winPct, n: matrix.ownLowOppLow.n },
    base: { pct: cells.reduce((a, c) => a + c.winPct * c.n, 0) / n, n },
  }
}

export function absenceFacts(): StudiesFacts["absences"] {
  return {
    bestOut: AVAILABILITY_EFFECTS.bestPlayerOut.points,
    homeCourt: AVAILABILITY_EFFECTS.homeCourt.points,
    backToBack: AVAILABILITY_EFFECTS.backToBack.points,
    games: AVAILABILITY_SAMPLE.games,
    first: AVAILABILITY_SAMPLE.firstSeason,
    last: AVAILABILITY_SAMPLE.lastSeason,
  }
}

/** The latest season with enough reviewed endings, as missed calls and wrong whistles. */
export function officiatingFacts(seasons: readonly { season: string; missed: number; wrong: number; gameCount: number }[]): StudiesFacts["officiating"] {
  const full = seasons.filter((s) => s.gameCount >= MIN_REVIEWED_GAMES && s.missed + s.wrong > 0)
  const latest = full.sort((a, b) => a.season.localeCompare(b.season)).at(-1)
  return latest ? { season: latest.season, missed: latest.missed, wrong: latest.wrong, games: latest.gameCount } : null
}
