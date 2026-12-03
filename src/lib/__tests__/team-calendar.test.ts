import { describe, expect, it } from "vitest"

import { addDays, buildTeamCalendar, calendarDates, shortDate, weekday, windowOpponents } from "@/lib/team-calendar"
import type { TeamScheduleGame } from "@/types"

let nextId = 1
function game(date: string, over: Partial<TeamScheduleGame> = {}): TeamScheduleGame {
  return {
    id: nextId++,
    date,
    tipOffEt: "7:30 PM ET",
    tipOffUtc: null,
    status: "scheduled",
    isHome: true,
    neutralCity: null,
    opponent: { id: 2, name: "Knicks", abbreviation: "NYK", city: "New York" },
    teamScore: null,
    opponentScore: null,
    restAdvantage: null,
    projectedFatigue: true,
    ...over,
  }
}

describe("calendar dates", () => {
  it("counts 14 consecutive Eastern dates across a month and year boundary", () => {
    const dates = calendarDates("2026-12-26")
    expect(dates).toHaveLength(14)
    expect(dates[0]).toBe("2026-12-26")
    expect(dates[6]).toBe("2027-01-01")
    expect(dates[13]).toBe("2027-01-08")
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29")
  })

  it("reads the weekday and the short date from the key", () => {
    expect(weekday("2026-12-03")).toBe("Thu")
    expect(shortDate("2026-12-03")).toBe("Dec 3")
  })
})

describe("buildTeamCalendar", () => {
  const season = [
    game("2026-11-30"),
    game("2026-12-02"),
    game("2026-12-03"),
    game("2026-12-05"),
    game("2026-12-06"),
    game("2026-12-12"),
  ]

  it("puts a dash on days off and finds the game on the others", () => {
    const days = buildTeamCalendar(season, "2026-12-03")
    expect(days).toHaveLength(14)
    expect(days[0].game?.date).toBe("2026-12-03")
    expect(days[1].game).toBeNull()
    expect(days[2].game?.date).toBe("2026-12-05")
    expect(days[9].game?.date).toBe("2026-12-12")
  })

  it("counts full days off from the previous game, played or still scheduled", () => {
    const days = buildTeamCalendar(season, "2026-12-03")
    expect(days[0].daysOff).toBe(0)
    expect(days[0].backToBack).toBe(true)
    expect(days[2].daysOff).toBe(1)
    expect(days[2].backToBack).toBe(false)
    expect(days[3].daysOff).toBe(0)
    expect(days[9].daysOff).toBe(5)
  })

  it("flags the fourth game in six nights", () => {
    const days = buildTeamCalendar(season, "2026-12-03")
    // Nov 30, Dec 2, Dec 3 and Dec 5 all fall inside the six nights ending Dec 5.
    expect(days[2].fourInSix).toBe(true)
    expect(days[0].fourInSix).toBe(false)
    // Dec 6 has Dec 2, 3 and 5 before it inside the six nights.
    expect(days[3].fourInSix).toBe(true)
    expect(days[9].fourInSix).toBe(false)
  })

  it("reports no days off before a season opener", () => {
    const [first] = buildTeamCalendar([game("2026-12-03")], "2026-12-03")
    expect(first.daysOff).toBeNull()
    expect(first.backToBack).toBe(false)
  })

  it("keeps a Cup-pending fixture without stating rest", () => {
    const days = buildTeamCalendar([game("2026-12-02"), game("2026-12-03", { cupSchedulePending: true })], "2026-12-03")
    expect(days[0].game).not.toBeNull()
    expect(days[0].pending).toBe(true)
    expect(days[0].daysOff).toBeNull()
    expect(days[0].backToBack).toBe(false)
  })

  it("does not count a postponed game as a game played", () => {
    const days = buildTeamCalendar(
      [game("2026-12-02", { status: "postponed" }), game("2026-12-03")],
      "2026-12-03",
    )
    expect(days[0].daysOff).toBeNull()
    expect(days[0].backToBack).toBe(false)
  })

  it("lists opponents in the window once, in first-meeting order", () => {
    const boston = { id: 3, name: "Celtics", abbreviation: "BOS", city: "Boston" }
    const miami = { id: 9, name: "Heat", abbreviation: "MIA", city: "Miami" }
    const days = buildTeamCalendar(
      [game("2026-12-03"), game("2026-12-04", { opponent: boston }), game("2026-12-06"), game("2027-01-30", { opponent: miami })],
      "2026-12-03",
    )
    expect(windowOpponents(days)).toEqual(["NYK", "BOS"])
  })
})
