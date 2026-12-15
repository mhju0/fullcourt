import { getTeamBranding } from "@/lib/team-history"
import Link from "next/link"

import { formatDaysOff } from "@/lib/days-off"
import { miles, SIZE_STEP, SIZE_WORDS, type GameAnswer } from "@/lib/night-answer"
import { teamHref } from "@/lib/shell-nav"
import { ZOOM_KEY } from "@/lib/team-season"
import type { FatigueInfo, GameResponse, TeamStrip as TeamStripData } from "@/types"

/**
 * The week strip (ADR 0017, amended by D-197): the days-off number first, then one team's 7 days
 * up to a game on a line, each game a dot with its opponent named under it and the game itself
 * ringed at the right edge. It draws `recentDays` from the slate and the board's fatigue facts; it
 * never makes a verdict of its own.
 */

/** Days drawn before the game: the same 7 the games-in-7-days and travel figures cover. */
const BACK = 7
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const noon = (iso: string) => Date.parse(`${iso}T12:00:00Z`)

export function Tri({ dir, hollow }: { dir: "up" | "down"; hollow?: boolean }) {
  return (
    <svg className={`fc-tri${hollow ? " fc-hollow" : ""}`} viewBox="0 0 10 10" aria-hidden="true" focusable="false">
      <path d={dir === "up" ? "M5 1.5 9 8.5H1z" : "M1 1.5H9L5 8.5z"} />
    </svg>
  )
}

function daysBetween(from: string, to: string): number {
  return Math.round((noon(to) - noon(from)) / 86_400_000)
}

interface WeekDay { before: number; weekday: string; day: number; month: string }

/** The 8 calendar days the strip shows, oldest first, the game last. */
export function weekDays(gameDate: string): WeekDay[] {
  return Array.from({ length: BACK + 1 }, (_, i) => {
    const before = BACK - i
    const d = new Date(noon(gameDate) - before * 86_400_000)
    return { before, weekday: WEEKDAY[d.getUTCDay()], day: d.getUTCDate(), month: MONTH[d.getUTCMonth()] }
  })
}

interface Stop { tonight: boolean; where: "vs" | "at"; opponent: string; played: boolean }

/** One slot per day of the week shown: a game, or null for a day without one. */
function weekStops(game: GameResponse, side: "home" | "away", strip: TeamStripData): (Stop | null)[] {
  const stops: (Stop | null)[] = Array.from({ length: BACK + 1 }, () => null)
  for (const day of strip.days) {
    const before = daysBetween(day.date, game.date)
    if (before < 1 || before > BACK) continue
    stops[BACK - before] = {
      tonight: false,
      // At a neutral site neither team is at the other's arena, so it reads "vs".
      where: day.home || day.neutralCity ? "vs" : "at",
      opponent: day.opponent ? getTeamBranding(day.opponent, game.season).abbreviation : "",
      played: day.played,
    }
  }
  const other = side === "home" ? game.awayTeam : game.homeTeam
  stops[BACK] = {
    tonight: true,
    where: side === "home" || game.neutralCity ? "vs" : "at",
    opponent: getTeamBranding(other.abbreviation, game.season).abbreviation,
    played: game.status === "final",
  }
  return stops
}

/** The facts the week does not draw, for the line under a team on Game. */
export function alsoFacts(f: FatigueInfo): string[] {
  const out: string[] = []
  if (f.is4In6) out.push("4th game in 6 nights")
  else if (f.is3In4) out.push("3rd game in 4 nights")
  if (f.roadTripConsecutiveAway >= 2) out.push(`${f.roadTripConsecutiveAway} road games in a row`)
  if (f.hasTimeZoneDisplacement) out.push("two or more time zones from home")
  if (f.altitudePenalty) out.push("at altitude")
  if (f.isOvertimePenalty) out.push("last game went to overtime")
  return out
}

function Week({ fatigue, stops, days }: { fatigue: FatigueInfo; stops: (Stop | null)[]; days: WeekDay[] }) {
  const opener = fatigue.daysRest === null
  let last = -1
  for (let i = BACK - 1; i >= 0; i--) if (stops[i]) { last = i; break }
  return (
    <div className="fc-wk" aria-hidden="true">
      <div className="fc-wk-track">
        {stops.map((stop, i) => {
          const cls = [stop?.tonight ? "fc-wnow" : "", stop && i > 0 && stops[i - 1] ? "fc-wb2b" : "", !stop && i > last && !opener ? "fc-woff" : ""].filter(Boolean).join(" ")
          return <span key={i} className={cls || undefined}>{stop ? <i className={stop.tonight ? "fc-wring" : stop.played ? "fc-wdot" : "fc-wdot fc-wopen"} /> : null}</span>
        })}
      </div>
      <div className="fc-wk-names">
        {stops.map((stop, i) => (
          <span key={i} className={stop?.tonight ? "fc-wnow" : undefined}>{stop ? <>{stop.where}{stop.opponent ? <b>{stop.opponent}</b> : null}</> : null}</span>
        ))}
      </div>
      <div className="fc-wk-axis">
        {days.map((d) => <span key={d.before} className={d.before === 0 ? "fc-wnow" : undefined}><b>{d.weekday}</b><i>{d.day}</i></span>)}
      </div>
    </div>
  )
}

