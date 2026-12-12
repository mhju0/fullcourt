import { getTeamBranding } from "@/lib/team-history"
import Link from "next/link"
import type { ReactNode } from "react"

import { formatDaysOff } from "@/lib/days-off"
import { miles, SIZE_STEP, SIZE_WORDS, teamCity, type GameAnswer } from "@/lib/night-answer"
import { teamHref } from "@/lib/shell-nav"
import { ZOOM_KEY } from "@/lib/team-season"
import type { FatigueInfo, GameResponse, TeamStrip as TeamStripData } from "@/types"

/**
 * The 10-day strip (ADR 0017): one team's last 10 days up to a game, on a line, one mark per game
 * day, the game itself ringed at the right edge. It draws `recentDays` from the slate (PR 3) and
 * the board's fatigue facts; it never makes a verdict of its own.
 */

/** Day 0 (this game) sits at the right edge; day 9 at the left. */
const X = (daysBefore: number) => 228 - daysBefore * 24
const BASE = 32

export function Tri({ dir, hollow }: { dir: "up" | "down"; hollow?: boolean }) {
  return (
    <svg className={`fc-tri${hollow ? " fc-hollow" : ""}`} viewBox="0 0 10 10" aria-hidden="true" focusable="false">
      <path d={dir === "up" ? "M5 1.5 9 8.5H1z" : "M1 1.5H9L5 8.5z"} />
    </svg>
  )
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000)
}

function StripSvg({ fatigue, strip, gameDate, awayTonight }: {
  fatigue: FatigueInfo | null
  strip: TeamStripData | undefined
  gameDate: string
  awayTonight: boolean
}) {
  if (!fatigue || !strip) {
    return (
      <svg viewBox="0 0 240 48" aria-hidden="true" focusable="false">
        <rect className="s-now" x="216" y="2" width="24" height="44" rx="4" />
        <line className="s-none" x1="6" y1={BASE} x2="234" y2={BASE} />
      </svg>
    )
  }
  // Newest first, as days before this game.
  const days = strip.days
    .map((d) => ({ before: daysBetween(d.date, gameDate), played: d.played }))
    .filter((d) => d.before >= 1 && d.before <= 9)
    .sort((a, b) => a.before - b.before)
  const opener = fatigue.daysRest === null
  const all = [0, ...days.map((d) => d.before)]
  const parts: ReactNode[] = []
  if (fatigue.travelDistanceMiles >= 500 && !opener) {
    const from = X(days.length ? days[days.length - 1].before : 7)
    const to = X(0)
    const apex = fatigue.travelDistanceMiles >= 2000 ? 3 : fatigue.travelDistanceMiles >= 1000 ? 7 : 11
    parts.push(<path key="arc" className="s-arc" d={`M${from} ${BASE - 8} Q${(from + to) / 2} ${2 * apex - (BASE - 8)} ${to - 4} ${BASE - 9}`} />)
  }
  for (let i = 0; i < all.length - 1; i++) {
    if (all[i + 1] - all[i] === 1) parts.push(<line key={`p${i}`} className="s-pair" x1={X(all[i + 1])} y1={BASE} x2={X(all[i])} y2={BASE} />)
  }
  const road = Math.min(fatigue.roadTripConsecutiveAway || 0, all.length)
  if (road > 0) {
    const span = awayTonight ? all.slice(0, road) : all.slice(1, road + 1)
    if (span.length) {
      const a = X(span[span.length - 1]) - 7
      const b = X(span[0]) + 7
      parts.push(<path key="road" className="s-road" d={`M${a} ${BASE + 9} v4 H${b} v-4`} />)
    }
  }
  return (
    <svg viewBox="0 0 240 48" aria-hidden="true" focusable="false">
      <rect className="s-now" x="216" y="2" width="24" height="44" rx="4" />
      <line className="s-past" x1="6" y1={BASE} x2={X(7) - 8} y2={BASE} />
      <line className="s-base" x1={X(7) - 8} y1={BASE} x2="234" y2={BASE} />
      {Array.from({ length: 10 }, (_, d) => <line key={`t${d}`} className="s-tick" x1={X(d)} y1={BASE + 4} x2={X(d)} y2={BASE + 7} />)}
      {parts}
      {days.map((d) => <circle key={`d${d.before}`} className={`s-dot${d.played ? "" : " s-open"}`} cx={X(d.before)} cy={BASE} r="5" />)}
      {fatigue.isOvertimePenalty && days.length ? <path className="s-ot" d={`M${X(days[0].before) - 4} ${BASE - 13} h8 M${X(days[0].before)} ${BASE - 17} v8`} /> : null}
      <circle className="s-ring" cx={X(0)} cy={BASE} r="6.5" />
      <circle className="s-core" cx={X(0)} cy={BASE} r="2.75" />
      {fatigue.altitudePenalty ? <path className="s-alt" d={`M${X(0) - 5} 15 l5 -9 l5 9 z`} /> : null}
      {fatigue.hasTimeZoneDisplacement ? <path className="s-tz" d={`M${X(0) - 21} 8 l4 4 l-4 4 M${X(0) - 15} 8 l4 4 l-4 4`} /> : null}
    </svg>
  )
}

