import { describe, expect, it } from "vitest"

import {
  calendarDays, leagueRanking, leagueSeason, MIN_RATE_GAMES, sortRows, sortState, verdict, workloadRows, worthBreakdown,
} from "@/lib/league"
import { decodeStrip, teamStrips } from "@/lib/league-strip"
import { scheduleValueWins } from "@/lib/schedule-value"
import type { SeasonReportTeamLabelled } from "@/lib/season-report"
import { scheduleRank } from "@/lib/team-season"
import type { ScheduleDisparityTeam } from "@/types"

const team = (abbreviation: string, netEdgeGames: number | null, teamId = abbreviation.charCodeAt(0), netRestEdge = 0): ScheduleDisparityTeam => ({
  teamId, abbreviation, name: `${abbreviation} team`, netRestEdge,
  favorableGames: netEdgeGames === null ? null : Math.max(netEdgeGames, 0) + 10,
  unfavorableGames: netEdgeGames === null ? null : Math.max(-netEdgeGames, 0) + 10,
  netEdgeGames, scheduleValueWins: null, bigFavorableGames: null, bigUnfavorableGames: null,
  backToBackEdge: 0, threeInFourEdge: 0, strip: "", stripNext: -1,
})

describe("leagueSeason: which season League shows", () => {
  const base = { urlSeason: "2026-27", explicit: false, latest: "2026-27", publicationError: false }
  it("opens on the newest published season when the newest is held, and says so", () => {
    expect(leagueSeason({ ...base, published: ["2022-23", "2024-25"] })).toEqual({
      season: "2024-25", held: false, fellBack: true, previousPublished: "2024-25",
    })
  })
  it("opens on the current season once it is published", () => {
    expect(leagueSeason({ ...base, published: ["2025-26", "2026-27"] })).toMatchObject({ season: "2026-27", held: false, fellBack: false })
  })
  it("keeps a season named in the address, holding its results while unpublished", () => {
    expect(leagueSeason({ ...base, explicit: true, published: ["2025-26"] })).toEqual({
      season: "2026-27", held: true, fellBack: false, previousPublished: "2025-26",
    })
    expect(leagueSeason({ ...base, urlSeason: "2015-16", explicit: true, published: ["2025-26"] })).toMatchObject({ season: "2015-16", held: false })
  })
  it("never treats a failed publication check as published", () => {
    expect(leagueSeason({ ...base, explicit: true, published: undefined, publicationError: true })).toMatchObject({ season: "2026-27", held: true })
    expect(leagueSeason({ ...base, published: ["2026-27"], publicationError: true })).toMatchObject({ season: "2026-27", held: true })
  })
  it("holds the current season's results until publication is known", () => {
    expect(leagueSeason({ ...base, published: undefined })).toMatchObject({ season: "2026-27", held: true, fellBack: false })
  })
})

describe("leagueRanking", () => {
  it("ranks friendliest first, leaves unmeasured teams unranked at the end, and shares a rank on a tie", () => {
    const r = leagueRanking([team("ATL", null), team("BOS", 2), team("CHI", 2), team("DEN", -3), team("ELA", 0)])
    expect(r.unit).toBe("games")
    expect(r.rows.map((x) => [x.team.abbreviation, x.rank, x.value])).toEqual([
      ["BOS", 1, 2], ["CHI", 1, 2], ["ELA", 3, 0], ["DEN", 4, -3], ["ATL", null, null],
    ])
    expect(r.friendliest.map((x) => x.team.abbreviation)).toEqual(["BOS", "CHI"])
    expect(r.toughest.map((x) => x.team.abbreviation)).toEqual(["DEN"])
    expect(r.unmeasured).toBe(1)
  })
  it("prints the same ordinal Team prints for the same team", () => {
    const teams = [team("BOS", 5), team("CHI", 5), team("DEN", 1), team("ELA", -2)]
    for (const row of leagueRanking(teams).rows) expect(row.rank).toBe(scheduleRank(teams, row.team.abbreviation)?.rank)
  })
  it("ranks by net rest days while no team is measured", () => {
    const r = leagueRanking([team("ATL", null, 1, -2), team("BOS", null, 2, 4)])
    expect(r.unit).toBe("rest days")
    expect(r.rows.map((x) => [x.team.abbreviation, x.rank, x.value])).toEqual([["BOS", 1, 4], ["ATL", 2, -2]])
  })
  it("names no friendliest team when every schedule is level", () => {
    expect(leagueRanking([team("BOS", 1), team("CHI", 1)]).friendliest).toEqual([])
  })
})

const states = { restedHome: 10, neutralHome: 20, tiredHome: 11, restedRoad: 9, neutralRoad: 21, tiredRoad: 11 }
const reportTeam = (over: Partial<SeasonReportTeamLabelled> = {}): SeasonReportTeamLabelled => ({
  teamId: 1, abbreviation: "BOS", name: "Boston Celtics", restedGames: 25, restedWins: 17, restedWinPct: 68, tiredGames: 12, tiredWins: 3,
  tiredWinPct: 25, swing: 43, restStates: states, scheduleValueWins: Math.round(scheduleValueWins(states) * 100) / 100,
  travelMiles: 41000, backToBacks: 14, threeInFours: 0, jetLagGames: 6, ...over,
})

