import { teamPair } from "@/lib/team-prose"
import { GAP_RANGES, inGapRange, isCalledSide, type GapRangeKey } from "@/lib/rest-advantage-evidence"
import { MEDIUM_REST_EDGE_THRESHOLD, restEdgeSize, type RestEdgeSize } from "@/lib/rest-edge"
import type { AnalysisResponse, FatigueInfo, GameDateCount, GameResponse, RestAdvantage, TeamInfo } from "@/types"

/**
 * The answer Tonight and Game give for one game, and the night in numbers (ADR 0017).
 *
 * Every verdict here reads the board's own rules: `restAdvantage` says who is more rested,
 * `GAP_RANGES` says by how much, and `restEdgeSize` (`isCalledSide` with a gap of 3 or more) says
 * which games carry the mark. Nothing re-derives a threshold, so Tonight, the date picker's
 * counts and every other tab name the same games the same way.
 */

export type AnswerKind = "home" | "away" | "even" | "cup" | "missing"

export interface GameAnswer {
  kind: AnswerKind
  /** The gap's size, for a game with a more rested side. */
  size: GapRangeKey | null
  /** The marked edge (`restEdgeSize`): the rested team at home with a gap of 3 or more. */
  call: RestEdgeSize | null
  /** The more rested and the more tired team, for a game with a more rested side. */
  rested: TeamInfo | null
  tired: TeamInfo | null
}

export const SIZE_WORDS: Readonly<Record<GapRangeKey, string>> = {
  small: "A bit more rested",
  medium: "Clearly more rested",
  large: "Much more rested",
}

/** How many of the three size pips a gap fills. */
export const SIZE_STEP: Readonly<Record<GapRangeKey, number>> = { small: 1, medium: 2, large: 3 }

export function gapSizeKey(differential: number): GapRangeKey | null {
  return GAP_RANGES.find((range) => inGapRange(differential, range))?.key ?? null
}

export function cupPending(game: Pick<GameResponse, "cupSchedulePending">): boolean {
  return Boolean(game.cupSchedulePending?.home || game.cupSchedulePending?.away)
}

/** The answer without the teams: who is more rested (home or away), by how much, and the mark. */
export interface RestReading {
  kind: AnswerKind
  size: GapRangeKey | null
  call: RestEdgeSize | null
}

/**
 * The one reading every screen gives a game, from its home-relative rest pair. A pending Cup
 * schedule outranks any rest pair still on the row: that pair is from before the schedule moved,
 * so it is not shown at all (D-169).
 */
export function restReading(ra: RestAdvantage | null, neutralCity: string | null, cupSchedulePending: boolean): RestReading {
  if (cupSchedulePending) return { kind: "cup", size: null, call: null }
  if (!ra) return { kind: "missing", size: null, call: null }
  const size = gapSizeKey(ra.differential)
  if (ra.advantageTeam === "neutral" || size === null) return { kind: "even", size: null, call: null }
  return { kind: ra.advantageTeam, size, call: restEdgeSize(ra, neutralCity) }
}

export function gameAnswer(game: GameResponse): GameAnswer {
  const reading = restReading(game.restAdvantage, game.neutralCity, cupPending(game))
  if (reading.kind !== "home" && reading.kind !== "away") return { ...reading, rested: null, tired: null }
  const homeRested = reading.kind === "home"
  return {
    ...reading,
    rested: homeRested ? game.homeTeam : game.awayTeam,
    tired: homeRested ? game.awayTeam : game.homeTeam,
  }
}

/**
 * Tonight's order: marked games (largest gap first), then other games with a rested side, about
 * even, not measured, and the ones waiting on the Cup schedule last.
 */
export function gameRank(game: GameResponse): number {
  const answer = gameAnswer(game)
  const gap = game.restAdvantage ? Math.abs(game.restAdvantage.differential) : 0
  const group = answer.call ? 0 : answer.rested ? 1 : answer.kind === "even" ? 2 : answer.kind === "missing" ? 3 : 4
  return group * 100 - gap
}

export function rankGames<T extends GameResponse>(games: readonly T[]): T[] {
  return games
    .map((game, index) => ({ game, index, rank: gameRank(game) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ game }) => game)
}

export interface NightCounts {
  games: number
  /** Games with a rest reading. */
  measured: number
  /** Marked games: the rested team at home with a gap of 3 or more. The h1's count. */
  clearHomeRested: number
  /** Gaps of 3 or more where the visitor is the more rested team: never called. */
  clearVisitorRested: number
  /** Games without a reading because the Cup schedule is not final. */
  cup: number
  /** Games without a reading for any other reason. */
  missing: number
}

