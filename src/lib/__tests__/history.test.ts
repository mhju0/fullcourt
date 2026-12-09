import { describe, expect, it } from "vitest"

import {
  at, dotFigure, eraRows, homeCourtExtremes, homeCourtSeasons, homeRows, ladderScale, liftOf, roadAll, roadRows, signedLift,
  verdict, VERDICT_MIN_GAMES,
} from "@/lib/history"
import { RESTED_ON_ROAD, REST_SPLIT_BASELINE } from "@/lib/rest-split-facts"
import type { AnalysisResponse } from "@/types"

const base = { games: 47431, homeWins: 28399, homeWinPct: 59.9, roadWinPct: 40.1 }
const gapRanges: AnalysisResponse["gapRanges"] = [
  { key: "small", min: 0.5, max: 3, games: 17478, restedTeamWins: 10445, winPct: 59.8 },
  { key: "medium", min: 3, max: 5, games: 6899, restedTeamWins: 4272, winPct: 61.9 },
  { key: "large", min: 5, max: null, games: 3904, restedTeamWins: 2543, winPct: 65.1 },
]

describe("the lift over a baseline", () => {
  it("is the two printed rates subtracted, so the row's arithmetic holds (D-93)", () => {
    const lift = liftOf(2543, 3904, 65.1, 59.9)!
    expect(lift.est).toBe(5.2)
    expect(lift.lo).toBeLessThan(lift.est)
    expect(lift.hi).toBeGreaterThan(lift.est)
  })

  it("has no lift without games", () => {
    expect(liftOf(0, 0, 0, 59.9)).toBeNull()
  })
})

describe("the plain verdict", () => {
  it("says too few games below the floor, whatever the interval says", () => {
    expect(verdict({ est: 6.3, lo: 0.2, hi: 12.5 }, VERDICT_MIN_GAMES - 1, "visiting")).toBe("Too few games to say")
  })

  it("says about the same when the interval crosses 0", () => {
    expect(verdict({ est: -0.1, lo: -0.8, hi: 0.6 }, 17478, "home")).toBe("About the same as any home team")
  })

  it("says clearly more, in wins per 100, when the interval clears 0", () => {
    expect(verdict({ est: 5.2, lo: 3.7, hi: 6.7 }, 3904, "home")).toBe("Clearly more than any home team, about 5 more wins per 100")
    expect(verdict({ est: 0.4, lo: 0.1, hi: 0.7 }, 9000, "home")).toBe("Clearly more than any home team, by less than 1 win per 100")
    expect(verdict({ est: -2, lo: -3, hi: -1 }, 9000, "visiting")).toBe("Clearly fewer than any visiting team, about 2 fewer wins per 100")
  })
})

describe("the rows", () => {
  it("reads the rested team at home from the live backtest, against any home team", () => {
    const rows = homeRows({ gapRanges, venueBaseline: base })
    expect(rows.map((r) => [r.label, r.games, r.lift.est, r.verdict])).toEqual([
      ["A bit more rested", 17478, -0.1, "About the same as any home team"],
      ["Clearly more rested", 6899, 2, "Clearly more than any home team, about 2 more wins per 100"],
      ["Much more rested", 3904, 5.2, "Clearly more than any home team, about 5 more wins per 100"],
    ])
    expect(rows.every((r) => !r.visitor)).toBe(true)
  })

  it("reads the rested visitor from the published measurement, against any visitor", () => {
    const rows = roadRows()
    expect(rows.map((r) => r.games)).toEqual(RESTED_ON_ROAD.ranges.map((r) => r.games))
    expect(rows.every((r) => r.visitor && r.basePct === REST_SPLIT_BASELINE.roadWinPct)).toBe(true)
    // The much more rested visitor is a few hundred games: never read as clearly anything.
    const large = rows.find((r) => r.key === "road-large")!
    expect(large.games).toBeLessThan(VERDICT_MIN_GAMES)
    expect(large.verdict).toBe("Too few games to say")
    expect(large.thin).toBe(true)
    expect(roadAll()!.games).toBe(RESTED_ON_ROAD.games)
  })

  it("reads each era against its own visitor baseline", () => {
    const eras = eraRows()
    expect(eras.length).toBeGreaterThan(1)
    for (const e of eras) expect(e.lift.est).toBe(Math.round((e.winPct - e.basePct) * 10) / 10)
  })

  it("has no home rows without a baseline", () => {
    expect(homeRows({ gapRanges, venueBaseline: { ...base, games: 0 } })).toEqual([])
  })
})

