import { describe, expect, it } from "vitest"

import {
  barShare, causeLine, clock, parseGameWorkload, signed, summarizePlayer, windowStats, WORKLOAD_VERSION,
  type Cell, type WorkloadPlayer, type WorkloadSide,
} from "@/lib/game-workload"

// Houston, cutoff March 30, 2026, game March 31 (the spec's regression fixture, whole-second inputs).
const DATES = [
  "2026-03-08", "2026-03-11", "2026-03-13", "2026-03-15", "2026-03-18",
  "2026-03-21", "2026-03-23", "2026-03-25", "2026-03-27", "2026-03-29",
]
const SIDE = { dates: DATES, cutoff: "2026-03-30" }
const GAME = "2026-03-31"
const m = (seconds: number): Cell => ["m", seconds]
const player = (cells: Cell[]): WorkloadPlayer => ({ id: "espn:1", name: "Test Player", cells })

// Earlier: 1 DNP, 1 unlisted, 3 appearances 93:06. Recent: 5 appearances 177:24.
const SENGUN = player([
  ["d", null], ["n", null], m(1860), m(1860), m(1866),
  m(1951), m(2100), m(2150), m(2200), m(2243),
])

describe("window arithmetic, regression fixture", () => {
  const s = summarizePlayer(SENGUN, SIDE, GAME)

  it("earlier window: 3 appearances, 93:06, 31.0 minutes each", () => {
    expect(s.earlier.appearances).toBe(3)
    expect(clock(s.earlier.seconds)).toBe("93:06")
    expect(s.earlier.average).toBeCloseTo(31.0333, 3)
  })

  it("recent window: 5 appearances, 177:24, 35.5 minutes each", () => {
    expect(s.recent.appearances).toBe(5)
    expect(clock(s.recent.seconds)).toBe("177:24")
    expect(s.recent.average).toBeCloseTo(35.48, 2)
  })

  it("change is +4.447 from unrounded values, shown as +4.4", () => {
    expect(s.change).toBeCloseTo(4.447, 3)
    expect(signed(s.change!)).toBe("+4.4")
    // Rounding the two averages first (35.5 - 31.0) would print +4.5.
    expect(signed(35.5 - 31.0)).toBe("+4.5")
  })

  it("minutes in the seven days before the cutoff: March 23-29 is 144:53", () => {
    expect(clock(s.sevenDaySeconds)).toBe("144:53")
  })

  it("last appearance March 29 leaves 1 full day off before March 31", () => {
    expect(s.lastAppearance).toBe("2026-03-29")
    expect(s.daysOffSinceLast).toBe(1)
  })

  it("cause line: 2 more appearances and longer appearances", () => {
    expect(s.cause).toBe("2 more appearances and longer appearances (+4.4 min each)")
  })
})

describe("zero minutes and participation", () => {
  it("a recorded 0:00 with participation evidence is an appearance of zero seconds", () => {
    const stats = windowStats([m(600), ["z", 0], ["n", null]])
    expect(stats.appearances).toBe(2)
    expect(stats.seconds).toBe(600)
    expect(stats.average).toBe(5)
  })

  it("a 0:00 without evidence is minutes missing: excluded from appearances and the denominator", () => {
    const stats = windowStats([m(600), ["?", null], ["d", null]])
    expect(stats.appearances).toBe(1)
    expect(stats.average).toBe(10)
  })

  it("DNP and unlisted games never enter the denominator", () => {
    expect(windowStats([["d", null], ["n", null]]).average).toBeNull()
  })
})

describe("empty windows", () => {
  const earlierEmpty = player([
    ["d", null], ["n", null], ["?", null], ["d", null], ["n", null],
    m(1800), m(1800), m(1800), m(1800), m(1800),
  ])
  const recentEmpty = player([
    m(1800), m(1800), m(1800), m(1800), m(1800),
    ["d", null], ["n", null], ["?", null], ["d", null], ["n", null],
  ])

  it("an empty earlier window has no average and no change", () => {
    const s = summarizePlayer(earlierEmpty, SIDE, GAME)
    expect(s.earlier.appearances).toBe(0)
    expect(s.earlier.average).toBeNull()
    expect(s.change).toBeNull()
    expect(s.cause).toMatch(/^First appearances in the recent five/)
  })

  it("an empty recent window has no average, no change, no seven-day minutes", () => {
    const s = summarizePlayer(recentEmpty, SIDE, GAME)
    expect(s.recent.appearances).toBe(0)
    expect(s.recent.average).toBeNull()
    expect(s.change).toBeNull()
    expect(s.sevenDaySeconds).toBe(0)
    expect(s.lastAppearance).toBe("2026-03-18")
    expect(s.daysOffSinceLast).toBe(12)
    expect(s.cause).toMatch(/^No appearance in the recent five/)
  })

  it("a player with no appearance has no last appearance", () => {
    const s = summarizePlayer(player(DATES.map(() => ["n", null] as Cell)), SIDE, GAME)
    expect(s.lastAppearance).toBeNull()
    expect(s.daysOffSinceLast).toBeNull()
  })
})

describe("cause line", () => {
  it("needs a change of 1.0 minute before saying longer or shorter", () => {
    const a = { appearances: 5, seconds: 5 * 30 * 60, average: 30 }
    expect(causeLine(a, { ...a, average: 30.9 }, 0.9)).toBe("Same number of appearances, about the same length.")
    expect(causeLine(a, { ...a, average: 31 }, 1)).toBe("Same number of appearances, longer appearances (+1.0 min each)")
    expect(causeLine(a, { ...a, average: 28 }, -2)).toBe("Same number of appearances, shorter appearances (−2.0 min each)")
  })

  it("names fewer appearances", () => {
    const earlier = { appearances: 5, seconds: 9000, average: 30 }
    const recent = { appearances: 3, seconds: 5400, average: 30 }
    expect(causeLine(earlier, recent, 0)).toBe("2 fewer appearances; appearance length about the same")
  })
})

describe("display helpers", () => {
  it("caps a bar at 48 minutes", () => {
    expect(barShare(24 * 60)).toBe(0.5)
    expect(barShare(53 * 60)).toBe(1)
  })
})

describe("payload schema", () => {
  const side = (): WorkloadSide => ({
    team: "HOU", dates: DATES, cutoff: "2026-03-30", daysOff: 1, fourInSix: false, playersAppeared: 14, players: [structuredClone(SENGUN)],
  })
  const payload = () => ({
    version: WORKLOAD_VERSION, generatedAt: "2026-03-30T12:00:00+00:00", season: "2025-26",
    games: { "0022501000": { date: "2026-03-31", away: side(), home: null } },
  })

  it("accepts a well-formed payload", () => {
    expect(parseGameWorkload(payload())).not.toBeNull()
  })

  it("rejects a cell whose seconds contradict its code", () => {
    const bad = payload()
    bad.games["0022501000"].away!.players[0].cells[0] = ["d", 300]
    expect(parseGameWorkload(bad)).toBeNull()
  })

  it("rejects the wrong number of fixtures", () => {
    const bad = payload()
    bad.games["0022501000"].away!.dates = DATES.slice(1)
    expect(parseGameWorkload(bad)).toBeNull()
  })

  it("accepts the stored external ids of both eras and rejects anything else", () => {
    const keyed = (key: string) => { const base = payload(); return { ...base, games: { [key]: base.games["0022501000"] } } }
    expect(parseGameWorkload(keyed("espn-401910088"))).not.toBeNull()
    for (const key of ["espn-", "401910088", "espn-401910088x", "../0022501000"]) expect(parseGameWorkload(keyed(key))).toBeNull()
  })
})
