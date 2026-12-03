"use client"

import { useMemo, useState } from "react"

import { TeamLogo } from "@/components/matchup-parts"
import { CUP_FATIGUE_PENDING_NOTE } from "@/lib/cup-schedule-copy"
import { gamePhase } from "@/lib/game-phase"
import { buildTeamCalendar, fullName, shortDate, weekday, type CalendarDay } from "@/lib/team-calendar"
import { getTeamBranding } from "@/lib/team-history"
import { SPACE_CARD, termCardStyle, TRACK, TYPE } from "@/lib/terminal-styles"
import type { TeamScheduleGame } from "@/types"

const MUTED = { color: "var(--term-text-muted)" } as const

/**
 * One date's game: the opponent's logo over its abbreviation, "@" before an away game and "*" after
 * a neutral-site one (the readout names the site). A postponed or cancelled game is dimmed.
 */
function CellGame({ day, season, now }: { day: CalendarDay; season: string; now: number }) {
  const game = day.game
  if (!game) {
    return (
      <span className="mono block text-center leading-tight" style={{ fontSize: TYPE.micro, ...MUTED }}>
        No game
      </span>
    )
  }
  const brand = getTeamBranding(game.opponent.abbreviation, season, game.opponent)
  const phase = gamePhase(game.status, game.tipOffUtc, now)
  const held = phase === "postponed" || phase === "cancelled"
  return (
    <span className="flex flex-col items-center gap-1" style={held ? { opacity: 0.45 } : undefined}>
      {/* Decorative: the abbreviation beneath it names the team for every reader. */}
      <span aria-hidden data-testid="team-calendar-logo">
        <TeamLogo abbreviation={game.opponent.abbreviation} season={season} fallback={game.opponent} size={24} />
      </span>
      <span className="mono block whitespace-nowrap" style={{ fontSize: TYPE.label, fontWeight: 700 }}>
        {!game.isHome && !game.neutralCity && <span style={MUTED}>@ </span>}
        {brand.abbreviation}
        {game.neutralCity && (
          <>
            <span aria-hidden style={MUTED}>*</span>
            <span className="sr-only"> (neutral site)</span>
          </>
        )}
      </span>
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
 * The next 14 Eastern dates for the selected team, as two rows of seven, read from the season list
 * the page already loaded.
 */
export function TeamCalendar({
  team,
  teamGames,
  season,
  today,
  now,
}: {
  team: string
  teamGames: readonly TeamScheduleGame[]
  season: string
  today: string
  now: number
}) {
  const days = useMemo(() => buildTeamCalendar(teamGames, today), [teamGames, today])
  const [picked, setPicked] = useState<string>(today)
  const selected = days.some((d) => d.date === picked) ? picked : today

  const teamName = fullName(team, season)
  const selectedIndex = days.findIndex((d) => d.date === selected)
  const hasGame = days.some((d) => d.game)

  return (
    <section
      aria-labelledby="team-calendar-heading"
      data-testid="team-calendar"
      className="flex flex-col gap-3"
      style={{ ...termCardStyle, padding: SPACE_CARD }}
    >
      <h2
        id="team-calendar-heading"
        className="mono m-0"
        style={{ fontSize: TYPE.label, letterSpacing: TRACK.label, color: "var(--term-text-muted)", fontWeight: 600 }}
      >
        NEXT 14 DAYS
      </h2>

      {!hasGame ? (
        <p className="m-0" data-testid="team-calendar-empty" style={{ fontSize: TYPE.body, ...MUTED }}>
          {teamName} has no games in these 14 days.
        </p>
      ) : (
        <div className="grid grid-cols-7 gap-1" role="group" aria-label={`${teamName}, next 14 days`}>
          {days.map((day) => {
            const isSelected = day.date === selected
            const isToday = day.date === today
            return (
              <button
                key={day.date}
                type="button"
                data-testid="team-calendar-cell"
                data-date={day.date}
                aria-pressed={isSelected}
                aria-current={isToday ? "date" : undefined}
                onClick={() => setPicked(day.date)}
                className="fc-control-button flex min-h-[92px] min-w-0 flex-col items-center justify-start gap-2 px-0.5 py-2"
                style={{
                  border: `1px solid ${isSelected ? "var(--term-accent)" : day.game ? "var(--term-border)" : "var(--term-hairline)"}`,
                  boxShadow: isSelected ? "inset 0 0 0 1px var(--term-accent)" : undefined,
                  borderRadius: "var(--term-radius-sm)",
                  // An off day sits back from the page; a game day keeps the card surface.
                  background: day.game ? "var(--term-surface)" : "transparent",
                  color: "var(--term-text)",
                  fontFamily: "inherit",
                }}
              >
                <span
                  className="mono flex flex-col items-center leading-tight"
                  style={{ fontSize: TYPE.micro, ...(isToday ? { color: "var(--term-text)", fontWeight: 700 } : MUTED) }}
                >
                  <span>{isToday ? "TODAY" : weekday(day.date).toUpperCase()}</span>
                  <span className="whitespace-nowrap">{shortDate(day.date)}</span>
                </span>
                <CellGame day={day} season={season} now={now} />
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
        </div>
      )}
    </section>
  )
}
