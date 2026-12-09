import { describe, expect, it } from "vitest"

import { absenceSeasons, effectRows, effectScale, seasonEnds, signedPoints, SMALL_SAMPLE_TEAM_GAMES, unmeasuredRuns } from "@/lib/absences"
import { AVAILABILITY_EFFECTS, AVAILABILITY_SAMPLE, AVAILABILITY_TREND_SEASONS } from "@/lib/availability-facts"

describe("Absences (D-175)", () => {
  it("signs each effect by the direction it moves the margin: only home court helps", () => {
    const rows = effectRows()
    expect(rows.map((r) => r.key)).toEqual(["bestPlayerOut", "homeCourt", "backToBack", "visitingAltitude", "priorOvertime"])
    for (const r of rows) {
      expect(r.points).toBe(AVAILABILITY_EFFECTS[r.key].points)
      expect(r.direction).toBe(r.key === "homeCourt" ? "helps" : "hurts")
    }
    expect(signedPoints({ points: 2.697, direction: "helps" })).toBe("+2.70 pts")
    expect(signedPoints({ points: 3.027, direction: "hurts" })).toBe("−3.03 pts")
  })

  it("ends the bar axis on a half point above the largest effect", () => {
    expect(effectScale([{ points: 3.027 }, { points: 2.7 }])).toBe(3.5)
    expect(effectScale([{ points: 1 }])).toBe(3.5)
    expect(effectScale([{ points: 4.6 }])).toBe(5)
    for (const r of effectRows()) expect(r.points).toBeLessThan(effectScale(effectRows()))
  })

  it("keeps a slot for every season from the study's first, so gaps stay gaps", () => {
    const seasons = ["1996-97", "1997-98", "1998-99", "1999-00", "2000-01", "2001-02"]
    const items = absenceSeasons([
      { season: "1996-97", rate: 0, teamGames: 3 },
      { season: "1997-98", rate: 0.05, teamGames: 210 },
      { season: "1999-00", rate: 0.08, teamGames: 2000 },
      { season: "2001-02", rate: 0.09, teamGames: 0 },
    ], "1997-98", seasons)
    expect(items.map((i) => [i.label, i.kind])).toEqual([
      ["1997-98", "thin"], ["1998-99", "none"], ["1999-00", "plain"], ["2000-01", "none"], ["2001-02", "none"],
    ])
    expect(items[0].v).toBeCloseTo(5, 9)
    expect(items[0].n).toBe(210)
    expect(items[1]).toMatchObject({ v: null, n: 0 })
    expect(unmeasuredRuns(items)).toEqual([["1998-99", "1998-99"], ["2000-01", "2001-02"]])
    expect(seasonEnds(items)).toMatchObject({ first: { label: "1999-00" }, last: { label: "1999-00" } })
    expect(seasonEnds([])).toEqual({ first: null, last: null })
    expect(unmeasuredRuns([])).toEqual([])
  })

  it("draws the published seasons, small samples hollow", () => {
    const items = absenceSeasons()
    expect(items[0].label).toBe(AVAILABILITY_SAMPLE.firstSeason)
    for (const row of AVAILABILITY_TREND_SEASONS) {
      const it = items.find((i) => i.label === row.season)!
      expect(it.n).toBe(row.teamGames)
      expect(it.kind).toBe(row.teamGames < SMALL_SAMPLE_TEAM_GAMES ? "thin" : "plain")
    }
    expect(items.at(-1)!.label > AVAILABILITY_SAMPLE.lastSeason || items.at(-1)!.label === AVAILABILITY_SAMPLE.lastSeason).toBe(true)
  })
})
