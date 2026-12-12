"use client"

import { subject as teamSubject, teamPair } from "@/lib/team-prose"
import Link from "next/link"
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react"
import useSWR from "swr"

import { gameHref, TeamLogo, HistoryWords, MissingValue } from "@/components/nights/game-parts"
import { HowThisWorks } from "@/components/nights/how-dialog"
import { OverviewSvg } from "@/components/team/overview-svg"
import { MessageCard } from "@/components/ui/message-card"
import { usePageQuery, useSeasonUrl } from "@/hooks/useSeasonUrl"
import { apiFetcher, errMsg } from "@/lib/fetcher"
import { cupPlaceholders } from "@/lib/nba-cup"
import { browsableSeasons, formatEasternDateKey } from "@/lib/nba-season"
import { historyLine, of100, plural, SIZE_WORDS, teamCity } from "@/lib/night-answer"
import { leagueHref, tabHref } from "@/lib/shell-nav"
import { addDays, calendarDates, fullName } from "@/lib/team-calendar"
import { CURRENT_TEAM_ABBREVIATIONS, getTeamBranding } from "@/lib/team-history"
import {
  calendarByDate, dayLabel, daysBetween, gameWords, isPlayed, nextGameIndex, opponentCode, recordByRest, scheduleRank,
  teamGames, venueBaselines, ZOOM_KEY, type RecordCell, type TeamGame,
} from "@/lib/team-season"
import type { AnalysisResponse, ScheduleDisparityResponse, TeamScheduleGame } from "@/types"

const SEASONS = browsableSeasons()
const LATEST_SEASON = SEASONS[SEASONS.length - 1]

interface TeamName { abbreviation: string; city: string; name: string }

function teamName(abbreviation: string, season: string): TeamName {
  const brand = getTeamBranding(abbreviation, season)
  return { abbreviation, city: brand.city, name: brand.name }
}
const city = teamCity

// ─── Pickers ─────────────────────────────────────────────────────

