import { getTeamBranding } from "@/lib/team-history"
import { teamPair } from "@/lib/team-prose"
import type { GapRangeKey } from "@/lib/rest-advantage-evidence"
import type { RestEdgeSize } from "@/lib/rest-edge"
import { isHeldGame } from "@/lib/game-status"
import { restReading, SIZE_WORDS, type AnswerKind, type RestReading } from "@/lib/night-answer"
import { buildTeamCalendar, type CalendarDay } from "@/lib/team-calendar"
import type { AnalysisResponse, TeamInfo, TeamScheduleGame } from "@/types"

/**
 * One team's season as the Team screen reads it (ADR 0017): each game seen from that team's
 * side, with the board's reading (`restReading`, so `restEdgeSize` decides the mark), the next
 * game, and the record by rest. No verdict is made here that Tonight would not make.
 */

/** Set by a week strip's team link, so the season strip grows out of it on arrival. */
export const ZOOM_KEY = "fc-zoom"

export interface TeamGame extends TeamScheduleGame {
  /** The board's reading, home-relative: who is more rested, by how much, and the mark. */
  kind: AnswerKind
  size: GapRangeKey | null
  call: RestEdgeSize | null
  /** From this team's side: 1 more rested, -1 more tired, 0 about even, null not read (Cup or missing). */
  sign: 1 | -1 | 0 | null
  /**
   * The mark's colour on this team's strip. "rest" is this team at home with a marked gap; "tired"
   * is this team visiting a marked home team. Every other gap is drawn in ink.
   */
  role: "rest" | "tired" | null
}

/** One game's mark on a season strip, from one team's side. Team and League both draw from this. */
export type SideMark = Pick<TeamGame, "kind" | "size" | "call" | "sign" | "role">

export function sideMark(reading: RestReading, isHome: boolean): SideMark {
  // The pair stays home-relative at a neutral site too, where the nominal host is "home".
  const own = isHome ? "home" : "away"
  const sign = reading.kind === "home" || reading.kind === "away" ? (reading.kind === own ? 1 : -1) : reading.kind === "even" ? 0 : null
  // A marked gap is always the rested team at home (restEdgeSize), so the home side owns it.
  const role = reading.call ? (isHome ? "rest" : "tired") : null
  return { ...reading, sign, role }
}

export function teamGames(games: readonly TeamScheduleGame[]): TeamGame[] {
  return games.map((g) => ({ ...g, ...sideMark(restReading(g.restAdvantage, g.neutralCity, Boolean(g.cupSchedulePending)), g.isHome) }))
}

/** Has the team still to play it: scheduled or live, today or later. A postponed game is not next. */
export function isAhead(game: Pick<TeamScheduleGame, "status" | "date">, today: string): boolean {
  return (game.status === "scheduled" || game.status === "live") && game.date >= today
}

export function nextGameIndex(games: readonly Pick<TeamScheduleGame, "status" | "date">[], today: string): number {
  return games.findIndex((g) => isAhead(g, today))
}

export function isPlayed(game: Pick<TeamScheduleGame, "status" | "teamScore" | "opponentScore">): boolean {
  return game.status === "final" && game.teamScore !== null && game.opponentScore !== null
}

/** "Thu, Dec 25", with the month and day kept on one line. */
export function dayLabel(date: string, weekday = true): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: weekday ? "short" : undefined, month: "short", day: "numeric" })
    .replace(/ (\d+)$/, "\u00a0$1")
}

/**
 * Where a game is, from the team's side, in the two words every strip uses: "vs" at home or at a
 * neutral site, "at" on the road. A neutral site is starred, as in the key.
 */
export function opponentParts(game: Pick<TeamScheduleGame, "isHome" | "neutralCity" | "opponent">, season?: string): { where: "vs" | "at"; code: string } {
  const code = season ? getTeamBranding(game.opponent.abbreviation, season).abbreviation : game.opponent.abbreviation
  return { where: game.isHome || game.neutralCity ? "vs" : "at", code: `${code}${game.neutralCity ? "*" : ""}` }
}

export interface SeasonTally { up: number; even: number; down: number }

/**
 * How often the team has had more rest, about the same, or less than its opponent: games played
 * and games still to come, counted apart. `unread` is every game without a rest reading.
 */
