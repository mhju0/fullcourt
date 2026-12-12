import { describe, expect, it } from "vitest"
import { CURRENT_TEAM_ABBREVIATIONS, getTeamBranding } from "@/lib/team-history"
import { restComparison, teamPair } from "@/lib/team-prose"

const team = (abbr: string) => getTeamBranding(abbr, "2026-27")
describe("consistent team references", () => {
  it("matches article, number, possessive and nickname across the league", () => {
    for (const a of CURRENT_TEAM_ABBREVIATIONS) for (const b of CURRENT_TEAM_ABBREVIATIONS) {
      for (const style of ["place", "nickname", "full"] as const) {
        const [left, right] = teamPair(team(a), team(b), style)
        const plural = style !== "place" || [a,b].some(x => x === "LAL" || x === "LAC")
        for (const s of [left,right]) {
          expect(s.be).toBe(plural ? "are" : "is")
          expect(s.past).toBe(plural ? "were" : "was")
          expect(s.have).toBe(plural ? "have" : "has")
          expect(s.own).toBe(plural ? "their" : "its")
          expect(s.object.startsWith("the ")).toBe(plural)
        }
      }
    }
  })
  it("compares cities or nicknames as a pair in each tense", () => {
    expect(restComparison(team("LAL"), team("NOP"), "present")).toBe("The Lakers are more rested than the Pelicans.")
    expect(restComparison(team("DAL"), team("LAC"), "past")).toBe("The Mavs were more rested than the Clippers.")
    expect(restComparison(team("HOU"), team("DAL"), "future")).toBe("Houston will be more rested than Dallas.")
  })
  it("keeps Mavs in nickname prose and distinguishes the LA teams", () => {
    const [a,b] = teamPair(team("LAC"),team("DAL"))
    expect(`${a.lead} ${a.be} more rested than ${b.object}.`).toBe("The Clippers are more rested than the Mavs.")
    expect(b.possessive).toBe("The Mavs’")
    expect(teamPair(team("HOU"),team("DAL"))[0].possessive).toBe("Houston’s")
  })
})
