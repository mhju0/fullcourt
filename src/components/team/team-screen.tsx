"use client"

import { subject as teamSubject, teamPair } from "@/lib/team-prose"
import Link from "next/link"
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import useSWR from "swr"

import { gameHref, TeamLogo, HistoryWords, MissingValue } from "@/components/nights/game-parts"
import { HowThisWorks } from "@/components/nights/how-dialog"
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
  calendarByDate, dayLabel, gameWords, isPlayed, nextGameIndex, opponentParts, recordByRest, scheduleRank, tallyWords,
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

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/**
 * The whole season on one row: a mark per game, up for more rest than the opponent and down for
 * less, longer for a bigger gap, outlined until it is played. The row is one slider (a tap, a drag
 * or the arrow keys pick a game), so no game needs a target of its own; the ten days below and the
 * Earlier and Later buttons reach the same games.
 */
function SeasonStrip({ team, season, games, next, today }: {
  team: TeamName
  season: string
  games: readonly TeamGame[]
  next: number
  today: string
}) {
  const zoom = useZoomOnArrival(team.abbreviation)
  const calendar = useMemo(() => calendarByDate(games), [games])
  const words = (i: number) => gameWords(team, games[i], city, calendar.get(games[i].date))
  const initial = next >= 0 ? next : games.length - 1
  const [sel, setSel] = useState(initial)
  const row = useRef<HTMLDivElement>(null)
  const last = games.length - 1
  const select = (i: number) => setSel(Math.max(0, Math.min(last, i)))

  /** The game whose mark is nearest the pointer; the row wraps on a phone, so both axes count. */
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    let best = -1
    let distance = Infinity
    row.current?.querySelectorAll<HTMLElement>("[data-i]").forEach((cell) => {
      const r = cell.getBoundingClientRect()
      const dx = event.clientX - (r.left + r.width / 2)
      const dy = event.clientY < r.top ? r.top - event.clientY : event.clientY > r.bottom ? event.clientY - r.bottom : 0
      const d = Math.abs(dx) + dy * 1000
      if (d < distance) { distance = d; best = Number(cell.dataset.i) }
    })
    if (best >= 0) select(best)
  }
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const to = event.key === "ArrowRight" || event.key === "ArrowUp" ? sel + 1
      : event.key === "ArrowLeft" || event.key === "ArrowDown" ? sel - 1
        : event.key === "PageUp" ? sel + 10 : event.key === "PageDown" ? sel - 10
          : event.key === "Home" ? 0 : event.key === "End" ? last : null
    if (to === null) return
    event.preventDefault()
    select(to)
  }

  const played = games.filter(isPlayed).length
  const cup = games.map((g, i) => (g.kind === "cup" ? i : -1)).filter((i) => i >= 0)
  const cupLater = cupPlaceholders(season, games.map((g) => g.date))
  const neutral = games.some((g) => g.neutralCity)

  return (
    <div className="fc-season-wrap">
      <ul className="fc-key">
        <li><i className="fc-kb fc-up" aria-hidden="true" />Above the line: more rest than the opponent</li>
        <li><i className="fc-kb fc-down" aria-hidden="true" />Below: less rest</li>
        <li><i className="fc-kb fc-eq" aria-hidden="true" />About even</li>
        <li><i className="fc-kb fc-todo" aria-hidden="true" />Outlined: not played yet</li>
        <li><i className="fc-kb fc-tall" aria-hidden="true" />Taller: a bigger gap</li>
        <li><i className="fc-kb fc-called" aria-hidden="true" />Colour: a rested home team with a gap of 3+, and its visitor</li>
      </ul>
      <div className="fc-ovcap" aria-hidden="true">
        <span>Opening night</span>
        <span>{played} played · {games.length - played} to go</span>
        <span>Game {games.length}</span>
      </div>
      <div
        ref={row} className={`fc-season${zoom ? " fc-zoom-in" : ""}`} tabIndex={0} role="slider"
        aria-label={`${team.city} ${team.name} season, game by game`} aria-valuemin={1} aria-valuemax={games.length} aria-valuenow={sel + 1} aria-valuetext={words(sel)}
        onKeyDown={onKey}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); pick(event) }}
        onPointerMove={(event) => { if (event.buttons & 1) pick(event) }}
      >
        {games.map((g, i) => {
          const month = Number(g.date.slice(5, 7))
          const starts = i === 0 || Number(games[i - 1].date.slice(5, 7)) !== month
          return (
            <span
              key={g.id} className="fc-sm" data-i={i}
              data-sign={g.sign === 1 ? "up" : g.sign === -1 ? "down" : g.sign === 0 ? "even" : "none"}
              data-size={g.sign && g.size ? g.size : undefined} data-role={g.role ?? undefined}
              data-todo={isPlayed(g) ? undefined : ""} data-sel={i === sel ? "" : undefined} data-next={i === next ? "" : undefined}
              {...(g.role === "rest" ? { "data-fc-mark": "called", "data-fc-venue": "home", "data-fc-gap": g.call ?? undefined } : {})}
            >
              {starts ? <b>{MONTHS[month - 1]}</b> : null}
              <i />
            </span>
          )
        })}
      </div>
      <ol className="fc-window" aria-label="Ten days through the selected game">
        {calendarDates(addDays(games[sel].date, -9), 10).map(date => {
          const index = games.findIndex(g => g.date === date)
          const game = games[index]
          const opponent = game ? opponentParts(game, season) : null
          return (
            <li key={date} aria-current={date === today ? "date" : undefined}>
              {game && opponent ? (
                <button type="button" aria-pressed={index === sel} onClick={() => select(index)}>
                  <span>{dayLabel(date, false)}</span>
                  <TeamLogo abbreviation={game.opponent.abbreviation} season={season} />
                  <span className="fc-wopp">{opponent.where} <strong>{opponent.code}</strong></span>
                  <span className="fc-vh"> {words(index)}</span>
                </button>
              ) : <span>{dayLabel(date, false)}<small aria-hidden="true">—</small><span className="fc-vh"> No regular-season game</span></span>}
            </li>
          )
        })}
      </ol>
      <p className="fc-note">— No regular-season game.{neutral ? " * Neutral site." : null}{season >= "2023-24" ? " The Cup final is excluded." : null}</p>
      <div className="fc-pick">
        <p aria-live="polite">{sel === next ? <strong>Next game. </strong> : null}{words(sel)}</p>
        <Link className="fc-textlink" href={gameHref(games[sel], { team: team.abbreviation })}>Open this game</Link>
      </div>
      <div className="fc-tools-btns">
        <button className="fc-btn" type="button" aria-disabled={sel === 0} onClick={() => select(sel - 1)}>Earlier game</button>
        <button className="fc-btn" type="button" aria-disabled={sel === last} onClick={() => select(sel + 1)}>Later game</button>
        {next >= 0 ? <button className="fc-btn" type="button" onClick={() => select(next)}>Jump to next game</button> : null}
      </div>
      {cup.length ? (
        <p className="fc-cupnote">
          <b>NBA Cup window.</b> {plural(cup.length, "game", "games")} from {dayLabel(games[cup[0]].date)} to {dayLabel(games[cup[cup.length - 1]].date)}{" "}
          {cup.length === 1 ? "waits" : "wait"} on the Cup schedule. {cup.length === 1 ? "It shows" : "They show"} no gap yet and {cup.length === 1 ? "fills" : "fill"} in once it is set.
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

/** Arrived from a week strip's team link: the season strip grows out of it once. */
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
  const { season: askedSeason, setSeason, fallbackNote } = useSeasonUrl(LATEST_SEASON, SEASONS)
  const { params, update } = usePageQuery()
  const requested = params.get("team")?.trim().toUpperCase() || null
  const askedAbbr = requested && CURRENT_TEAM_ABBREVIATIONS.includes(requested) ? requested : null
  const today = formatEasternDateKey()

  const schedule = useSWR<TeamScheduleGame[]>(askedAbbr ? `/api/games/team?season=${encodeURIComponent(askedSeason)}&team=${askedAbbr}` : null, apiFetcher, { revalidateOnFocus: false, keepPreviousData: true })
  const { data: analysis } = useSWR<AnalysisResponse>(askedAbbr ? "/api/analysis" : null, apiFetcher, { revalidateOnFocus: false })
  const games = useMemo(() => teamGames(schedule.data ?? []), [schedule.data])

  // A newly picked team or season keeps the one already on screen, under its own name and marked
  // busy, until its games arrive. Swapping to a placeholder first moved the page twice.
  const [shown, setShown] = useState<{ abbr: string; season: string } | null>(null)
  const own = shown !== null && shown.abbr === askedAbbr && shown.season === askedSeason
  if (askedAbbr && schedule.data && !schedule.isLoading && !schedule.error && !own) setShown({ abbr: askedAbbr, season: askedSeason })
  const holding = Boolean(askedAbbr && shown && !own && schedule.data && schedule.isLoading && !schedule.error)
  const abbr = holding && shown ? shown.abbr : askedAbbr
  const season = holding && shown ? shown.season : askedSeason
  // Games kept from another team or season are not this one's: a failed first load is an error.
  const ownGames = holding || own ? schedule.data : undefined

  const onTeam = (value: string) => update({ team: value })
  const pickers = <Pickers team={askedAbbr} season={askedSeason} onTeam={onTeam} onSeason={setSeason} />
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
  if (schedule.error && !ownGames) {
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
  } else if (!ownGames) {
    body = (
      <>
        <div className="fc-lede" aria-busy="true">
          <p className="fc-kicker">Teams · {season}</p>
          <div className="fc-finding fc-wait" aria-hidden="true"><strong>&nbsp;</strong>&nbsp;</div>
          <h1>Loading {teamSubject(team).possessive} season</h1>
        </div>
        <div className="fc-metarow" aria-hidden="true">&nbsp;</div>
        <div className="fc-skel fc-skel-strip fc-skel-tall" aria-hidden="true" />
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
    const tally = tallyWords(games)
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
          <p className="fc-tally"><strong>{tally.head}</strong> {tally.detail}</p>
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
    <div className="fc-night fc-team" aria-busy={holding || undefined}>
      <p role="status" className="fc-vh">{holding && askedAbbr ? `Loading ${teamSubject(teamName(askedAbbr, askedSeason)).possessive} ${askedSeason} season` : ""}</p>
      {seasonNote}
      {body}
      <p className="fc-topic-link"><Link className="fc-textlink" href="/behind-the-data/schedule-edge">How a schedule is measured</Link></p>
    </div>
  )
}
