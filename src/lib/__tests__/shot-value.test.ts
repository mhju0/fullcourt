import { describe, expect, it } from "vitest"

import { compareLine, headline, mapSeasons, pp, quantile, queryValues, readQuery, scales, seasonMap, zoneOf } from "@/lib/shot-value"
import type { ShotQualityCell } from "@/types"

const model = (e: number) => ({ pMake: e, expectedEfg: e, xpps: e * 2 })
const cell = (cellX: number, cellY: number, fga: number, zoneBasic: string | null, base: number | null, gbm: number | null): ShotQualityCell => ({
  cellX, cellY, zoneBasic, zoneRange: null, zoneArea: null, fga, fgm: 0, fg3a: 0, fg3m: 0,
  baseline: base === null ? null : model(base), gbm: gbm === null ? null : model(gbm),
})
// One square per zone, both models, plus a thin rim square that the words leave out.
const full = [
  cell(0, 0, 100, "Restricted Area", 0.62, 0.66),
  cell(1, 0, 5, "Restricted Area", 0.62, 0.9),
  cell(5, 6, 50, "In The Paint (Non-RA)", 0.4, 0.41),
  cell(12, 8, 80, "Mid-Range", 0.38, 0.36),
  cell(-23, 2, 40, "Left Corner 3", 0.58, 0.58),
  cell(0, 25, 120, "Above the Break 3", 0.53, 0.52),
]

describe("zones", () => {
  it("takes the source's zone, and the square's centre when there is none", () => {
    expect(zoneOf({ cellX: 0, cellY: 0, zoneBasic: "Restricted Area" })).toBe("rim")
    expect(zoneOf({ cellX: -23, cellY: 2, zoneBasic: "Left Corner 3" })).toBe("corner")
    expect(zoneOf({ cellX: 0, cellY: 0, zoneBasic: null })).toBe("rim")
    expect(zoneOf({ cellX: 22, cellY: 3, zoneBasic: null })).toBe("corner")
    expect(zoneOf({ cellX: 0, cellY: 26, zoneBasic: null })).toBe("arc")
    expect(zoneOf({ cellX: 4, cellY: 8, zoneBasic: null })).toBe("paint")
    expect(zoneOf({ cellX: 12, cellY: 8, zoneBasic: null })).toBe("mid")
  })
})

describe("a season's map", () => {
  it("weights each zone by attempts, for both models and their difference", () => {
    const m = seasonMap("2024-25", full, "2026-27")
    expect(m.status).toBe("full")
    expect(m.total).toBe(395)
    expect(m.zones.rim.fga).toBe(105)
    expect(m.zones.rim.zone).toBeCloseTo(0.62, 9)
    expect(m.zones.rim.loc).toBeCloseTo((100 * 0.66 + 5 * 0.9) / 105, 9)
    expect(m.zones.rim.diff).toBeCloseTo((100 * 0.04 + 5 * 0.28) / 105, 9)
  })

  it("names what a season holds: none, unpublished, attempts only, partial, full", () => {
    expect(seasonMap("2027-28", [], "2026-27").status).toBe("unpublished")
    expect(seasonMap("1990-91", null, "2026-27").status).toBe("none")
    const attempts = seasonMap("2026-27", full.map((c) => ({ ...c, zoneBasic: null, baseline: null, gbm: null })), "2026-27")
    expect(attempts.status).toBe("attempts")
    expect(attempts.zones.rim.zone).toBeNull()
    const partial = seasonMap("2014-15", full.map((c, i) => (i === 1 ? { ...c, gbm: null } : c)), "2026-27")
    expect(partial.status).toBe("partial")
    expect(partial.zones.rim.loc).toBeCloseTo(0.66, 9)
    expect(partial.zones.rim).toMatchObject({ fga: 105, zoneN: 105, locN: 100, diffN: 100 })
  })
})