/** The strip's facts in words, for a screen reader. */
export function stripFacts(f: FatigueInfo, past: boolean): string[] {
  const out: string[] = []
  out.push(f.daysRest === null ? "First game of the season" : f.daysRest === 0 ? (past ? "Played the night before" : "Played last night") : `${formatDaysOff(f.daysRest)} off`)
  if (f.daysRest !== null) out.push(`${f.gamesInLast7Days} ${f.gamesInLast7Days === 1 ? "game" : "games"} in 7 days`)
  if (f.is4In6) out.push("4th game in 6 nights")
  else if (f.is3In4) out.push("3rd game in 4 nights")
  if (f.travelDistanceMiles > 0) out.push(`${miles(f.travelDistanceMiles)} mi of estimated travel in 7 days`)
  if (f.altitudePenalty) out.push("altitude")
  if (f.hasTimeZoneDisplacement) out.push("time zones")
  if (f.isOvertimePenalty) out.push("after overtime")
  if (f.roadTripConsecutiveAway >= 2) out.push(`${f.roadTripConsecutiveAway} road games in a row`)
  return out
}

/** The mark attributes `truths.spec.ts` reads: only a called side may carry the teal mark. */
export function calledMark(answer: GameAnswer) {
  return answer.call ? { "data-fc-mark": "called", "data-fc-venue": "home", "data-fc-gap": answer.call } : {}
}

/** The week in words, for a screen reader: the drawing itself is hidden from it. */
function weekWords(stops: (Stop | null)[], days: WeekDay[]): string {
  const games = stops.slice(0, BACK).flatMap((stop, i) => stop
    ? [`${days[i].weekday} ${stop.where}${stop.opponent ? ` ${stop.opponent}` : ""}${stop.played ? "" : " (not played yet)"}`]
    : [])
  return `Games in the 7 days before: ${games.length ? games.join(", ") : "none"}.`
}

/**
 * One team: its code (the link to its season), the reading in words, the days-off number and the
 * week. On Game (`full`) the facts the week does not draw are written under it.
 */
export function TeamStripRow({ game, side, answer, full }: { game: GameResponse; side: "home" | "away"; answer: GameAnswer; full?: boolean }) {
  const team = side === "home" ? game.homeTeam : game.awayTeam
  const fatigue = side === "home" ? game.homeFatigue : game.awayFatigue
  const past = game.status === "final"
  const role = answer.rested?.abbreviation === team.abbreviation ? "rest" : answer.tired?.abbreviation === team.abbreviation ? "tired" : ""
  const tone = answer.call ? role : ""
  const step = answer.size ? SIZE_STEP[answer.size] : 0
  const toneWord = role && answer.size
    ? `${SIZE_WORDS[answer.size].split(" more ")[0]} more ${role === "rest" ? "rested" : "tired"}`
    : answer.kind === "even" ? "About even" : answer.kind === "cup" ? "Waiting on the Cup schedule" : answer.kind === "missing" ? "Not measured" : ""
  const shown = answer.kind === "cup" || answer.kind === "missing" ? null : fatigue
  const strip = game.recentDays?.[side]
  // The season strip on Team grows out of this one (the prototype's zoom).
  const zoom = () => { try { sessionStorage.setItem(ZOOM_KEY, team.abbreviation) } catch { /* storage off */ } }
  const mark = role === "rest" ? calledMark(answer) : {}
  const code = getTeamBranding(team.abbreviation, game.season).abbreviation
  const name = `${team.city} ${team.name}`
  const days = weekDays(game.date)
  const stops = shown && strip ? weekStops(game, side, strip) : null
  const also = full && shown ? alsoFacts(shown) : []
  const opener = shown?.daysRest === null
  return (
    <div className="fc-srow" data-tone={tone} {...mark}>
      <div className="fc-shead">
        <Link className="fc-tlink" href={teamHref(team.abbreviation)} onClick={zoom} aria-label={`${code}, ${name} season`}>{code}</Link>
        <span className="fc-tone">
          {role ? <Tri dir={role === "rest" ? "up" : "down"} hollow={!answer.call} /> : null}
          {answer.kind === "missing" ? <span className="fc-dash" aria-hidden="true">—</span> : null}
          {toneWord}
          {role ? (
            <span className="fc-pips" aria-hidden="true">
              {[1, 2, 3].map((n) => <i key={n} className={n <= step ? "fc-on" : undefined} />)}
            </span>
          ) : null}
        </span>
      </div>
      {shown ? (
        <>
          <p className="fc-vh">{name}: {stripFacts(shown, past).join(", ")}. {stops ? weekWords(stops, days) : ""}</p>
          <div className="fc-sgrid">
            <div className="fc-doff" aria-hidden="true">
              <b>{opener ? "1st" : shown.daysRest}</b>
              <span>{opener ? "game of the season" : shown.daysRest === 1 ? "day off" : "days off"}</span>
              {shown.daysRest === 0 ? <small>back-to-back</small> : null}
            </div>
            {stops ? <Week fatigue={shown} stops={stops} days={days} /> : null}
          </div>
          {also.length ? <p className="fc-also" aria-hidden="true">Also: {also.join(", ")}.</p> : null}
        </>
      ) : null}
    </div>
  )
}