export function nightCounts(games: readonly GameResponse[]): NightCounts {
  let measured = 0, clearHomeRested = 0, clearVisitorRested = 0, cup = 0, missing = 0
  for (const game of games) {
    const answer = gameAnswer(game)
    if (answer.kind === "cup") cup += 1
    else if (answer.kind === "missing") missing += 1
    else measured += 1
    if (answer.call) clearHomeRested += 1
    else if (answer.kind === "away" && Math.abs(game.restAdvantage!.differential) >= MEDIUM_REST_EDGE_THRESHOLD) clearVisitorRested += 1
  }
  return { games: games.length, measured, clearHomeRested, clearVisitorRested, cup, missing }
}

// ─── Words ───────────────────────────────────────────────────────

const ordinal = (n: number) => {
  const a = n % 10, b = n % 100
  return n + (a === 1 && b !== 11 ? "st" : a === 2 && b !== 12 ? "nd" : a === 3 && b !== 13 ? "rd" : "th")
}
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
export const miles = (n: number) => n.toLocaleString("en-US")

/** Two teams share Los Angeles, so those two carry their nickname. */
export function teamCity(team: Pick<TeamInfo, "abbreviation" | "city" | "name">): string {
  return team.abbreviation === "LAC" || team.abbreviation === "LAL" ? `LA ${team.name}` : team.city
}

