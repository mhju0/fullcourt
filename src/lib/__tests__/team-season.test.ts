import { describe, expect, it } from "vitest"

import { decodeStrip, encodeMark } from "@/lib/league-strip"
import { teamCity } from "@/lib/night-answer"
import type { CalendarDay } from "@/lib/team-calendar"
import {
  finalWords, gameWords, nextGameIndex, opponentParts, recordByRest, restFacts, scheduleRank, seasonTally, tallyWords, teamGames, venueBaselines,
} from "@/lib/team-season"
import type { AnalysisResponse, RestAdvantage, TeamScheduleGame } from "@/types"

const DEN = { abbreviation: "DEN", city: "Denver", name: "Nuggets" }
const opp = (abbreviation: string, city: string) => ({ id: 1, abbreviation, city, name: "X" })

let nextId = 1
function game(over: Partial<TeamScheduleGame> & { ra?: RestAdvantage | null } = {}): TeamScheduleGame {
  const { ra, ...rest } = over
  return {
    id: nextId++, date: "2026-11-01", tipOffEt: null, tipOffUtc: null, status: "final", isHome: true, neutralCity: null,
    opponent: opp("BOS", "Boston"), teamScore: 110, opponentScore: 100, restAdvantage: ra === undefined ? null : ra,
    projectedFatigue: false, ...rest,
  }
}
const home = (differential: number): RestAdvantage => ({ differential, advantageTeam: "home" })
const away = (differential: number): RestAdvantage => ({ differential, advantageTeam: "away" })

describe("a team's games, from its side", () => {
  it("reads the board's mark: teal at home with a gap of 3+, orange for the visitor facing it", () => {
    const [called, facing, small, visitorRested] = teamGames([
      game({ isHome: true, ra: home(4) }),
      game({ isHome: false, ra: home(6) }),
      game({ isHome: true, ra: home(1) }),
      game({ isHome: false, ra: away(6) }),
    ])
    expect([called.sign, called.role, called.call]).toEqual([1, "rest", "medium"])
    expect([facing.sign, facing.role, facing.call]).toEqual([-1, "tired", "large"])
    expect([small.sign, small.role]).toEqual([1, null])
    // A rested visitor is drawn in ink and never called (ADR 0017).
    expect([visitorRested.sign, visitorRested.role, visitorRested.call]).toEqual([1, null, null])
  })

  it("never marks a neutral site, and keeps the pair home-relative there", () => {
    const [g] = teamGames([game({ isHome: true, neutralCity: "Mexico City", ra: home(6) })])
    expect([g.sign, g.role, g.call]).toEqual([1, null, null])
  })

  it("shows no rest pair for a Cup-pending game, even when a stale one is still on the row", () => {
    const [g] = teamGames([game({ cupSchedulePending: true, ra: home(6) })])
    expect([g.kind, g.sign, g.size, g.role]).toEqual(["cup", null, null, null])
  })

  it("tells about even from not measured", () => {
    const [even, missing] = teamGames([game({ ra: { differential: 0.2, advantageTeam: "neutral" } }), game({ ra: null })])
    expect([even.kind, even.sign]).toEqual(["even", 0])
    expect([missing.kind, missing.sign]).toEqual(["missing", null])
  })
})

describe("the next game", () => {
  it("is the first scheduled or live game from today, never a postponed one", () => {
    const list = [
      game({ date: "2026-12-01", status: "final" }),
      game({ date: "2026-12-09", status: "postponed" }),
      game({ date: "2026-12-10", status: "scheduled" }),
    ]
    expect(nextGameIndex(list, "2026-12-09")).toBe(2)
    expect(nextGameIndex(list.slice(0, 2), "2026-12-09")).toBe(-1)
  })
})

