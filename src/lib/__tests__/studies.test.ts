import { describe, expect, it } from "vitest"

import playerRest from "../../../public/data/player-rest.json"
import type { PlayerRestPayload } from "@/lib/player-rest"
import { PLAYOFF_GRIND_MATRIX } from "@/lib/playoff-rest-facts"
import { absenceFacts, MIN_REVIEWED_GAMES, officiatingFacts, playoffFacts, shootingFacts } from "@/lib/studies"

describe("the Studies tile figures (D-173)", () => {
  it("weights the all-series reference by series, from the published grind groups", () => {
    const f = playoffFacts()
    const cells = Object.values(PLAYOFF_GRIND_MATRIX)
    expect(f.base.n).toBe(cells.reduce((a, c) => a + c.n, 0))
    expect(f.base.pct).toBeCloseTo(cells.reduce((a, c) => a + c.winPct * c.n, 0) / f.base.n, 9)
    expect(f.long).toEqual({ winPct: PLAYOFF_GRIND_MATRIX.ownLowOppHigh.winPct, n: PLAYOFF_GRIND_MATRIX.ownLowOppHigh.n })
    expect(f.early).toEqual({ winPct: PLAYOFF_GRIND_MATRIX.ownLowOppLow.winPct, n: PLAYOFF_GRIND_MATRIX.ownLowOppLow.n })
  })

  it("takes the latest officiating season with enough reviewed endings", () => {
    const s = (season: string, gameCount: number, missed = 10, wrong = 5) => ({ season, gameCount, missed, wrong })
    expect(officiatingFacts([s("2023-24", 900), s("2024-25", 880), s("2025-26", MIN_REVIEWED_GAMES - 1)]))
      .toEqual({ season: "2024-25", missed: 10, wrong: 5, games: 880 })
    expect(officiatingFacts([s("2025-26", 12)])).toBeNull()
    expect(officiatingFacts([s("2024-25", 900, 0, 0)])).toBeNull()
  })

  it("reads the shooting tile from the last historical season, with no sample figures", () => {
    const f = shootingFacts(playerRest as unknown as PlayerRestPayload)!
    expect(f.last.players).toBe(f.last.higher + f.last.lower + f.last.same)
    expect(f.last.players).toBeGreaterThan(100)
    expect(shootingFacts(null)).toBeNull()
  })

  it("keeps the absence comparison on the published effects", () => {
    const f = absenceFacts()
    expect(f.bestOut).toBeGreaterThan(f.homeCourt)
    expect(f.games).toBeGreaterThan(20000)
  })
})