/** The strip's facts in words, for its accessible name and the Game page's caption. */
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

function restShort(f: FatigueInfo | null, past: boolean): string {
  if (!f) return ""
  if (f.daysRest === null) return "first game"
  if (f.daysRest === 0) return past ? "played the night before" : "played last night"
  return `${formatDaysOff(f.daysRest)} off`
}

/** The mark attributes `truths.spec.ts` reads: only a called side may carry the teal mark. */
export function calledMark(answer: GameAnswer) {
  return answer.call ? { "data-fc-mark": "called", "data-fc-venue": "home", "data-fc-gap": answer.call } : {}
}

/**
 * One team's row. On a card the team code is the link (the card itself opens the game); on Game
 * the whole row is, with the facts written under it.
 */
export function TeamStripRow({ game, side, answer, asLink }: { game: GameResponse; side: "home" | "away"; answer: GameAnswer; asLink?: boolean }) {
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
  const mi = shown && shown.travelDistanceMiles >= 500 ? `${miles(shown.travelDistanceMiles)} mi` : ""
  const facts = [restShort(shown, past), mi].filter(Boolean).join(" · ")
  const line = (
    <span className="fc-sline">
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
      <span className="fc-mi">{facts}</span>
    </span>
  )
  const svg = <StripSvg fatigue={shown} strip={game.recentDays?.[side]} gameDate={game.date} awayTonight={side === "away" || game.neutralCity !== null} />
  const to = teamHref(team.abbreviation)
  // The season strip on Team grows out of this one (the prototype's 10-day zoom).
  const zoom = () => { try { sessionStorage.setItem(ZOOM_KEY, team.abbreviation) } catch { /* storage off */ } }
  const mark = role === "rest" ? calledMark(answer) : {}
  const code = getTeamBranding(team.abbreviation, game.season).abbreviation
  const full = `${team.city} ${team.name}`
  if (!asLink) {
    return (
      <div className="fc-srow" data-tone={tone} {...mark}>
        <Link className="fc-tlink" href={to} onClick={zoom} aria-label={`${code}, ${full} season`}>{code}</Link>
        <span className="fc-sbody">{line}{svg}</span>
      </div>
    )
  }
  const words = shown ? stripFacts(shown, past) : null
  // The visible text is the link's name (WCAG 2.5.3), with the team and the destination added
  // for a screen reader.
  return (
    <Link className="fc-srow" data-tone={tone} {...mark} href={to} onClick={zoom}>
      <span className="fc-vh">{full}, the last 10 days up to this game: </span>
      <span className="fc-abbr">{code}</span>
      <span className="fc-sbody">{line}{svg}</span>
      {words ? <span className="fc-cap">{words.join(" · ")}</span> : null}
      <span className="fc-vh">. View season for {teamCity(team)}.</span>
    </Link>
  )
}