export function seasonTally(games: readonly TeamGame[]): { played: SeasonTally; toCome: SeasonTally; unread: number } {
  const played = { up: 0, even: 0, down: 0 }
  const toCome = { up: 0, even: 0, down: 0 }
  let unread = 0
  for (const game of games) {
    if (game.sign === null) { unread++; continue }
    const into = isPlayed(game) ? played : toCome
    into[game.sign === 1 ? "up" : game.sign === -1 ? "down" : "even"]++
  }
  return { played, toCome, unread }
}

/** The tally as the season chart's headline and its detail line. */
export function tallyWords(games: readonly TeamGame[]): { head: string; detail: string } {
  const { played, toCome, unread } = seasonTally(games)
  const done = played.up + played.even + played.down
  const left = toCome.up + toCome.even + toCome.down
  const games_ = (n: number) => `${n} ${n === 1 ? "game" : "games"}`
  const soFar = left ? " so far" : ""
  const head = !done ? "No games played yet."
    : played.down > played.up ? `Less rest than the opponent in ${games_(played.down)}${soFar}, more rest in ${played.up}.`
      : played.up > played.down ? `More rest than the opponent in ${games_(played.up)}${soFar}, less rest in ${played.down}.`
        : `More rest than the opponent in ${games_(played.up)}${soFar}, and less rest in as many.`
  const parts: string[] = []
  if (done) parts.push(`${games_(done)} played, about even in ${played.even}.`)
  if (left) parts.push(`Still to come: more rest in ${toCome.up}, about even in ${toCome.even}, less rest in ${toCome.down}.`)
  if (unread) parts.push(`${games_(unread)} ${unread === 1 ? "has" : "have"} no rest reading.`)
  return { head, detail: parts.join(" ") }
}

type City = (team: Pick<TeamInfo, "abbreviation" | "city" | "name">) => string

/** Where the game is, from the team's side; a neutral site is named. */
export function whereWords(game: Pick<TeamScheduleGame, "isHome" | "neutralCity" | "opponent">, city: City): string {
  if (game.neutralCity) return `against ${city(game.opponent)} in ${game.neutralCity}`
  return `${game.isHome ? "home to" : "at"} ${city(game.opponent)}`
}

/** The gap from the team's side, in the board's size words. */
export function gapWords(team: string, game: TeamGame, past: boolean, verb = past ? "was" : "is"): string {
  if (game.kind === "cup") return "Rest gap coming once the Cup schedule is set"
  if (game.kind === "missing") return "Not measured"
  if (game.sign === 0 || !game.size) return "About even"
  const words = SIZE_WORDS[game.size].toLowerCase()
  return `${team} ${verb} ${game.sign === 1 ? words : words.replace("rested", "tired")}`
}

/** "Final: Boston 100, Denver 110" (visitor first), with overtime. A score, never a won or lost mark. */
export function finalWords(game: TeamScheduleGame, team: Pick<TeamInfo, "abbreviation" | "city" | "name">, city: City): string {
  const own = `${city(team)} ${game.teamScore}`
  const opp = `${city(game.opponent)} ${game.opponentScore}`
  const ot = !game.overtimePeriods ? "" : game.overtimePeriods === 1 ? " (OT)" : ` (${game.overtimePeriods}OT)`
  return `Final: ${game.isHome ? `${opp}, ${own}` : `${own}, ${opp}`}${ot}`
}

/** The schedule facts beside a game, from the same calendar the two-week view used (D-164). */
export function restFacts(day: CalendarDay | undefined): string {
  if (!day || !day.game || day.pending || isHeldGame(day.game.status)) return ""
  const parts: string[] = []
  if (day.daysOff === null) parts.push("first game of the season")
  else if (day.backToBack) parts.push("back-to-back")
  else parts.push(`${day.daysOff} ${day.daysOff === 1 ? "day" : "days"} off`)
  if (day.fourInSix) parts.push("4th game in 6 nights")
  return parts.join(", ")
}

/**
 * One game in words, for the strip's readout and each mark's accessible name. A final reads as
 * a neutral score sentence: the screen never marks a single game won or lost (ADR 0017).
 */
