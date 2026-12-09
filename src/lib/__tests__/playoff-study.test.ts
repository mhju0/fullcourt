import { describe, expect, it } from "vitest"

import { PLAYOFF_ENTRY_REST_BUCKETS, PLAYOFF_GRIND_MATRIX } from "@/lib/playoff-rest-facts"
import { ENTRY_REST_LABELS, entryRestBuckets, playoffStudy } from "@/lib/playoff-study"
import { playoffFacts } from "@/lib/studies"

describe("Playoffs (D-175)", () => {
  it("reads the page against the same series-weighted baseline as the Studies tile", () => {
    const s = playoffStudy()
    expect(s.base).toEqual(playoffFacts().base)
    expect(s.long).toBe(PLAYOFF_GRIND_MATRIX.ownLowOppHigh)
    expect(s.early).toBe(PLAYOFF_GRIND_MATRIX.ownLowOppLow)
  })

  it("subtracts the rounded figures it prints, so the sentence adds up", () => {
    const cell = (winPct: number, n: number) => ({ winPct, n })
    const s = playoffStudy({ ownLowOppLow: cell(68.4, 10), ownLowOppHigh: cell(85.6, 10), ownHighOppLow: cell(80, 10), ownHighOppHigh: cell(70, 10) })
    expect(Math.round(s.base.pct)).toBe(76)
    expect(s.up).toBe(86 - 76)
    expect(s.down).toBe(76 - 68)
  })

  it("finds the days-off groups by label, not by position", () => {
    const b = entryRestBuckets()
    for (const k of Object.keys(ENTRY_REST_LABELS) as (keyof typeof ENTRY_REST_LABELS)[]) {
      expect(b[k], k).not.toBeNull()
      expect(b[k]!.n).toBe(PLAYOFF_ENTRY_REST_BUCKETS.find((r) => r.label === ENTRY_REST_LABELS[k])!.n)
    }
    expect(entryRestBuckets([...PLAYOFF_ENTRY_REST_BUCKETS].reverse())).toEqual(b)
    expect(entryRestBuckets([])).toEqual({ short: null, even: null, rested: null })
  })
})