/** Each team's estimated travel over the same 7 days, on one scale so the two can be compared. */
function Travel({ game, answer }: { game: GameResponse; answer: GameAnswer }) {
  const rows = (["away", "home"] as const).map((side) => {
    const team = side === "home" ? game.homeTeam : game.awayTeam
    const fatigue = side === "home" ? game.homeFatigue : game.awayFatigue
    const role = answer.rested?.abbreviation === team.abbreviation ? "rest" : answer.tired?.abbreviation === team.abbreviation ? "tired" : ""
    return {
      side,
      code: getTeamBranding(team.abbreviation, game.season).abbreviation,
      distance: fatigue ? Math.round(fatigue.travelDistanceMiles) : null,
      tone: answer.call ? role : "",
    }
  })
  if (rows.some((row) => row.distance === null)) return null
  // The scale ends at the next 1,000 miles above the longer week, so the two bars share it.
  const scale = Math.max(1000, Math.ceil(Math.max(...rows.map((row) => row.distance ?? 0)) / 1000) * 1000)
  return (
    <div className="fc-trav">
      <p className="fc-trav-h">Estimated travel in the last 7 days</p>
      {rows.map((row) => (
        <div className="fc-trow" key={row.side} data-tone={row.tone}>
          <p><span className="fc-tcode">{row.code}</span><b>{miles(row.distance ?? 0)} mi</b></p>
          <div className="fc-tbar" aria-hidden="true"><span style={{ width: `${((row.distance ?? 0) / scale) * 100}%` }} /></div>
        </div>
      ))}
      <div className="fc-tscale" aria-hidden="true"><span>0</span><span>{miles(scale)} mi</span></div>
    </div>
  )
}

export function Strips({ game, answer, full, dayName }: { game: GameResponse; answer: GameAnswer; full?: boolean; dayName: string }) {
  const days = weekDays(game.date)
  const from = days[0]
  const to = days[BACK]
  return (
    <div className="fc-strips">
      <div className="fc-axis" aria-hidden="true"><span>{from.month} {from.day} to {to.month} {to.day}</span><span>{dayName}</span></div>
      <TeamStripRow game={game} side="away" answer={answer} full={full} />
      <TeamStripRow game={game} side="home" answer={answer} full={full} />
      {full && answer.kind !== "cup" && answer.kind !== "missing" ? <Travel game={game} answer={answer} /> : null}
    </div>
  )
}

/** The week's marks, for the How this works dialog. */
export function LegendFull() {
  return (
    <ul className="fc-legend fc-wk-key">
      <li><span className="fc-wk-track" aria-hidden="true"><span><i className="fc-wdot" /></span></span><span>A game, with the opponent under it: &quot;vs&quot; at home or at a neutral site, &quot;at&quot; on the road.</span></li>
      <li><span className="fc-wk-track" aria-hidden="true"><span><i className="fc-wdot" /></span><span className="fc-wb2b"><i className="fc-wdot" /></span></span><span>Games on back-to-back nights, joined by a thick line.</span></li>
      <li><span className="fc-wk-track" aria-hidden="true"><span className="fc-wnow"><i className="fc-wring" /></span></span><span>This game, at the right edge: tonight, or the night you are looking at.</span></li>
      <li><span className="fc-wk-track" aria-hidden="true"><span><i className="fc-wdot fc-wopen" /></span></span><span>A game on the schedule that has not been played yet.</span></li>
      <li><span className="fc-wk-track" aria-hidden="true"><span className="fc-woff" /></span><span>Shaded days: the days off since the last game. They add up to the big number.</span></li>
    </ul>
  )
}
