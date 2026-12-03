import { isHeldGame } from "@/lib/game-status"
import { getTeamBranding } from "@/lib/team-history"
import type { TeamScheduleGame } from "@/types"

/** Length of the Games · By Team calendar, in Eastern dates counted from today. */
export const CALENDAR_DAYS = 14

const DAY_MS = 24 * 60 * 60 * 1000

function dayNumber(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number)
  return Date.UTC(year, month - 1, day) / DAY_MS
}

/** An ET date key moved by whole days. Calendar arithmetic on the key, so no time zone can shift it. */
export function addDays(dateKey: string, days: number): string {
  return new Date((dayNumber(dateKey) + days) * DAY_MS).toISOString().slice(0, 10)
}

/** `count` consecutive date keys starting at `startKey`. */
export function calendarDates(startKey: string, count = CALENDAR_DAYS): string[] {
  return Array.from({ length: count }, (_, i) => addDays(startKey, i))
}

export interface CalendarDay {
  date: string
  /** The team's game that date, or null on an off day. */
  game: TeamScheduleGame | null
  /** The game's date comes from a Cup fixture still waiting on the league: rest is not stated. */
  pending: boolean
  /** Full days off before the game (a back-to-back is 0); null with no earlier game or while pending. */
  daysOff: number | null
  backToBack: boolean
  /** The game is the team's fourth across itself and the five nights before it. */
  fourInSix: boolean
}

/**
 * The team's next `count` dates as a calendar, read from the season list the page already loaded.
 *
 * Days off and the four-in-six count use the neighbouring games in that list, played or still
 * scheduled (D-82); a postponed or cancelled game is not a game played, so it counts as neither.
 * A game whose rest comparison waits on the Cup schedule states nothing about rest.
 */
export function buildTeamCalendar(
  games: readonly TeamScheduleGame[],
  startKey: string,
  count = CALENDAR_DAYS,
): CalendarDay[] {
  const held = games.filter((g) => !isHeldGame(g.status))
  const dayOf = new Map<string, TeamScheduleGame>()
  for (const game of games) {
    // A held game keeps its cell, so it can say it will not be played; a played game takes the date.
    if (!dayOf.has(game.date) || !isHeldGame(game.status)) dayOf.set(game.date, game)
  }
  const played = held.map((g) => dayNumber(g.date)).sort((a, b) => a - b)

  return calendarDates(startKey, count).map((date) => {
    const game = dayOf.get(date) ?? null
    const pending = Boolean(game?.cupSchedulePending)
    if (!game || pending || isHeldGame(game.status)) {
      return { date, game, pending, daysOff: null, backToBack: false, fourInSix: false }
    }
    const day = dayNumber(date)
    const earlier = played.filter((d) => d < day)
    const previous = earlier.length ? earlier[earlier.length - 1] : null
    const daysOff = previous === null ? null : day - previous - 1
    // Tonight plus three games in the five nights before it.
    const inWindow = earlier.filter((d) => day - d <= 5).length
    return { date, game, pending, daysOff, backToBack: daysOff === 0, fourInSix: inWindow >= 3 }
  })
}

/** Abbreviations of the teams this team meets in the window, in first-meeting order. */
export function windowOpponents(days: readonly CalendarDay[]): string[] {
  const seen: string[] = []
  for (const { game } of days) {
    if (game && !seen.includes(game.opponent.abbreviation)) seen.push(game.opponent.abbreviation)
  }
  return seen
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const

/** "Oct 21" from an ET date key. Read from the key itself, so no time zone can move the day. */
export function shortDate(dateKey: string): string {
  const [, month, day] = dateKey.split("-").map(Number)
  return `${MONTHS[month - 1]} ${day}`
}

export function weekday(dateKey: string): string {
  return WEEKDAYS[new Date(dayNumber(dateKey) * DAY_MS).getUTCDay()]
}

/** "Dallas Mavericks", in the branding the franchise wore that season. */
export function fullName(abbreviation: string, season: string, fallback?: { name: string; city: string }): string {
  const brand = getTeamBranding(abbreviation, season, fallback)
  return brand.city ? `${brand.city} ${brand.name}` : brand.name
}