describe("the calendar's words (D-164)", () => {
  it("says vs at home, at on the road, and stars a neutral site", () => {
    expect(opponentParts(game({ isHome: true }))).toEqual({ where: "vs", code: "BOS" })
    expect(opponentParts(game({ isHome: false }))).toEqual({ where: "at", code: "BOS" })
    expect(opponentParts(game({ isHome: true, neutralCity: "Paris" }))).toEqual({ where: "vs", code: "BOS*" })
  })

  it("tallies more rest, even and less rest for games played and games to come, apart", () => {
    const list = teamGames([
      game({ isHome: true, ra: home(4) }),
      game({ isHome: false, ra: home(6) }),
      game({ isHome: false, ra: home(2) }),
      game({ isHome: true, ra: home(0.2) }),
      game({ isHome: true, ra: null }),
      game({ status: "scheduled", teamScore: null, opponentScore: null, isHome: true, ra: home(5) }),
    ])
    expect(seasonTally(list)).toEqual({ played: { up: 1, even: 1, down: 2 }, toCome: { up: 1, even: 0, down: 0 }, unread: 1 })
    expect(tallyWords(list)).toEqual({
      head: "Less rest than the opponent in 2 games so far, more rest in 1.",
      detail: "4 games played, about even in 1. Still to come: more rest in 1, about even in 0, less rest in 0. 1 game has no rest reading.",
    })
    expect(tallyWords(list.slice(0, 1)).head).toBe("More rest than the opponent in 1 game, less rest in 0.")
    expect(tallyWords([]).head).toBe("No games played yet.")
  })

  it("names the neutral site and reads a final as a neutral score, never won or lost", () => {
    const [g] = teamGames([game({ neutralCity: "Mexico City", isHome: false, teamScore: 98, opponentScore: 104, ra: away(1) })])
    const words = gameWords(DEN, g, teamCity)
    expect(words).toContain("against Boston in Mexico City")
    expect(words).toContain("Final: Denver 98, Boston 104")
    expect(words).not.toMatch(/\b(won|lost|win|loss|W|L)\b/i)
  })

  it("puts the visitor first in the score sentence", () => {
    expect(finalWords(game({ isHome: true, teamScore: 110, opponentScore: 100 }), DEN, teamCity)).toBe("Final: Boston 100, Denver 110")
    expect(finalWords(game({ isHome: false, teamScore: 110, opponentScore: 100, overtimePeriods: 2 }), DEN, teamCity)).toBe("Final: Denver 110, Boston 100 (2OT)")
  })

  it("labels a projected game, and says nothing about rest for a Cup-pending one", () => {
    const [projected, cup] = teamGames([
      game({ status: "scheduled", teamScore: null, opponentScore: null, projectedFatigue: true, ra: home(4) }),
      game({ status: "scheduled", teamScore: null, opponentScore: null, projectedFatigue: true, cupSchedulePending: true, ra: home(4) }),
    ])
    expect(gameWords(DEN, projected, teamCity)).toContain("Projected from the schedule.")
    expect(gameWords(DEN, cup, teamCity)).toContain("Rest gap coming once the Cup schedule is set")
    expect(gameWords(DEN, cup, teamCity)).not.toContain("Projected")
  })
})

describe("record by rest", () => {
  it("splits games played by venue and rest, leaving out neutral sites and unread games", () => {
    const record = recordByRest(teamGames([
      game({ isHome: true, ra: home(4), teamScore: 110, opponentScore: 100 }),
      game({ isHome: true, ra: home(1), teamScore: 90, opponentScore: 100 }),
      game({ isHome: false, ra: home(4), teamScore: 120, opponentScore: 100 }),
      game({ isHome: true, neutralCity: "Paris", ra: home(4) }),
      game({ isHome: true, cupSchedulePending: true, ra: home(4) }),
      game({ status: "scheduled", teamScore: null, opponentScore: null, ra: home(4) }),
    ]))
    const up = record.rows.find((r) => r.key === "up")!
    const down = record.rows.find((r) => r.key === "down")!
    expect(up.home).toEqual({ games: 2, wins: 1 })
    expect(down.road).toEqual({ games: 1, wins: 1 })
    expect(record.rows.find((r) => r.key === "even")!.home).toEqual({ games: 0, wins: 0 })
    expect([record.counted, record.neutral, record.unread]).toEqual([3, 1, 1])
  })

  it("reads against what any home team and any visitor win, with the count", () => {
    expect(venueBaselines(undefined)).toBeNull()
    const analysis = { venueBaseline: { games: 47_431, homeWinPct: 60.1, roadWinPct: 39.9 } } as unknown as AnalysisResponse
    expect(venueBaselines(analysis)).toEqual({ home: { pct: 60.1, n: 47_431 }, road: { pct: 39.9, n: 47_431 } })
  })
})