export function Strips({ game, answer, asLink, dayName }: { game: GameResponse; answer: GameAnswer; asLink?: boolean; dayName: string }) {
  return (
    <div className="fc-strips">
      <div className="fc-axis" aria-hidden="true"><span>Last 10 days</span><span>{dayName}</span></div>
      <TeamStripRow game={game} side="away" answer={answer} asLink={asLink} />
      <TeamStripRow game={game} side="home" answer={answer} asLink={asLink} />
    </div>
  )
}

const KEY = {
  game: <svg viewBox="0 0 28 14" aria-hidden="true"><line className="s-base" x1="0" y1="7" x2="28" y2="7" /><circle className="s-dot" cx="14" cy="7" r="4.5" /></svg>,
  b2b: <svg viewBox="0 0 28 14" aria-hidden="true"><line className="s-pair" x1="8" y1="7" x2="20" y2="7" /><circle className="s-dot" cx="8" cy="7" r="4.5" /><circle className="s-dot" cx="20" cy="7" r="4.5" /></svg>,
  now: <svg viewBox="0 0 28 14" aria-hidden="true"><line className="s-base" x1="0" y1="7" x2="28" y2="7" /><circle className="s-ring" cx="14" cy="7" r="5.5" /><circle className="s-core" cx="14" cy="7" r="2.25" /></svg>,
  arc: <svg viewBox="0 0 28 14" aria-hidden="true"><path className="s-arc" d="M3 12 Q14 -6 25 12" /></svg>,
  alt: <svg viewBox="0 0 28 14" aria-hidden="true"><path className="s-alt" d="M8 13 l6 -11 l6 11 z" /></svg>,
  tz: <svg viewBox="0 0 28 14" aria-hidden="true"><path className="s-tz" d="M9 3 l4 4 l-4 4 M15 3 l4 4 l-4 4" /></svg>,
  road: <svg viewBox="0 0 28 14" aria-hidden="true"><path className="s-road" d="M4 4 v5 H24 v-5" /></svg>,
  open: <svg viewBox="0 0 28 14" aria-hidden="true"><line className="s-base" x1="0" y1="7" x2="28" y2="7" /><circle className="s-dot s-open" cx="14" cy="7" r="4.5" /></svg>,
  ot: <svg viewBox="0 0 28 14" aria-hidden="true"><path className="s-ot" d="M9 7 h10 M14 2 v10" /></svg>,
}

/** The strip's marks in one line, for the first strip a page shows. The full key is in How this works. */
export function LegendInline() {
  return (
    <details className="fc-keyd">
      <summary>How to read a strip</summary>
      <ul className="fc-keyline" aria-label="How to read a strip">
        <li>{KEY.game}<span>Game</span></li>
        <li>{KEY.b2b}<span>Back-to-back</span></li>
        <li>{KEY.arc}<span>Flew 500+ miles</span></li>
        <li>{KEY.road}<span>Road trip</span></li>
        <li>{KEY.tz}<span>Time zones</span></li>
        <li>{KEY.alt}<span>Altitude</span></li>
        <li>{KEY.open}<span>Not played yet</span></li>
        <li>{KEY.now}<span>This game</span></li>
      </ul>
    </details>
  )
}

/** The full key, for the How this works dialog. */
export function LegendFull() {
  return (
    <ul className="fc-legend">
      <li>{KEY.game}<span>A game day.</span></li>
      <li>{KEY.b2b}<span>Games on back-to-back nights.</span></li>
      <li>{KEY.now}<span>This game, at the right edge: tonight, or the night you are looking at.</span></li>
      <li>{KEY.open}<span>A game on the schedule that has not been played yet.</span></li>
      <li>{KEY.arc}<span>The strip shows 10 days. An arc marks at least 500 miles of estimated travel over the last 7 days, including the trip to this game.</span></li>
      <li>{KEY.road}<span>A run of road games.</span></li>
      <li>{KEY.alt}<span>Playing at altitude tonight.</span></li>
      <li>{KEY.tz}<span>Still adjusting after crossing 2 or more time zones.</span></li>
      <li>{KEY.ot}<span>The last game went to overtime.</span></li>
    </ul>
  )
}