describe("the words", () => {
  it("says which zone is worth the most and least, in points a shot", () => {
    const [h1, sub] = headline(seasonMap("2024-25", full, "2026-27"), "zone", "2026-27")
    expect(h1).toBe("Shots at the rim are worth the most: about 1.2 points a shot.")
    expect(sub).toBe("Mid-range shots are worth the least, about 0.8. 395 attempts from 2024-25, in one-foot squares.")
  })

  it("quotes the location model's rim range only from squares with 20+ attempts", () => {
    const [h1] = headline(seasonMap("2024-25", full, "2026-27"), "location", "2026-27")
    expect(h1).toBe("The location model rates squares at the rim from 1.3 to 1.3 points a shot, where the zone average gives one figure, 1.2.")
  })

  it("names the zone where the models differ most on average", () => {
    const [h1] = headline(seasonMap("2024-25", full, "2026-27"), "diff", "2026-27")
    expect(h1).toBe("The two models differ most at the rim, by 5.1 percentage points on average.")
  })

  it("says when the latest season has locations but no values yet", () => {
    const m = seasonMap("2026-27", full.map((c) => ({ ...c, baseline: null, gbm: null })), "2026-27")
    expect(headline(m, "zone", "2026-27")[0]).toBe("Shot locations for 2026-27 are in, but what each spot is worth is not ready yet.")
  })

  it("compares two seasons by share of threes and the zone average", () => {
    const a = seasonMap("2024-25", full, "2026-27")
    const b = seasonMap("2005-06", full.map((c) => (c.zoneBasic?.includes("3") ? { ...c, fga: c.fga / 2 } : c)), "2026-27")
    expect(compareLine(a, b)).toMatch(/^41% of attempts in 2024-25 were threes, against 25% in 2005-06\. The zone average across all attempts is 51\.2% against 50\.4%, higher in 2024-25\.$/)
    expect(compareLine(a, null)).toBe("")
  })
})

describe("scales and formats", () => {
  it("uses nearest-rank quantiles and one scale for both seasons", () => {
    expect(quantile([3, 1, 2], 0.5)).toBe(2)
    const s = scales([seasonMap("2024-25", full, "2026-27")])
    expect(s.lo).toBeLessThan(s.hi)
    expect(s.divD).toBeGreaterThanOrEqual(0.03)
    expect(s.divD).toBeLessThanOrEqual(0.15)
  })

  it("writes differences in points with a true minus", () => {
    expect(pp(0.0123)).toBe("+1.2 pp")
    expect(pp(-0.0123)).toBe("−1.2 pp")
    expect(pp(0)).toBe("0.0 pp")
  })
})

describe("the URL", () => {
  const seasons = mapSeasons(["1995-96", "1996-97", "2024-25", "2025-26", "2026-27", "2027-28"], "2026-27")
  it("lists seasons with coordinates, newest first", () => {
    expect(seasons).toEqual(["2026-27", "2025-26", "2024-25", "1996-97"])
  })

  it("reads old Shot quality links", () => {
    expect(readQuery(new URLSearchParams("season=2024-25&mode=diff"), seasons)).toMatchObject({ model: "diff", a: "2024-25", b: null })
    expect(readQuery(new URLSearchParams("season=2025-26&model=gbm-v1"), seasons)).toMatchObject({ model: "location", a: "2025-26" })
    expect(readQuery(new URLSearchParams("mode=actual"), seasons)).toMatchObject({ model: "zone", a: null })
    expect(readQuery(new URLSearchParams("season=1899-00&mode=heat"), seasons)).toMatchObject({ a: null, note: "1899-00 is not on this map. Showing the latest season." })
  })

  it("keeps two different seasons and drops defaults and old keys", () => {
    expect(readQuery(new URLSearchParams("a=2024-25&b=2024-25"), seasons).b).toBeNull()
    expect(queryValues({ model: "zone", a: "2024-25", b: null })).toEqual({ model: null, a: "2024-25", b: null, season: null, mode: null, compare: null })
  })
})