describe("schedule rank", () => {
  const teams = [
    { abbreviation: "BOS", netEdgeGames: 5, favorableGames: 20, unfavorableGames: 15 },
    { abbreviation: "DEN", netEdgeGames: 2, favorableGames: 18, unfavorableGames: 16 },
    { abbreviation: "NYK", netEdgeGames: 5, favorableGames: 19, unfavorableGames: 14 },
    { abbreviation: "UTA", netEdgeGames: null, favorableGames: null, unfavorableGames: null },
  ]
  it("ranks by net edge games among measured teams, ties sharing a rank", () => {
    expect(scheduleRank(teams, "DEN")).toEqual({ rank: 3, of: 3, favorable: 18, unfavorable: 16 })
    expect(scheduleRank(teams, "NYK")?.rank).toBe(1)
  })
  it("is null for an unmeasured team, not a zero", () => {
    expect(scheduleRank(teams, "UTA")).toBeNull()
  })
})

describe("restFacts: the schedule facts beside a game", () => {
  const day = (over: Partial<CalendarDay>): CalendarDay => ({
    date: "2026-11-05", game: game({ date: "2026-11-05" }), pending: false, daysOff: 2, backToBack: false, fourInSix: false, ...over,
  })
  it("states days off, singular and plural", () => {
    expect(restFacts(day({ daysOff: 1 }))).toBe("1 day off")
    expect(restFacts(day({ daysOff: 3 }))).toBe("3 days off")
  })
  it("says back-to-back instead of zero days off", () => {
    expect(restFacts(day({ daysOff: 0, backToBack: true }))).toBe("back-to-back")
  })
  it("adds the fourth game in six nights", () => {
    expect(restFacts(day({ daysOff: 0, backToBack: true, fourInSix: true }))).toBe("back-to-back, 4th game in 6 nights")
    expect(restFacts(day({ daysOff: 1, fourInSix: true }))).toBe("1 day off, 4th game in 6 nights")
  })
  it("names the season opener", () => {
    expect(restFacts(day({ daysOff: null }))).toBe("first game of the season")
  })
  it("states nothing on an off day, a pending Cup date or a held game", () => {
    expect(restFacts(undefined)).toBe("")
    expect(restFacts(day({ game: null }))).toBe("")
    expect(restFacts(day({ pending: true }))).toBe("")
    expect(restFacts(day({ game: game({ status: "postponed" }) }))).toBe("")
  })
})

describe("sideMark: Team and League mark a game the same way", () => {
  it("round-trips every mark through League's strip encoding", () => {
    const games = teamGames([
      game({ isHome: true, ra: home(4) }), game({ isHome: false, ra: home(6) }), game({ isHome: true, ra: home(1) }),
      game({ isHome: false, ra: away(6) }), game({ isHome: true, ra: away(2) }), game({ isHome: true, ra: { differential: 0.2, advantageTeam: "neutral" } }),
      game({ isHome: true, ra: null }), game({ isHome: true, ra: home(6), cupSchedulePending: true }),
      game({ isHome: true, neutralCity: "Las Vegas", ra: home(6) }),
    ])
    const strip = games.map((g) => encodeMark(g)).join("")
    expect(strip).toBe("BZacx=.uc")
    decodeStrip(strip).forEach((m, i) => {
      expect({ sign: m.sign, size: m.size, role: m.role, call: m.call }).toEqual({ sign: games[i].sign, size: games[i].size, role: games[i].role, call: games[i].call })
    })
  })
})