describe("the ladder scale", () => {
  it("always holds 0 and every value drawn, in even steps", () => {
    const rows = homeRows({ gapRanges, venueBaseline: base })
    for (const whiskers of [false, true]) {
      const s = ladderScale([...rows, ...roadRows(), ...eraRows()], whiskers)
      expect(s.ticks).toContain(0)
      expect(s.min).toBeLessThanOrEqual(0)
      for (const r of rows) {
        expect(r.lift.est).toBeGreaterThanOrEqual(s.min)
        expect(r.lift.est).toBeLessThanOrEqual(s.max)
      }
      const steps = new Set(s.ticks.slice(1).map((t, i) => t - s.ticks[i]))
      expect(steps.size).toBe(1)
    }
  })

  it("places 0 where the scale puts it, not at a fixed point", () => {
    expect(at({ min: -2, max: 8, ticks: [] }, 0)).toBe(20)
    expect(at({ min: -4, max: 12, ticks: [] }, 0)).toBe(25)
    expect(at({ min: -4, max: 12, ticks: [] }, 40)).toBe(100)
  })

  it("prints a signed lift with a true minus sign", () => {
    expect(signedLift(5.2)).toBe("+5.2")
    expect(signedLift(-1.3)).toBe("−1.3")
    expect(signedLift(0.01)).toBe("0.0")
  })
})

describe("the 100-dot picture", () => {
  it("compares the much more rested home team with any home team, and says when it clears", () => {
    const fig = dotFigure({ gapRanges, venueBaseline: base })!
    expect(fig).toMatchObject({ base: 60, games: 3904, winPct: 65.1, clear: true, enough: true })
  })

  it("is absent without the large gap or a baseline", () => {
    expect(dotFigure({ gapRanges: gapRanges.slice(0, 2), venueBaseline: base })).toBeNull()
    expect(dotFigure({ gapRanges, venueBaseline: { ...base, games: 0 } })).toBeNull()
  })
})

describe("home court by season", () => {
  const season = (s: string, homeBaselinePct: number, complete = true, games = 200) => ({
    season: s, homeGames: 1230, homeWins: Math.round(12.3 * homeBaselinePct), latestEvidenceDate: "2026-04-12",
    games, restedTeamWins: games ? 120 : 0, winPct: games ? 60 : 0, homeBaselinePct, isComplete: complete,
  })

  it("sorts oldest first and reads the difference from the printed rates", () => {
    const rows = homeCourtSeasons({ seasonWinRates: [season("2024-25", 55.2), season("1987-88", 67.9)] })
    expect(rows.map((r) => r.season)).toEqual(["1987-88", "2024-25"])
    expect(rows[1].gap).toBe(4.8)
  })

  it("keeps a season with no rested home games as null, never 0", () => {
    const [row] = homeCourtSeasons({ seasonWinRates: [season("2026-27", 46.4, false, 0)] })
    expect(row.rested).toBeNull()
    expect(row.gap).toBeNull()
    expect(row.home).not.toBeNull()
  })

  it("reads an older response without home figures as missing", () => {
    const legacy = { season: "2024-25", games: 200, restedTeamWins: 120, winPct: 60, homeBaselinePct: 55 }
    const [row] = homeCourtSeasons({ seasonWinRates: [legacy as AnalysisResponse["seasonWinRates"][number]] })
    expect(row.home).toBeNull()
    expect(row.complete).toBe(false)
  })

  it("takes its highs and lows from finished seasons only", () => {
    const rows = homeCourtSeasons({ seasonWinRates: [season("1987-88", 67.9), season("2023-24", 54.3), season("2026-27", 80, false)] })
    const ext = homeCourtExtremes(rows)!
    expect([ext.high.season, ext.low.season, ext.seasons]).toEqual(["1987-88", "2023-24", 2])
    expect(homeCourtExtremes(rows.slice(0, 1))).toBeNull()
  })
})