export function joinWords(words: readonly string[]): string {
  return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`
}

export function matchupWords(game: Pick<GameResponse, "awayTeam" | "homeTeam" | "neutralCity">): string {
  return `${teamCity(game.awayTeam)} ${game.neutralCity ? "vs" : "at"} ${teamCity(game.homeTeam)}`
}

/** The rested team's rest, as a clause after its name. */
export function restPhrase(f: FatigueInfo, past: boolean, grammar?: ReturnType<typeof teamPair>[number]): string {
  const be = past ? grammar?.past ?? "was" : grammar?.be ?? "is"
  if (f.daysRest === null) return `${be} playing ${grammar?.own ?? "its"} first game of the season`
  if (f.daysRest === 0) return past ? "had played the night before" : "played last night"
  if (f.daysRest === 1) return "had a day off"
  return `${past ? "had" : (grammar?.have ?? "has") + " had"} ${f.daysRest} days off`
}

function travelPhrase(distance: number, past: boolean, grammar?: ReturnType<typeof teamPair>[number]): string {
  const have = past ? "had" : grammar?.have ?? "has"
  return `${have} an estimated ${miles(distance)} ${distance === 1 ? "mile" : "miles"} of travel in seven days`
}

/** Why the tired team is tired: up to three schedule facts, heaviest first. */
export function tiredClauses(f: FatigueInfo, past: boolean, grammar?: ReturnType<typeof teamPair>[number]): string[] {
  const be = past ? grammar?.past ?? "was" : grammar?.be ?? "is"
  const out: string[] = []
  if (f.isBackToBack) out.push(past ? "had played the night before" : "played last night")
  if (f.is4In6) out.push(`${be} on a 4th game in 6 nights`)
  else if (f.is3In4) out.push(`${be} on a 3rd game in 4 nights`)
  if (f.travelDistanceMiles >= 500) out.push(travelPhrase(f.travelDistanceMiles, past, grammar))
  if (f.altitudePenalty) out.push(`${be} playing at altitude`)
  if (f.roadTripConsecutiveAway >= 4) out.push(`${be} on a ${ordinal(f.roadTripConsecutiveAway)} straight road game`)
  if (f.isOvertimePenalty) out.push(`${be} coming off overtime`)
  if (f.hasTimeZoneDisplacement) out.push(`${be} playing at least two time zones from home`)
  return out.slice(0, 3)
}

export interface AnswerWords {
  /** One sentence: who is more rested, or why there is no answer. */
  head: string
  /** The reason, in schedule facts. */
  body: string
}

export function answerWords(game: GameResponse, answer: GameAnswer, opts: { past: boolean; short?: boolean }): AnswerWords {
  const { past } = opts
  switch (answer.kind) {
    case "cup":
      return { head: "Rest gap coming once the Cup schedule is set.", body: "The matchup is set. The rest answer follows when the NBA Cup schedule is final." }
    case "missing":
      return { head: "Not measured for this game.", body: "There is no rest reading for this pair yet. That is different from an even game." }
    case "even": {
      const openers = game.homeFatigue?.daysRest === null && game.awayFatigue?.daysRest === null
      return { head: "About even.", body: openers ? "It is the first game of the season for both teams." : `Both teams ${past ? "had" : "have had"} similar weeks.` }
    }
  }
  const homeRested = answer.kind === "home"
  const fr = (homeRested ? game.homeFatigue : game.awayFatigue)!
  const ft = (homeRested ? game.awayFatigue : game.homeFatigue)!
  const rested = answer.rested!, tired = answer.tired!
  const [first, second] = teamPair(rested, tired)
  const head = `${first.lead} ${past ? first.past : first.be} ${SIZE_WORDS[answer.size!].toLowerCase()}.`
  let why = tiredClauses(ft, past, second)
  if (opts.short) why = why.slice(0, 2)
  if (!why.length && ft.travelDistanceMiles > 0) why = [travelPhrase(ft.travelDistanceMiles, past, second)]
  const bothOpen = fr.daysRest === null && ft.daysRest === null
  const tiredLine = why.length ? `${second.lead} ${joinWords(why)}.` : ""
  if (bothOpen) return { head, body: `It is the first game of the season for both teams.${tiredLine ? ` ${tiredLine}` : ""}` }
  if (opts.short && tiredLine) return { head, body: tiredLine }
  return { head, body: `${tiredLine ? `${tiredLine} ` : ""}${first.lead} ${restPhrase(fr, past, first)}.` }
}

// ─── What history says ───────────────────────────────────────────

export interface HistoryRate {
  label: string
  /** Wins per 100, one decimal. */
  pct: number
  /** Games the rate was measured on. */
  n: number
}

export interface HistoryLine {
  /** called: a home gap of 3 or more; small: a small home gap; visitor: a rested visitor. */
  kind: "called" | "small" | "visitor" | "neutral"
  text: string
  /** The rate for games like this one, and the baseline it is read against. Absent at a neutral site. */
  rate?: HistoryRate
  base?: HistoryRate
  /** A small home gap or a rested visitor: shown in ink, never as a call. */
  quiet: boolean
}

export const of100 = (pct: number) => Math.round(pct)

/**
 * What history says about a game like this one, read against home court (never 50%). Only the
 * called side (the rested team at home, not at a neutral site) gets a rate by gap size; a rested
 * visitor is read against what any visitor wins. Null when the backtest has no figure for it.
 */
export function historyLine(answer: Pick<GameAnswer, "kind" | "size">, neutralCity: string | null, analysis: AnalysisResponse | undefined): HistoryLine | null {
  if (answer.kind !== "home" && answer.kind !== "away") return null
  if (neutralCity) return { kind: "neutral", text: "No home court, so history doesn't apply here.", quiet: true }
  if (!analysis) return null
  const baseline = analysis.venueBaseline
  if (isCalledSide(answer.kind, false)) {
    const range = analysis.gapRanges.find((r) => r.key === answer.size)
    if (!range || range.games <= 0 || baseline.games <= 0) return null
    const base = { label: "Any home team", pct: baseline.homeWinPct, n: baseline.games }
    const rate = { label: `Home teams ${SIZE_WORDS[range.key].toLowerCase()}`, pct: range.winPct, n: range.games }
    return answer.size === "small"
      ? { kind: "small", text: `Home teams a bit more rested won ${of100(range.winPct)} of 100. Any home team wins ${of100(baseline.homeWinPct)}. About the same as home court.`, rate, base, quiet: true }
      : { kind: "called", text: `Home teams this rested won ${of100(range.winPct)} of 100. Any home team wins ${of100(baseline.homeWinPct)}.`, rate, base, quiet: false }
  }
  const visitors = analysis.homeAwayBreakdown.awayTeamMoreRested
  if (visitors.games <= 0 || baseline.games <= 0) return null
  return {
    kind: "visitor",
    text: `Rested visitors won ${of100(visitors.winPct)} of 100. Visitors overall win ${of100(baseline.roadWinPct)}.`,
    rate: { label: "Rested visitors", pct: visitors.winPct, n: visitors.games },
    base: { label: "Any visitor", pct: baseline.roadWinPct, n: baseline.games },
    quiet: true,
  }
}

// ─── The date picker ─────────────────────────────────────────────

export type DayMark =
  | { kind: "off" }
  /** Games that night, but none with a rest reading: the count is "—", not 0. */
  | { kind: "unmeasured"; games: number }
  | { kind: "measured"; games: number; clearHomeRested: number; projected: boolean }

export function dayMark(day: GameDateCount | undefined): DayMark {
  if (!day || day.gameCount === 0) return { kind: "off" }
  if (day.measuredGames === 0) return { kind: "unmeasured", games: day.gameCount }
  return { kind: "measured", games: day.gameCount, clearHomeRested: day.clearHomeRested, projected: Boolean(day.projected) }
}
