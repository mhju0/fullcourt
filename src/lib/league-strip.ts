import { restReading } from "@/lib/night-answer"
import { classifyRestAdvantage } from "@/lib/rest-advantage-evidence"
import { sideMark, type SideMark } from "@/lib/team-season"

/**
 * Every team's season as one line of marks, for League's "All 30 schedules" (ADR 0017: one season
 * per row, as on Team). The marks are the ones Team draws (`sideMark` over `restReading`), so a
 * game reads the same on both screens. One character per game keeps 30 seasons to a few KB:
 *
 * - `a` `b` `c`: more rested, a small, medium or large gap, in ink;
 * - `B` `C`: more rested at home with a gap of 3 or more, the called side (teal);
 * - `x` `y` `z`: more tired, small, medium or large, in ink;
 * - `Y` `Z`: the visitor facing a called home team (orange);
 * - `=`: about even; `u`: waiting on the NBA Cup schedule; `.`: not measured.
 */

export interface StripGame {
  date: string
  status: string
  homeTeamId: number
  awayTeamId: number
  neutralSite?: boolean
  /** The Cup schedule is not set, so the pair is withheld (D-169). */
  cupPending?: boolean
  homeFatigueScore: string | null
  awayFatigueScore: string | null
}

export interface TeamStrip {
  strip: string
  /** Index of the team's first game still to be played, or -1 once the season is done. */
  next: number
}

const UP = { small: "a", medium: "b", large: "c" } as const
const DOWN = { small: "x", medium: "y", large: "z" } as const

export function encodeMark(mark: SideMark): string {
  if (mark.kind === "cup") return "u"
  if (mark.kind === "missing") return "."
  if (mark.sign === 0 || !mark.size) return "="
  const ch = mark.sign === 1 ? UP[mark.size] : DOWN[mark.size]
  return mark.role ? ch.toUpperCase() : ch
}

export function decodeMark(ch: string): SideMark {
  if (ch === "u") return { kind: "cup", size: null, call: null, sign: null, role: null }
  if (ch === "=") return { kind: "even", size: null, call: null, sign: 0, role: null }
  const lower = ch.toLowerCase()
  const up = (Object.keys(UP) as (keyof typeof UP)[]).find((k) => UP[k] === lower)
  const down = (Object.keys(DOWN) as (keyof typeof DOWN)[]).find((k) => DOWN[k] === lower)
  const size = up ?? down
  if (!size) return { kind: "missing", size: null, call: null, sign: null, role: null }
  const marked = ch !== lower && size !== "small"
  // `kind` is home-relative on Team; a League row only needs the side, so it is kept from this team's view.
  return {
    kind: up ? "home" : "away",
    size,
    call: marked ? size : null,
    sign: up ? 1 : -1,
    role: marked ? (up ? "rest" : "tired") : null,
  }
}

export function decodeStrip(strip: string): SideMark[] {
  return [...strip].map(decodeMark)
}

const toScore = (s: string | null) => (s === null ? null : Number.parseFloat(s))

/** Each team's strip, over the games given in date order (published, not postponed or cancelled). */
export function teamStrips(games: readonly StripGame[]): Map<number, TeamStrip> {
  const out = new Map<number, TeamStrip>()
  const push = (teamId: number, ch: string, ahead: boolean) => {
    const row = out.get(teamId) ?? { strip: "", next: -1 }
    if (ahead && row.next < 0) row.next = row.strip.length
    row.strip += ch
    out.set(teamId, row)
  }
  for (const g of games) {
    const home = toScore(g.homeFatigueScore)
    const away = toScore(g.awayFatigueScore)
    const ra = home !== null && away !== null && Number.isFinite(home) && Number.isFinite(away) ? classifyRestAdvantage(home, away) : null
    const reading = restReading(ra, g.neutralSite ? "neutral site" : null, Boolean(g.cupPending))
    const ahead = g.status === "scheduled" || g.status === "live"
    push(g.homeTeamId, encodeMark(sideMark(reading, true)), ahead)
    push(g.awayTeamId, encodeMark(sideMark(reading, false)), ahead)
  }
  return out
}