function Pickers({ team, season, onTeam, onSeason }: {
  team: string | null
  season: string
  onTeam: (team: string) => void
  onSeason: (season: string) => void
}) {
  const options = useMemo(
    () => CURRENT_TEAM_ABBREVIATIONS.map((a) => ({ a, label: fullName(a, season) })).sort((x, y) => x.label.localeCompare(y.label)),
    [season],
  )
  return (
    <div className="fc-teampick">
      <span className="fc-field">
        <label htmlFor="tsel">Team</label>
        <select id="tsel" value={team ?? ""} onChange={(e) => onTeam(e.target.value)}>
          {team ? null : <option value="" disabled>Pick a team</option>}
          {options.map((o) => <option key={o.a} value={o.a}>{o.label}</option>)}
        </select>
      </span>
      <span className="fc-field">
        <label htmlFor="ssel">Season</label>
        <select id="ssel" value={season} onChange={(e) => onSeason(e.target.value)}>
          {[...SEASONS].reverse().map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </span>
    </div>
  )
}

function AllTeams({ current, season, open }: { current: string | null; season: string; open?: boolean }) {
  const href = (a: string) => `/teams?${new URLSearchParams({ team: a, ...(season !== LATEST_SEASON ? { season } : {}) })}`
  return (
    <details className="fc-picker" open={open}>
      <summary>All 30 teams</summary>
      <ul className="fc-teams">
        {CURRENT_TEAM_ABBREVIATIONS.map((a) => (
          <li key={a}>
            <Link href={href(a)} aria-current={a === current ? "true" : undefined}>
              <span className="fc-vh">{getTeamBranding(a, season).abbreviation}, </span>
              <TeamLogo abbreviation={a} season={season} />
              <span>{fullName(a, season)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  )
}

// ─── The season strip ────────────────────────────────────────────

const OFFSET = { small: "1.625rem", medium: "2.25rem", large: "3rem" } as const
const SIZE_CLASS = { small: "fc-s1", medium: "fc-s2", large: "fc-s3" } as const

function Mark({ game }: { game: TeamGame }) {
  const ink = game.role ? "" : " fc-n"
  if (game.sign === 1 && game.size) {
    return (
      <>
        <span className={`fc-gbar fc-up ${SIZE_CLASS[game.size]}${ink}`} />
        <span className={`fc-sign fc-up${ink}`} style={{ bottom: `calc(50% + ${OFFSET[game.size]})` }}>+</span>
      </>
    )
  }
  if (game.sign === -1 && game.size) {
    return (
      <>
        <span className={`fc-gbar fc-down ${SIZE_CLASS[game.size]}${ink}`} />
        <span className={`fc-sign fc-down${ink}`} style={{ top: `calc(50% + ${OFFSET[game.size]})` }}>{"−"}</span>
      </>
    )
  }
  if (game.sign === 0) return <span className="fc-sign fc-eq">=</span>
  if (game.kind === "cup") return <span className="fc-sign fc-cup">CUP</span>
  return <span className="fc-sign fc-eq">—</span>
}

function SeasonStrip({ team, season, games, next, today }: {
  team: TeamName
  season: string
  games: readonly TeamGame[]
  next: number
  today: string
}) {
  const zoom = useZoomOnArrival(team.abbreviation)
  const calendar = useMemo(() => calendarByDate(games), [games])
  const code = (g: TeamGame) => opponentCode(g, season)
  const words = (i: number) => gameWords(team, games[i], city, calendar.get(games[i].date))
  const initial = next >= 0 ? next : games.length - 1
  const [sel, setSel] = useState(initial)
  const scroller = useRef<HTMLDivElement>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  const t0 = games[0].date
  const dayOf = (date: string) => daysBetween(t0, date) + 2
  const total = dayOf(games[games.length - 1].date) + 3
  const at = (d: number): CSSProperties => ({ left: `calc(${d} * var(--day))` })

  const months: { day: number; label: string }[] = []
  for (let d = 0; d < total; d++) {
    const date = new Date(Date.parse(`${t0}T12:00:00Z`) + (d - 2) * 86_400_000)
    if (date.getUTCDate() === 1 || !months.length) months.push({ day: d, label: date.toLocaleDateString("en-US", { timeZone: "UTC", month: "long" }) })
  }
  const cup = games.map((g, i) => (g.kind === "cup" ? i : -1)).filter((i) => i >= 0)
  const todayDay = dayOf(today)
  const todayShown = todayDay >= 0 && todayDay < total
  const gameToday = games.some((g) => g.date === today)

  const center = (i: number, frac: number) => {
    const sc = scroller.current, b = buttons.current[i]
    if (!sc || !b) return
    sc.scrollLeft = Math.max(0, b.offsetLeft + b.offsetWidth / 2 - sc.clientWidth * frac)
  }
  // Land on the next game (or the last one), a little right of centre, so the run-up shows.
  useEffect(() => {
    const sc = scroller.current
    if (!sc) return
    const prev = sc.style.scrollBehavior
    sc.style.scrollBehavior = "auto"
    center(initial, 0.68)
    sc.style.scrollBehavior = prev
  }, [initial])

  const select = (i: number, scroll: boolean) => {
    setSel(i)
    if (scroll) center(i, 0.5)
  }
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const i = buttons.current.findIndex((b) => b === event.target)
    if (i < 0) return
    const j = event.key === "ArrowRight" ? i + 1 : event.key === "ArrowLeft" ? i - 1 : event.key === "Home" ? 0 : event.key === "End" ? games.length - 1 : -1
    if (j < 0 || j >= games.length) return
    event.preventDefault()
    select(j, false)
    buttons.current[j]?.focus()
  }
  const step = (dir: number) => scroller.current?.scrollBy({ left: dir * scroller.current.clientWidth * 0.8 })

  const played = games.filter(isPlayed).length
  const cupLater = cupPlaceholders(season, games.map((g) => g.date))
  const label = `${team.city} ${team.name} season calendar, ${games.length} games. Scrolls sideways. Use the left and right arrow keys to move between games.`

  return (
    <div className="fc-season-wrap">
      <div className="fc-ovcap" aria-hidden="true">
        <span>Opening night</span>
        <span>{played} played · {games.length - played} to go</span>
        <span>Game {games.length}</span>
      </div>
      <div className="fc-overview">
        <OverviewSvg marks={games} next={next} />
        {next >= 0 ? <span className="fc-nx" style={{ left: `${((next + 0.5) / games.length) * 100}%` }} aria-hidden="true">NEXT</span> : null}
        <span className="fc-cursor" style={{ left: `${((sel + 0.5) / games.length) * 100}%` }} />
        <input
          type="range" min={1} max={games.length} step={1} value={sel + 1}
          aria-label={`Jump to a game, 1 to ${games.length}`} aria-valuetext={words(sel)}
          onChange={(e) => select(Number(e.target.value) - 1, true)}
        />
      </div>
      <div ref={scroller} className={`fc-season${zoom ? " fc-zoom-in" : ""}`} tabIndex={0} role="group" aria-label={label} onKeyDown={onKey}>
        <div className="fc-season-track" style={{ width: `calc(${total} * var(--day))` }}>
          {cup.length ? (
            <span className="fc-cupband" aria-hidden="true" style={{ ...at(dayOf(games[cup[0]].date)), width: `calc(${dayOf(games[cup[cup.length - 1]].date) - dayOf(games[cup[0]].date) + 1} * var(--day))` }}>
              <b>NBA Cup schedule pending</b>
            </span>
          ) : null}
          <div className="fc-months" aria-hidden="true">
            {months.map((m, i) => (
              <span key={m.day} className="fc-mon" style={{ width: `calc(${(i + 1 < months.length ? months[i + 1].day : total) - m.day} * var(--day))` }}><b>{m.label}</b></span>
            ))}
          </div>
          <span className="fc-sline-mid" aria-hidden="true" />
          {todayShown ? (
            <span className="fc-todayline" aria-hidden="true" style={{ left: `calc(${todayDay} * var(--day) + var(--day) / 2)` }}>
              <b>{gameToday ? "Today" : "Today, no regular-season game"}</b>
            </span>
          ) : null}
          {games.map((g, i) => (i && dayOf(g.date) - dayOf(games[i - 1].date) === 1
            ? <span key={`b${g.id}`} className="fc-b2b" aria-hidden="true" style={{ left: `calc(${dayOf(games[i - 1].date)} * var(--day) + var(--day) / 2)`, width: "var(--day)" }} />
            : null))}
          {games.map((g, i) => {
            const done = isPlayed(g)
            return (
              <button
                key={g.id}
                ref={(el) => { buttons.current[i] = el }}
                type="button"
                className={`fc-gm${done ? "" : " fc-todo"}${i === next ? " fc-is-next" : ""}`}
                aria-pressed={i === sel}
                tabIndex={i === sel ? 0 : -1}
                style={at(dayOf(g.date))}
                // The name starts with what the button shows, in order (WCAG 2.5.3), so "click @CHI 22" works by voice.
                aria-label={`${i === next ? "NEXT " : ""}${g.kind === "cup" ? "CUP " : ""}${code(g)} ${Number(g.date.slice(8))}. ${i === next ? "Next game. " : ""}${words(i)}`}
                onClick={() => select(i, false)}
                {...(g.role === "rest" ? { "data-fc-mark": "called", "data-fc-venue": "home", "data-fc-gap": g.call ?? undefined } : {})}
              >
                {i === next ? <span className="fc-res fc-next" aria-hidden="true">NEXT</span> : <span className="fc-res" aria-hidden="true" />}{" "}
                <span className="fc-zone" aria-hidden="true"><Mark game={g} /><span className="fc-dot" /></span>{" "}
                <span className="fc-opp" aria-hidden="true">{code(g)}</span>{" "}
                <span className="fc-dom" aria-hidden="true">{Number(g.date.slice(8))}</span>
              </button>
            )
          })}
        </div>
      </div>
      <ol className="fc-window" aria-label="Ten days through the selected game">
        {calendarDates(addDays(games[sel].date, -9), 10).map(date => {
          const index = games.findIndex(g => g.date === date)
          const game = games[index]
          return (
            <li key={date} aria-current={date === today ? "date" : undefined}>
              {game ? (
                <button type="button" aria-pressed={index === sel}
                  onClick={() => { select(index, true); buttons.current[index]?.focus({ preventScroll: true }) }}>
                  <span>{dayLabel(date, false)}</span>
                  <TeamLogo abbreviation={game.opponent.abbreviation} season={season} />
                  <strong>{code(game)}</strong>
                  <span className="fc-vh"> {words(index)}</span>
                </button>
              ) : <span>{dayLabel(date, false)}<small aria-hidden="true">—</small><span className="fc-vh"> No regular-season game</span></span>}
            </li>
          )
        })}
      </ol>
      <p className="fc-note">— No regular-season game.{season >= "2023-24" ? " The Cup final is excluded." : null}</p>
      <div className="fc-pick">
        <p aria-live="polite">{sel === next ? <strong>Next game. </strong> : null}{words(sel)}</p>
        <Link className="fc-textlink" href={gameHref(games[sel], { team: team.abbreviation })}>Open this game</Link>
      </div>
      <div className="fc-season-tools">
        <span className="fc-key" aria-hidden="true">
          <span><i className="fc-mk fc-up" />+ more rested team at home, gap of 3+</span>
          <span><i className="fc-mk fc-down" />{"−"} its visitor</span>
          <span><i className="fc-mk fc-up fc-n" />+ <i className="fc-mk fc-down fc-n" />{"−"} any other gap, in ink</span>
          <span>= about even</span>
          <span>* neutral site</span>
          <span>striped: not played yet</span>
          <span>longer bar: bigger gap</span>
          {todayShown ? <span><i className="fc-tl" />today</span> : null}
        </span>
        <span className="fc-tools-btns">
          <button className="fc-btn" type="button" onClick={() => step(-1)}>Earlier</button>
          <button className="fc-btn" type="button" onClick={() => step(1)}>Later</button>
          {next >= 0 ? <button className="fc-btn" type="button" onClick={() => { select(next, true); buttons.current[next]?.focus({ preventScroll: true }) }}>Jump to next game</button> : null}
        </span>
      </div>
      {cup.length ? (
        <p className="fc-cupnote">
          <b>NBA Cup window.</b> {plural(cup.length, "game", "games")} from {dayLabel(games[cup[0]].date)} to {dayLabel(games[cup[cup.length - 1]].date)}{" "}
          {cup.length === 1 ? "waits" : "wait"} on the Cup schedule. {cup.length === 1 ? "It shows" : "They show"} CUP in place of a gap and {cup.length === 1 ? "fills" : "fill"} in once it is set.
        </p>
      ) : null}
      {cupLater ? (
        <p className="fc-cupnote">
          {plural(cupLater.count, "more game", "more games")} in {cupLater.window} {cupLater.count === 1 ? "is" : "are"} not on the schedule yet: the league sets {cupLater.count === 1 ? "it" : "them"} once the NBA Cup knockout round is decided.
        </p>
      ) : null}
    </div>
  )
}

// ─── Record by rest and schedule rank ────────────────────────────

function Cell({ cell }: { cell: RecordCell }) {
  if (!cell.games) return <MissingValue>No games</MissingValue>
  return <span data-fc-rate="" data-fc-n={cell.games}>{cell.wins} of {cell.games} won</span>
}

function RecordTable({ team, games, analysis }: { team: TeamName; games: readonly TeamGame[]; analysis: AnalysisResponse | undefined }) {
  const record = recordByRest(games)
  const base = venueBaselines(analysis)
  const subject = teamSubject(team)
  const played = games.filter(isPlayed).length
  const baseLine = (pct: number, n: number, who: string) => (
    <small data-fc-rate="" data-fc-n={n}>{who} wins {of100(pct)} of 100 <span className="fc-nb">({n.toLocaleString("en-US")} games)</span></small>
  )
  const left: string[] = []
  if (record.neutral) left.push(`${plural(record.neutral, "neutral-site game is", "neutral-site games are")} left out: there is no home court to read ${record.neutral === 1 ? "it" : "them"} against.`)
  if (record.unread) left.push(`${plural(record.unread, "game", "games")} without a rest reading ${record.unread === 1 ? "is" : "are"} left out.`)
  return (
    <section className="fc-panel" aria-labelledby="rec-h">
      <h2 id="rec-h">Record by rest, so far</h2>
      {!played ? <p>{subject.lead} {subject.have} not played yet. The split fills in as games are played.</p> : (
        <>
          <p>How {subject.object} {subject.have} finished in {subject.own} {played} games played, split by venue and by who had more rest. Home and road are read apart, each against what any team wins there.</p>
          <div className="fc-tbl-wrap" tabIndex={0} role="region" aria-label="Record by rest, table">
            <table className="fc-rbr">
              <caption className="fc-vh">{teamSubject(team).possessive} games played, by venue and rest</caption>
              <thead>
                <tr>
                  <th scope="col">Who had more rest</th>
                  <th scope="col">At home{base ? baseLine(base.home.pct, base.home.n, "Any home team") : null}</th>
                  <th scope="col">On the road{base ? baseLine(base.road.pct, base.road.n, "Any visitor") : null}</th>
                </tr>
              </thead>
              <tbody>
                {record.rows.map((row) => (
                  <tr key={row.key}>
                    <th scope="row"><i className={`fc-mk ${row.key === "even" ? "fc-eq" : `fc-${row.key} fc-n`}`} aria-hidden="true" />{row.label}</th>
                    <td data-l="At home"><Cell cell={row.home} /></td>
                    <td data-l="On the road"><Cell cell={row.road} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {left.length ? <p className="fc-note" style={{ marginTop: "0.5rem" }}>{left.join(" ")}</p> : null}
          <p className="fc-note" style={{ marginTop: "0.5rem" }}>
            Samples this small swing widely: a few games can move a record a lot. Wins and losses also follow who the opponent was. This shows what happened, not what caused it.
          </p>
        </>
      )}
    </section>
  )
}

function ScheduleRankSection({ team, season }: { team: TeamName; season: string }) {
  const { data, error } = useSWR<ScheduleDisparityResponse>(`/api/schedule-disparity?season=${encodeURIComponent(season)}`, apiFetcher, { revalidateOnFocus: false })
  const rank = data ? scheduleRank(data.teams, team.abbreviation) : null
  let line: ReactNode
  if (error) line = "The schedule ranking did not load."
  else if (!data) line = "Loading the ranking."
  else if (!rank) line = <MissingValue>{teamSubject(team).possessive} schedule is not measured yet.</MissingValue>
  else line = `${teamSubject(team).possessive} schedule ranks ${ordinal(rank.rank)} friendliest of ${rank.of}: ${plural(rank.favorable, "game", "games")} as the more rested team and ${rank.unfavorable} as the more tired one.${data.provisional ? " The season is still being played, so this can move." : ""}`
  return (
    <section className="fc-panel" aria-labelledby="edge-h">
      <h2 id="edge-h">Schedule rank</h2>
      <p>{line}</p>
      <p><Link className="fc-textlink" href={leagueHref(season === LATEST_SEASON ? undefined : season)}>See all 30 schedules</Link></p>
    </section>
  )
}

function ordinal(n: number): string {
  const a = n % 10, b = n % 100
  return n + (a === 1 && b !== 11 ? "st" : a === 2 && b !== 12 ? "nd" : a === 3 && b !== 13 ? "rd" : "th")
}

// ─── The screen ──────────────────────────────────────────────────

function headline(team: TeamName, next: TeamGame | null, today: string, season: string): { h1: ReactNode; called: boolean } {
  if (!next) return { h1: `${teamSubject(team).possessive} ${season} season is complete.`, called: false }
  const when = next.date === today ? "tonight" : `on ${dayLabel(next.date)}`
  const [subject, other] = teamPair(team, next.opponent)
  const where = next.neutralCity ? `${subject.verb("play")} ${other.object} in ${next.neutralCity}` : `${subject.verb(next.isHome ? "host" : "visit")} ${other.object}`
  let gap: ReactNode
  if (next.kind === "cup") gap = "Rest gap coming once the Cup schedule is set."
  else if (next.kind === "missing") gap = <MissingValue>Not measured for this game.</MissingValue>
  else if (next.sign === 0 || !next.size) gap = "It looks about even."
  else {
    const who = next.sign === 1 ? subject : other
    const words = `${SIZE_WORDS[next.size].toLowerCase()}.`
    gap = next.call ? <><span className="fc-called">{who.lead}</span> {who.be} {words}</> : `${who.lead} ${who.be} ${words}`
  }
  return { h1: <>{subject.lead} {where} {when}. {gap}</>, called: Boolean(next.call) }
}

/** Arrived from a 10-day strip's team link: the season strip grows out of it once. */
function useZoomOnArrival(team: string): boolean {
  // The strip renders only after its data loads, never on the server, so storage is readable here.
  const [zoom] = useState(() => {
    try { return sessionStorage.getItem(ZOOM_KEY) === team } catch { return false }
  })
  useEffect(() => {
    try { if (sessionStorage.getItem(ZOOM_KEY) === team) sessionStorage.removeItem(ZOOM_KEY) } catch { /* storage off */ }
  }, [team])
  return zoom
}

/**
 * Team (ADR 0017): one team's season on one strip, from that team's side. `/teams?team=<code>`,
 * with `season` for any browsable season; `/games/team` redirects here with both. Each game opens
 * on `/game`. Records are read against what any home team and any visitor win, never against 50%,
 * and no single game is marked won or lost (D-170).
 */
export function TeamScreen() {
  const { season, setSeason, fallbackNote } = useSeasonUrl(LATEST_SEASON, SEASONS)
  const { params, update } = usePageQuery()
  const requested = params.get("team")?.trim().toUpperCase() || null
  const abbr = requested && CURRENT_TEAM_ABBREVIATIONS.includes(requested) ? requested : null
  const today = formatEasternDateKey()

  const schedule = useSWR<TeamScheduleGame[]>(abbr ? `/api/games/team?season=${encodeURIComponent(season)}&team=${abbr}` : null, apiFetcher, { revalidateOnFocus: false })
  const { data: analysis } = useSWR<AnalysisResponse>(abbr ? "/api/analysis" : null, apiFetcher, { revalidateOnFocus: false })
  const games = useMemo(() => teamGames(schedule.data ?? []), [schedule.data])

  const onTeam = (value: string) => update({ team: value })
  const pickers = <Pickers team={abbr} season={season} onTeam={onTeam} onSeason={setSeason} />
  const seasonNote = fallbackNote ? <p className="fc-callout">{fallbackNote}</p> : null

  if (!abbr) {
    const unknown = requested !== null
    return (
      <div className="fc-night fc-team">
        <div className="fc-lede">
          <h1>{unknown ? "We don't know that team." : "Pick a team to see its season."}</h1>
          <p className="fc-sub">{unknown ? "Pick one of the 30 below." : "Every game on one strip, with who had more rest, read from that team's side."}</p>
        </div>
        <div className="fc-panel">
          {pickers}
          <AllTeams current={null} season={season} open />
        </div>
      </div>
    )
  }

  const team = teamName(abbr, season)
  let body: ReactNode
  if (schedule.error && !schedule.data) {
    body = (
      <>
        <div className="fc-lede"><h1>We couldn&apos;t load {teamSubject(team).possessive} season.</h1></div>
        <div style={{ marginTop: "1rem" }}>
          <MessageCard tone="error" title="The season did not load" body={errMsg(schedule.error)}
            action={<button className="fc-btn" type="button" onClick={() => void schedule.mutate()}>Try again</button>} />
        </div>
        {pickers}
      </>
    )
  } else if (!schedule.data) {
    body = (
      <>
        <div className="fc-lede" aria-busy="true"><h1>Loading {teamSubject(team).possessive} season</h1><p className="fc-sub">Every game, with who had more rest.</p></div>
        <div className="fc-skel fc-skel-strip" aria-hidden="true" />
        {pickers}
      </>
    )
  } else if (!games.length) {
    body = (
      <>
        <div className="fc-lede">
          <h1>No {season} games for {city(team)} yet.</h1>
          <p className="fc-sub">The season appears here once the league publishes its schedule. Pick another season to see an earlier one.</p>
        </div>
        {pickers}
      </>
    )
  } else {
    const ni = nextGameIndex(games, today)
    const next = ni >= 0 ? games[ni] : null
    const { h1 } = headline(team, next, today, season)
    const answer = next && next.size ? historyLine(next, next.neutralCity, analysis) : null
    body = (
      <>
        <div className="fc-lede">
          <p className="fc-kicker">Teams · {season}</p>
          <div className="fc-finding"><strong>{games.filter(isPlayed).length} / {games.length}</strong> games played</div>
          <h1>{h1}</h1>
        </div>
        <div className="fc-metarow">
          <span className="fc-club"><TeamLogo abbreviation={abbr} season={season} />{team.city} {team.name}{next ? `, ${dayLabel(next.date)}${next.tipOffEt ? `, ${next.tipOffEt.replace(/ (AM|PM) ET$/, " $1 ET")}` : ""}` : `, ${season}`}</span>
          {next?.projectedFatigue && next.sign !== null ? <span className="fc-tag">Projected from the schedule</span> : null}
          <HowThisWorks />
        </div>
        {schedule.error ? (
          <p role="status" className="fc-callout">
            Could not refresh this season. Showing the last one fetched.{" "}
            <button className="fc-btn fc-btn-quiet" type="button" onClick={() => void schedule.mutate()}>Try again</button>
          </p>
        ) : null}
        <section aria-labelledby="cal-h" className="fc-panel fc-cal">
          <h2 id="cal-h">The whole season</h2>
          <p>Marks above the line: more rest than the opponent. Below: less. Tap a game to read it.</p>
          <SeasonStrip key={`${abbr}-${season}`} team={team} season={season} games={games} next={ni} today={today} />
          {answer ? (
            answer.kind === "neutral" || !answer.rate
              ? <p className="fc-history">{answer.text}</p>
              : <Link className={`fc-history${answer.quiet ? " fc-quiet-line" : ""}`} href={tabHref("history")}><HistoryWords line={answer} /></Link>
          ) : null}
          {next ? <p><Link className="fc-textlink" href={gameHref(next, { team: abbr })}>{next.date === today ? "Tonight's game in full" : "The next game in full"}</Link></p> : null}
          {pickers}
          <AllTeams current={abbr} season={season} />
        </section>
        <RecordTable team={team} games={games} analysis={analysis} />
        <ScheduleRankSection team={team} season={season} />
      </>
    )
  }

  return (
    <div className="fc-night fc-team">
      {seasonNote}
      {body}
      <p className="fc-topic-link"><Link className="fc-textlink" href="/behind-the-data/schedule-edge">How a schedule is measured</Link></p>
    </div>
  )
}