describe("workloadRows", () => {
  it("reads travel, time zones, worth and both records off the season report", () => {
    const [row] = workloadRows([reportTeam()])
    expect(row).toMatchObject({ miles: 41000, timeZones: 6, pricedGames: 82, restedHome: { games: 25, wins: 17 }, tiredRoad: { games: 12, wins: 3 } })
    expect(row.worth).toBeCloseTo(scheduleValueWins(states), 2)
  })
  it("gives a team with no counted game no figures, not zeros", () => {
    const none = { restedHome: 0, neutralHome: 0, tiredHome: 0, restedRoad: 0, neutralRoad: 0, tiredRoad: 0 }
    const [row] = workloadRows([reportTeam({ restStates: none, scheduleValueWins: 0, travelMiles: 0, backToBacks: 0, jetLagGames: 0 })])
    expect(row).toMatchObject({ miles: null, timeZones: null, worth: null })
  })
  it("adds up worth from each state's league-wide lift", () => {
    const parts = worthBreakdown(states)
    expect(parts.map((p) => p.games)).toEqual([10, 20, 11, 9, 21, 11])
    expect(parts.reduce((a, p) => a + p.wins, 0)).toBeCloseTo(scheduleValueWins(states), 10)
  })
})

describe("sorting the team table", () => {
  const rows = workloadRows([
    reportTeam({ abbreviation: "BOS", name: "Boston", travelMiles: 30000 }),
    reportTeam({ abbreviation: "ATL", name: "Atlanta", travelMiles: 50000, restedGames: 5, restedWins: 5 }),
    reportTeam({ abbreviation: "CHI", name: "Chicago", travelMiles: 40000, restedGames: 30, restedWins: 12 }),
  ])
  it("sorts by name by default and by each column with its natural direction", () => {
    expect(sortState(null, null)).toEqual({ key: "team", dir: "asc" })
    expect(sortState("travel", null)).toEqual({ key: "travel", dir: "desc" })
    expect(sortState("nope", "asc")).toEqual({ key: "team", dir: "asc" })
    expect(sortRows(rows, "team", "asc").map((r) => r.abbreviation)).toEqual(["ATL", "BOS", "CHI"])
    expect(sortRows(rows, "travel", "desc").map((r) => r.abbreviation)).toEqual(["ATL", "CHI", "BOS"])
  })
  it(`puts a team with fewer than ${MIN_RATE_GAMES} games last whichever way a rate column sorts`, () => {
    expect(sortRows(rows, "rah", "desc").map((r) => r.abbreviation)).toEqual(["BOS", "CHI", "ATL"])
    expect(sortRows(rows, "rah", "asc").map((r) => r.abbreviation)).toEqual(["CHI", "BOS", "ATL"])
  })
})

describe("verdict: a plain word read against the baseline", () => {
  it("says clearly more, clearly fewer or about the same from the 95% interval", () => {
    expect(verdict({ games: 100, wins: 80 }, 60, "home")).toBe("Clearly more than any home team")
    expect(verdict({ games: 100, wins: 40 }, 60, "home")).toBe("Clearly fewer than any home team")
    expect(verdict({ games: 40, wins: 25 }, 60, "home")).toBe("About the same as any home team")
    expect(verdict({ games: 40, wins: 10 }, 40, "visiting")).toBe("About the same as any visiting team")
  })
  it("gives no verdict on too few games", () => {
    expect(verdict({ games: MIN_RATE_GAMES - 1, wins: 19 }, 60, "home")).toBeNull()
  })
})

describe("calendarDays", () => {
  it("fills the days without a played game in as days with no games", () => {
    expect(calendarDays([
      { date: "2025-10-21", games: 2, avgFatigue: 1, backToBacks: 0 },
      { date: "2025-10-24", games: 3, avgFatigue: 1, backToBacks: 4 },
    ])).toEqual([
      { date: "2025-10-21", games: 2, backToBacks: 0 },
      { date: "2025-10-22", games: 0, backToBacks: 0 },
      { date: "2025-10-23", games: 0, backToBacks: 0 },
      { date: "2025-10-24", games: 3, backToBacks: 4 },
    ])
    expect(calendarDays([])).toEqual([])
  })
})

describe("teamStrips: every team's season as marks", () => {
  const g = (date: string, homeTeamId: number, awayTeamId: number, home: string | null, away: string | null, extra = {}) => ({
    date, status: "final", homeTeamId, awayTeamId, homeFatigueScore: home, awayFatigueScore: away, ...extra,
  })
  it("marks each game from each team's side, in date order, and finds the next game", () => {
    const strips = teamStrips([
      g("2026-10-21", 1, 2, "1", "5"), // home rested by 4: teal for 1, orange for 2
      g("2026-10-23", 2, 1, "2", "3"), // home rested by 1: ink
      g("2026-10-25", 1, 2, "1", "7", { neutralSite: true }), // neutral: never a call
      g("2026-10-27", 2, 1, null, null, { status: "scheduled" }), // not measured
      g("2026-10-29", 1, 2, null, null, { status: "scheduled", cupPending: true }),
    ])
    expect(strips.get(1)).toEqual({ strip: "Bxc.u", next: 3 })
    expect(strips.get(2)).toEqual({ strip: "Yaz.u", next: 3 })
    expect(decodeStrip("Bxc.u").map((m) => m.role)).toEqual(["rest", null, null, null, null])
  })
  it("has no next game once the season is done", () => {
    expect(teamStrips([g("2026-10-21", 1, 2, "3", "3")]).get(1)).toEqual({ strip: "=", next: -1 })
  })
})
