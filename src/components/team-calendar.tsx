"use client"

import { useMemo, useState } from "react"

import { CUP_FATIGUE_PENDING_NOTE } from "@/lib/cup-schedule-copy"
import { gamePhase } from "@/lib/game-phase"
import { buildTeamCalendar, fullName, shortDate, weekday, windowOpponents, type CalendarDay } from "@/lib/team-calendar"
import { getTeamBranding } from "@/lib/team-history"
import { MONO_FONT_STACK, SPACE_CARD, termCardStyle, termSelectClass, termSelectStyle, TRACK, TYPE } from "@/lib/terminal-styles"
import type { TeamScheduleGame } from "@/types"

const MUTED = { color: "var(--term-text-muted)" } as const

/** "@" for away and "N" at a neutral site; a home game carries no mark, so seven columns fit a phone. */
function venueMark(game: TeamScheduleGame): string {
  return game.neutralCity ? "N" : game.isHome ? "" : "@"
}

function badge(game: TeamScheduleGame, season: string): string {
  return getTeamBranding(game.opponent.abbreviation, season, game.opponent).abbreviation
}

/** One line of the cell: the venue mark and opponent badge, or a dash on an off day. */
function CellLine({ day, season, tone }: { day: CalendarDay | undefined; season: string; tone: "first" | "second" }) {
  const base = {
    fontSize: TYPE.label,
    fontWeight: tone === "first" ? 700 : 500,
    // The second team's line is set off by a rule above it, not by a colour that would imply a side.
    ...(tone === "second" ? { borderTop: "1px solid var(--term-hairline)", paddingTop: 2 } : null),
  } as const
  if (!day?.game) {
    return (
      <span className="mono block" style={{ ...base, ...MUTED }}>
        <span aria-hidden>—</span>
        <span className="sr-only">no game</span>
      </span>
    )
  }
  const game = day.game
  return (
    <span className="mono block whitespace-nowrap" style={base}>
      {venueMark(game) && <span style={MUTED}>{venueMark(game)} </span>}
      {badge(game, season)}
    </span>
  )
}

/** The sentence a date reads as, for one team: opponent, venue, tip time and rest. */
function describeDay(day: CalendarDay | undefined, teamName: string, season: string, now: number): string {
  const game = day?.game
  if (!day || !game) return `${teamName}: no game.`
  const opponent = fullName(game.opponent.abbreviation, season, game.opponent)
  const matchup = game.neutralCity
    ? `Against ${opponent} at a neutral site in ${game.neutralCity}.`
    : game.isHome
      ? `Home against ${opponent}.`
      : `Away at ${opponent}.`
  const phase = gamePhase(game.status, game.tipOffUtc, now)
  const tip =
    phase === "postponed" || phase === "cancelled"
      ? ` ${phase === "postponed" ? "Postponed" : "Cancelled"}.`
      : game.tipOffEt
        ? ` Tip-off ${game.tipOffEt}.`
        : ""
  if (phase === "postponed" || phase === "cancelled") return `${teamName}: ${matchup}${tip}`
  if (day.pending) return `${teamName}: ${matchup}${tip} Days off to be determined. ${CUP_FATIGUE_PENDING_NOTE}`
  const rest =
    day.daysOff === null
      ? " First game of the season."
      : ` ${day.daysOff} full ${day.daysOff === 1 ? "day" : "days"} off before the game.`
  const flags = [day.backToBack ? "Back-to-back." : "", day.fourInSix ? "Fourth game in six nights." : ""]
    .filter(Boolean)
    .join(" ")
  return `${teamName}: ${matchup}${tip}${rest}${flags ? ` ${flags}` : ""}`
}

/**
 * The next 14 Eastern dates for the selected team, as two rows of seven, with an optional second team
 * read against it. Everything is derived from the season lists the page already loaded.
 */
