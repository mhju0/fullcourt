import { describe, expect, it } from "vitest"

import { stripFacts } from "@/components/nights/strip"
import { releaseAnalysis, releaseGame } from "../../../e2e/fixtures/release-data"
import {
  answerWords, dayMark, gameAnswer, historyLine, matchupWords, nightCounts, rankGames, teamCity,
} from "@/lib/night-answer"
import type { GameResponse } from "@/types"

const game = (id: number, patch: Partial<GameResponse> = {}): GameResponse => ({ ...releaseGame("2026-10-20"), id, ...patch })
const ra = (differential: number, advantageTeam: "home" | "away" | "neutral") => ({ restAdvantage: { differential, advantageTeam } })

describe("gameAnswer", () => {
  it("calls only the rested team at home with a gap of 3 or more", () => {
    expect(gameAnswer(game(1, ra(3.4, "home")))).toMatchObject({ kind: "home", size: "medium", call: "medium" })
    expect(gameAnswer(game(1, ra(5, "home")))).toMatchObject({ size: "large", call: "large" })
    expect(gameAnswer(game(1, ra(2.9, "home")))).toMatchObject({ size: "small", call: null })
    expect(gameAnswer(game(1, ra(-6, "away")))).toMatchObject({ kind: "away", size: "large", call: null })
    expect(gameAnswer(game(1, { ...ra(6, "home"), neutralCity: "Mexico City" }))).toMatchObject({ kind: "home", call: null })
  })

  it("reads a gap under 0.5 as even, and no reading as missing", () => {
    expect(gameAnswer(game(1, ra(0.2, "home"))).kind).toBe("even")
    expect(gameAnswer(game(1, ra(0, "neutral"))).kind).toBe("even")
    expect(gameAnswer(game(1, { restAdvantage: null })).kind).toBe("missing")
  })

  it("lets a pending Cup schedule outrank a stale rest pair", () => {
    const held = game(1, { ...ra(7.8, "home"), cupSchedulePending: { home: true, away: false } })
    expect(gameAnswer(held)).toMatchObject({ kind: "cup", size: null, call: null, rested: null })
  })
})

describe("the night in numbers", () => {
  const night = [
    game(1, ra(1, "home")),
    game(2, ra(5.5, "home")),
    game(3, ra(-3.2, "away")),
    game(4, ra(3.1, "home")),
    game(5, { restAdvantage: null }),
    game(6, { ...ra(4, "home"), cupSchedulePending: { home: false, away: true } }),
    game(7, ra(0.1, "neutral")),
  ]

  it("counts the called games, the rested visitors and the games without a reading apart", () => {
    expect(nightCounts(night)).toEqual({ games: 7, measured: 5, clearHomeRested: 2, clearVisitorRested: 1, cup: 1, missing: 1 })
  })

  it("orders called games by gap, then other rested sides, even, missing, and Cup last", () => {
    expect(rankGames(night).map((g) => g.id)).toEqual([2, 4, 3, 1, 7, 5, 6])
  })
})

describe("dayMark", () => {
  it("reads a night with games but no measured game as unmeasured, never 0", () => {
    expect(dayMark(undefined)).toEqual({ kind: "off" })
    expect(dayMark({ date: "2026-10-20", gameCount: 0, clearHomeRested: 0, measuredGames: 0 })).toEqual({ kind: "off" })
    expect(dayMark({ date: "2026-10-20", gameCount: 3, clearHomeRested: 0, measuredGames: 0 })).toEqual({ kind: "unmeasured", games: 3 })
    expect(dayMark({ date: "2026-10-20", gameCount: 3, clearHomeRested: 0, measuredGames: 3 })).toEqual({ kind: "measured", games: 3, clearHomeRested: 0, projected: false })
    expect(dayMark({ date: "2026-10-20", gameCount: 3, clearHomeRested: 1, measuredGames: 3, projected: true }))
      .toEqual({ kind: "measured", games: 3, clearHomeRested: 1, projected: true })
  })
})

describe("historyLine", () => {
  it("reads a called game against home court, with both counts", () => {
    const line = historyLine(gameAnswer(game(1, ra(3.4, "home"))), null, releaseAnalysis)
    expect(line).toMatchObject({ kind: "called", quiet: false, rate: { pct: 64, n: 200 }, base: { pct: 60, n: 5000 } })
    expect(line!.text).not.toMatch(/50/)
  })

  it("reads a rested visitor against any visitor, quietly", () => {
    expect(historyLine(gameAnswer(game(1, ra(-5.6, "away"))), null, releaseAnalysis))
      .toMatchObject({ kind: "visitor", quiet: true, rate: { pct: 41, n: 700 }, base: { pct: 40, n: 5000 } })
  })

  it("has no history at a neutral site, and none without the backtest", () => {
    expect(historyLine(gameAnswer(game(1, ra(5.6, "home"))), "Mexico City", releaseAnalysis)).toMatchObject({ kind: "neutral" })
    expect(historyLine(gameAnswer(game(1, ra(5.6, "home"))), null, undefined)).toBeNull()
    expect(historyLine(gameAnswer(game(1, ra(0.1, "neutral"))), null, releaseAnalysis)).toBeNull()
  })
})

describe("words", () => {
  it("names a team by its city, and the two Los Angeles teams by nickname", () => {
    expect(teamCity({ abbreviation: "BOS", city: "Boston", name: "Celtics" })).toBe("Boston")
    expect(teamCity({ abbreviation: "LAL", city: "Los Angeles", name: "Lakers" })).toBe("LA Lakers")
    expect(matchupWords(game(1))).toBe("Brooklyn at Boston")
    expect(matchupWords(game(1, { neutralCity: "Paris" }))).toBe("Brooklyn vs Boston")
  })

  it("describes estimated travel and venue clocks without claiming flights or physical adjustment", () => {
    const base = game(1, ra(3.4, "home"))
    const away = { ...base.awayFatigue!, isBackToBack: false, travelDistanceMiles: 6001, hasTimeZoneDisplacement: true }
    const g = { ...base, awayFatigue: away }
    expect(answerWords(g, gameAnswer(g), { past: false, short: true }).body)
      .toBe("Brooklyn has an estimated 6,001 miles of travel in seven days and is playing at least two time zones from home.")
    const nearby = { ...g, awayFatigue: { ...away, travelDistanceMiles: 200, hasTimeZoneDisplacement: false } }
    expect(answerWords(nearby, gameAnswer(nearby), { past: true, short: true }).body)
      .toBe("Brooklyn had an estimated 200 miles of travel in seven days.")
  })

  it("puts a past night in the past tense", () => {
    const g = game(1, ra(3.4, "home"))
    expect(answerWords(g, gameAnswer(g), { past: false }).head).toBe("Boston is clearly more rested.")
    expect(answerWords(g, gameAnswer(g), { past: true }).head).toBe("Boston was clearly more rested.")
    expect(answerWords(g, gameAnswer(g), { past: false, short: true }).body).toBe("Brooklyn played last night.")
  })
})

describe("strip travel caption", () => {
  it("identifies the seven-day estimate in the strip's words", () => {
    const fatigue = { ...game(1, {}).homeFatigue!, travelDistanceMiles: 1234 }
    for (const past of [true, false]) {
      expect(stripFacts(fatigue, past)).toContain("1,234 mi of estimated travel in 7 days")
    }
  })
})