export function gameWords(team: Pick<TeamInfo, "abbreviation" | "city" | "name">, game: TeamGame, city: City, day?: CalendarDay): string {
  const past = isPlayed(game)
  const facts = restFacts(day)
  const lead = `${dayLabel(game.date)}, ${whereWords(game, city)}.`
  const [subject] = teamPair(team, game.opponent)
  const gap = `${gapWords(subject.lead, game, past, past ? subject.past : subject.be)}.`
  const tail = past
    ? ` ${finalWords(game, team, city)}.`
    : game.status === "postponed" ? " Postponed." : game.status === "cancelled" ? " Cancelled."
      : game.projectedFatigue && game.sign !== null ? " Projected from the schedule." : ""
  return `${lead} ${gap}${facts ? ` ${facts[0].toUpperCase()}${facts.slice(1)}.` : ""}${tail}`
}

/** The calendar facts (days off, back-to-back, four in six) for every game date in the list. */
export function calendarByDate(games: readonly TeamScheduleGame[]): Map<string, CalendarDay> {
  if (!games.length) return new Map()
  const first = games[0].date
  const span = daysBetween(first, games[games.length - 1].date) + 1
  return new Map(buildTeamCalendar(games, first, span).filter((d) => d.game).map((d) => [d.date, d]))
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000)
}

// ─── Record by rest ──────────────────────────────────────────────

export interface RecordCell {
  games: number
  wins: number
}

export interface RecordByRest {
  /** Rows: who had more rest, from this team's side. Columns: at home, on the road. */
  rows: { key: "up" | "even" | "down"; label: string; home: RecordCell; road: RecordCell }[]
  /** Games played that the table counts. */
  counted: number
  /** Played at a neutral site: no home court to read against, so not in the table. */
  neutral: number
  /** Played without a rest reading (a pending Cup schedule or a missing pair). */
  unread: number
}

/**
 * How the team finished in its games played, by who had more rest and by venue. Home and road are
 * read apart, each against what any team wins there, so no rate here is read against 50%.
 */
export function recordByRest(games: readonly TeamGame[]): RecordByRest {
  const cell = (): RecordCell => ({ games: 0, wins: 0 })
  const rows = [
    { key: "up" as const, label: "More rested", home: cell(), road: cell() },
    { key: "even" as const, label: "About even", home: cell(), road: cell() },
    { key: "down" as const, label: "More tired", home: cell(), road: cell() },
  ]
  let counted = 0, neutral = 0, unread = 0
  for (const g of games) {
    if (!isPlayed(g)) continue
    if (g.neutralCity) { neutral += 1; continue }
    if (g.sign === null) { unread += 1; continue }
    const row = rows[g.sign > 0 ? 0 : g.sign === 0 ? 1 : 2]
    const c = g.isHome ? row.home : row.road
    c.games += 1
    if (g.teamScore! > g.opponentScore!) c.wins += 1
    counted += 1
  }
  return { rows, counted, neutral, unread }
}

/** What any home team and any visitor win, with the games each rate is measured on. */
export function venueBaselines(analysis: AnalysisResponse | undefined): { home: { pct: number; n: number }; road: { pct: number; n: number } } | null {
  const b = analysis?.venueBaseline
  if (!b || b.games <= 0) return null
  return { home: { pct: b.homeWinPct, n: b.games }, road: { pct: b.roadWinPct, n: b.games } }
}

// ─── Schedule rank ───────────────────────────────────────────────

export interface ScheduleRank {
  rank: number
  of: number
  favorable: number
  unfavorable: number
}

/** Where a team's schedule ranks by net edge games (League's ranking), or null when unmeasured. */
export function scheduleRank(
  teams: readonly { abbreviation: string; netEdgeGames: number | null; favorableGames: number | null; unfavorableGames: number | null }[],
  abbreviation: string,
): ScheduleRank | null {
  const me = teams.find((t) => t.abbreviation === abbreviation)
  if (!me || me.netEdgeGames === null || me.favorableGames === null || me.unfavorableGames === null) return null
  const measured = teams.filter((t) => t.netEdgeGames !== null)
  const rank = 1 + measured.filter((t) => t.netEdgeGames! > me.netEdgeGames!).length
  return { rank, of: measured.length, favorable: me.favorableGames, unfavorable: me.unfavorableGames }
}
