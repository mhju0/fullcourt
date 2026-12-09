/**
 * The figures on the Playoffs page (ADR 0017, change 2; D-175): how home-court teams did by how
 * long each side's previous series ran. History only; the series model's picks are not shown.
 * Pure, so the page's arithmetic is tested without a page.
 */
import { of100 } from "@/lib/night-answer"
import {
  PLAYOFF_ENTRY_REST_BUCKETS,
  PLAYOFF_EQUAL_REST,
  PLAYOFF_GRIND_EXOGENOUS,
  PLAYOFF_GRIND_MATRIX,
} from "@/lib/playoff-rest-facts"
import { playoffFacts } from "@/lib/studies"

export interface SeriesRate { winPct: number; n: number }

/** The three entry-rest groups, by the producer's labels. */
export const ENTRY_REST_LABELS = {
  short: "2 or more days short",
  even: "within a day either way",
  rested: "2 or more days rested",
} as const

type EntryKey = keyof typeof ENTRY_REST_LABELS

export function entryRestBuckets(rows: readonly { label: string; n: number; winPct: number }[] = PLAYOFF_ENTRY_REST_BUCKETS) {
  const out = {} as Record<EntryKey, SeriesRate | null>
  for (const key of Object.keys(ENTRY_REST_LABELS) as EntryKey[]) {
    const row = rows.find((r) => r.label === ENTRY_REST_LABELS[key])
    out[key] = row ? { winPct: row.winPct, n: row.n } : null
  }
  return out
}

/**
 * Everything the page prints. `up` and `down` subtract the rounded figures printed beside them,
 * so the sentence and the numbers always agree.
 */
export function playoffStudy(matrix = PLAYOFF_GRIND_MATRIX) {
  const { base } = playoffFacts(matrix)
  const long = matrix.ownLowOppHigh
  const early = matrix.ownLowOppLow
  const r = (v: number) => of100(v)
  return {
    base,
    /** The home-court team finished early: opponent went long, or finished early too. */
    long,
    early,
    /** The home-court team also went long. */
    bothLong: matrix.ownHighOppHigh,
    longVsEarly: matrix.ownHighOppLow,
    matrix,
    up: r(long.winPct) - r(base.pct),
    down: r(base.pct) - r(early.winPct),
    entry: entryRestBuckets(),
    equalRest: PLAYOFF_EQUAL_REST,
    exogenous: PLAYOFF_GRIND_EXOGENOUS,
  }
}

export type PlayoffStudy = ReturnType<typeof playoffStudy>