export function TeamCalendar({
  team,
  teamGames,
  compare,
  compareGames,
  compareError,
  onCompareChange,
  season,
  today,
  now,
}: {
  team: string
  teamGames: readonly TeamScheduleGame[]
  compare: string | null
  compareGames: readonly TeamScheduleGame[] | undefined
  compareError: boolean
  onCompareChange: (abbreviation: string | null) => void
  season: string
  today: string
  now: number
}) {
  const days = useMemo(() => buildTeamCalendar(teamGames, today), [teamGames, today])
  const opponents = useMemo(() => windowOpponents(days), [days])
  const compareDays = useMemo(
    () => (compare && compareGames ? buildTeamCalendar(compareGames, today) : null),
    [compare, compareGames, today],
  )
  const [picked, setPicked] = useState<string>(today)
  const selected = days.some((d) => d.date === picked) ? picked : today

  const teamAbbr = getTeamBranding(team, season).abbreviation
  const compareAbbr = compare ? getTeamBranding(compare, season).abbreviation : null
  const teamName = fullName(team, season)
  const compareName = compare ? fullName(compare, season) : null
  const selectedIndex = days.findIndex((d) => d.date === selected)
  const hasGame = days.some((d) => d.game)

  return (
    <section
      aria-labelledby="team-calendar-heading"
      data-testid="team-calendar"
      className="flex flex-col gap-3"
      style={{ ...termCardStyle, padding: SPACE_CARD }}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id="team-calendar-heading"
            className="mono m-0"
            style={{ fontSize: TYPE.label, letterSpacing: TRACK.label, color: "var(--term-text-muted)", fontWeight: 600 }}
          >
            NEXT 14 DAYS
          </h2>
          <p className="m-0" style={{ fontSize: TYPE.data, ...MUTED }}>
            Eastern dates from today. {teamAbbr} on the top line
            {compareAbbr ? `, ${compareAbbr} beneath it` : ""}; @ is away, N a neutral site, a dash a day off.
          </p>
        </div>
        {opponents.length > 0 && (
          <div className="flex min-w-0 flex-col gap-2">
            <label
              htmlFor="team-compare-select"
              className="mono"
              style={{ fontSize: TYPE.label, letterSpacing: TRACK.label, ...MUTED, fontWeight: 600 }}
            >
              COMPARE WITH
            </label>
            <select
              id="team-compare-select"
              value={compare && opponents.includes(compare) ? compare : ""}
              onChange={(e) => onCompareChange(e.target.value || null)}
              className={`${termSelectClass} min-h-11 w-56 max-w-full`}
              style={{ ...termSelectStyle, fontSize: 16, fontFamily: MONO_FONT_STACK }}
            >
              <option value="">No second team</option>
              {opponents.map((abbreviation) => (
                <option key={abbreviation} value={abbreviation}>
                  {fullName(abbreviation, season)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!hasGame ? (
        <p className="m-0" data-testid="team-calendar-empty" style={{ fontSize: TYPE.body, ...MUTED }}>
          {teamName} has no games in these 14 days.
        </p>
      ) : (
        <div className="grid grid-cols-7 gap-1" role="group" aria-label={`${teamName}, next 14 days`}>
          {days.map((day, i) => {
            const isSelected = day.date === selected
            const other = compareDays?.[i]
            return (
              <button
                key={day.date}
                type="button"
                data-testid="team-calendar-cell"
                data-date={day.date}
                aria-pressed={isSelected}
                onClick={() => setPicked(day.date)}
                className="fc-control-button flex min-h-[64px] min-w-0 flex-col items-center justify-start gap-1 px-0.5 py-2"
                style={{
                  border: `1px solid ${isSelected ? "var(--term-accent)" : "var(--term-border)"}`,
                  boxShadow: isSelected ? "inset 0 0 0 1px var(--term-accent)" : undefined,
                  borderRadius: "var(--term-radius-sm)",
                  background: day.date === today ? "color-mix(in srgb, var(--term-accent) 6%, var(--term-surface))" : "var(--term-surface)",
                  color: "var(--term-text)",
                  fontFamily: "inherit",
                }}
              >
                <span className="mono flex flex-col items-center leading-tight" style={{ fontSize: TYPE.micro, ...MUTED }}>
                  <span>{weekday(day.date).toUpperCase()}</span>
                  <span className="whitespace-nowrap">{shortDate(day.date)}</span>
                </span>
                <CellLine day={day} season={season} tone="first" />
                {compareDays && <CellLine day={other} season={season} tone="second" />}
              </button>
            )
          })}
        </div>
      )}

      {hasGame && (
        <div
          aria-live="polite"
          data-testid="team-calendar-readout"
          className="flex flex-col gap-1"
          style={{ fontSize: TYPE.body, borderTop: "1px solid var(--term-hairline)", paddingTop: 12 }}
        >
          <p className="m-0" style={{ fontWeight: 700 }}>
            {weekday(selected)}, {shortDate(selected)}
          </p>
          <p className="m-0">{describeDay(days[selectedIndex], teamName, season, now)}</p>
          {compareName &&
            (compareDays ? (
              <p className="m-0">{describeDay(compareDays[selectedIndex], compareName, season, now)}</p>
            ) : compareError ? (
              <p className="m-0" style={MUTED}>
                {compareName}&rsquo;s schedule did not load.
              </p>
            ) : (
              <p className="m-0" style={MUTED}>
                Loading {compareName}&rsquo;s schedule…
              </p>
            ))}
        </div>
      )}
    </section>
  )
}
