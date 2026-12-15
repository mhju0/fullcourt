"use client"

import { subject } from "@/lib/team-prose"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import useSWR from "swr"

import { MessageCard } from "@/components/ui/message-card"
import { useNow } from "@/hooks/useNow"
import { apiFetcher, errMsg } from "@/lib/fetcher"
import { gamePhase } from "@/lib/game-phase"
import { seasonLabelForDateKey, slateDateKey } from "@/lib/nba-season"
import {
  answerWords, gameAnswer, historyLine, matchupWords, miles, rankGames, SIZE_WORDS, teamCity,
} from "@/lib/night-answer"
import { tabHref, teamHref } from "@/lib/shell-nav"
import type { AnalysisResponse, FatigueInfo, GameDateCount, GameDetailResponse, GameResponse, TeamInfo, TeamRecentResultGame } from "@/types"

import { Headline, HistoryWords, MissingValue, nightHref, OfBars, shortDate, WhenText } from "./game-parts"
import { HowThisWorks } from "./how-dialog"
import { Strips } from "./strip"

const validDate = (d: string | null): d is string =>
  !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d

/** No id: the first game in Tonight's order for the night, or the latest night before it with games. */
function useDefaultGameId(date: string, enabled: boolean): { id: number | null; error: unknown; loading: boolean } {
  const night = useSWR<GameResponse[]>(enabled ? `/api/games/${date}` : null, apiFetcher)
  const empty = night.data?.length === 0
  const dates = useSWR<GameDateCount[]>(enabled && empty ? `/api/games/dates?season=${seasonLabelForDateKey(date)}` : null, apiFetcher)
  const prev = dates.data?.findLast((d) => d.date < date && d.gameCount > 0)?.date ?? null
  const earlier = useSWR<GameResponse[]>(prev ? `/api/games/${prev}` : null, apiFetcher)
  const games = night.data?.length ? night.data : earlier.data
  const first = games?.length ? rankGames(games)[0].id : null
  const loading = enabled && first === null && !night.error && !dates.error && !earlier.error
    && (!night.data || (empty && (!dates.data || (prev !== null && !earlier.data))))
  return { id: first, error: night.error ?? dates.error ?? earlier.error, loading }
}

function factorRows(f: FatigueInfo): string[] {
  const yes = (b: boolean) => (b ? "Yes" : "No")
  return [
    f.daysRest === null ? "First game of the season" : f.daysRest === 0 ? "None, played the night before" : String(f.daysRest),
    String(f.gamesInLast7Days), String(f.gamesInLast30Days), miles(f.travelDistanceMiles), yes(f.isBackToBack),
    f.is4In6 ? "4th game in 6 nights" : f.is3In4 ? "3rd game in 4 nights" : "No",
    f.altitudePenalty ? f.altitudeArenaLabel || "Yes" : "No", yes(f.hasTimeZoneDisplacement), yes(f.isOvertimePenalty), String(f.roadTripConsecutiveAway),
  ]
}
const FACTOR_NAMES = [
  "Days off before this game", "Games in the last 7 days", "Games in the last 30 days", "Estimated travel (miles), last 7 days", "Back-to-back",
  "Crowded stretch", "Altitude", "Crossed 2 or more time zones", "Last game went to overtime", "Road games in a row",
]

function LastFive({ team, games }: { team: TeamInfo; games: readonly TeamRecentResultGame[] }) {
  if (!games.length) return <div><h3>{teamCity(team)}: no games played yet</h3></div>
  const wins = games.filter((g) => g.won).length
  return (
    <div>
      <h3>{teamCity(team)}: {wins} {wins === 1 ? "win" : "wins"} in the last {games.length}</h3>
      <p className="fc-last5">
        {games.map((g) => (
          <span key={g.gameId}><b>{g.won ? "W" : "L"}</b> {g.teamScore}-{g.opponentScore} {g.isHome ? "vs" : "at"} {g.opponentAbbreviation}</span>
        ))}
      </p>
    </div>
  )
}

function GameView({ detail, analysis, backDate, team }: { detail: GameDetailResponse; analysis: AnalysisResponse | undefined; backDate: string; team: string | null }) {
  const now = useNow()
  const game = detail.game
  const answer = gameAnswer(game)
  const past = game.status === "final"
  const words = answerWords(game, answer, { past })
  const line = answer.size ? historyLine(answer, game.neutralCity, analysis) : null
  const phase = gamePhase(game.status, game.tipOffUtc, now)
  const projected = game.projectedFatigue && answer.size !== null
  const today = slateDateKey()
  const backTeam = team ? [game.homeTeam, game.awayTeam].find((t) => t.abbreviation === team.toUpperCase()) : undefined
  const seasonsRun = analysis?.seasonWinRates
  const historyLink = <p><Link className="fc-textlink" href={tabHref("history")}>Does rest matter? See the full record</Link></p>

  let history
  if (line?.rate && line.base) {
    history = (
      <>
        <p><HistoryWords line={line} /></p>
        <OfBars rows={[{ rate: line.rate, tone: line.quiet ? "ink" : "rest" }, { rate: line.base, tone: "base" }]} />
        <p className="fc-note" style={{ marginTop: "0.5rem" }}>
          {seasonsRun?.length ? `Every scored game since ${seasonsRun[0].season}. ` : ""}This shows what happened, not what caused it.
        </p>
        {historyLink}
      </>
    )
  } else if (line) {
    history = <><p>{line.text}</p>{historyLink}</>
  } else {
    const why = answer.kind === "even" ? "With no real rest gap, there is nothing for history to compare."
      : answer.kind === "cup" ? "History comes with the rest gap, once the Cup schedule is set."
        : answer.size ? "The historical record is loading." : "With no rest reading for this game, there is no history line."
    history = <><p>{why}</p>{historyLink}</>
  }

  return (
    <>
      <p className="fc-backrow">
        {backTeam ? <Link className="fc-btn" href={teamHref(backTeam.abbreviation)}>Back to {subject(backTeam).possessive} season</Link> : null}
        <Link className="fc-btn" href={nightHref(backDate === today ? null : backDate)}>Back to {backDate === today ? "tonight" : shortDate(backDate)}</Link>
      </p>
      <div className="fc-lede">
        <p className="fc-kicker">Game · Schedule comparison</p>
        <h1>
          {answer.kind === "missing" ? <><span className="fc-dash" aria-hidden="true">—</span> </> : null}
          <Headline game={game} answer={answer} past={past} />
        </h1>
      </div>
      <div className="fc-metarow">
        <span>{matchupWords(game)}{game.neutralCity ? `, in ${game.neutralCity}` : ""}</span>
        <span>{shortDate(game.date)}{!past && phase === "upcoming" && game.tipOffEt ? `, ${game.tipOffEt}` : ""}</span>
        {projected ? <span className="fc-tag">Projected from the schedule</span> : null}
        {phase !== "upcoming" ? <span><WhenText game={game} now={now} /></span> : null}
        <HowThisWorks />
      </div>
      <div className="fc-two">
        <div>
          <div className="fc-panel">
            <p className="fc-answer">{words.body}</p>
            <Strips game={game} answer={answer} full dayName={game.date === today ? "Tonight" : shortDate(game.date)} />
            <p className="fc-note">{projected ? "Updates after each game. " : ""}Tap a team code to see that team&apos;s whole season.</p>
          </div>
        </div>
        <div>
          <section className="fc-panel" id="history" aria-labelledby="hist-h">
            <h2 id="hist-h">What history says</h2>
            {history}
          </section>
        </div>
      </div>
      {game.homeFatigue && game.awayFatigue && answer.kind !== "cup" ? (
        <section className="fc-panel" aria-labelledby="wk-h">
          <h2 id="wk-h">Each team&apos;s week, in full</h2>
          <p>These are the schedule facts behind the answer.</p>
          <div className="fc-tbl-wrap" tabIndex={0} role="region" aria-label="Each team's week, table">
            <table className="fc-cmp">
              <caption className="fc-vh">Each team&apos;s week before this game</caption>
              <thead>
                <tr>
                  <td />
                  <th scope="col"><Link className="fc-textlink" href={teamHref(game.awayTeam.abbreviation)}>{game.awayTeam.city} {game.awayTeam.name}</Link></th>
                  <th scope="col"><Link className="fc-textlink" href={teamHref(game.homeTeam.abbreviation)}>{game.homeTeam.city} {game.homeTeam.name}</Link></th>
                </tr>
              </thead>
              <tbody>
                {FACTOR_NAMES.map((name, i) => (
                  <tr key={name}><th scope="row">{name}</th><td>{factorRows(game.awayFatigue!)[i]}</td><td>{factorRows(game.homeFatigue!)[i]}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {game.restAdvantage ? (
            <details className="fc-more">
              <summary>The numbers behind it</summary>
              <div>
                <p>We turn each team&apos;s recent schedule into one load score. Zero means fully rested, and about 15 means a very heavy stretch. The rest gap is the difference between the two scores.</p>
                <p style={{ color: "var(--ink)" }}>
                  {teamCity(game.awayTeam)} {game.awayFatigue.score.toFixed(2)}, {teamCity(game.homeTeam)} {game.homeFatigue.score.toFixed(2)}. Gap: {Math.abs(game.restAdvantage.differential).toFixed(2)}{answer.size ? ` (${SIZE_WORDS[answer.size].toLowerCase()})` : ""}.
                </p>
                <p>Under 0.5 is about even, 0.5 to 3 is a bit, 3 to 5 is clear, and 5 or more is a big gap. The gap is a difference in schedule load, not a forecast of the result.</p>
              </div>
            </details>
          ) : null}
        </section>
      ) : (
        <section className="fc-panel" aria-labelledby="wk-h">
          <h2 id="wk-h">Each team&apos;s week</h2>
          <p>{answer.kind === "cup" ? "Rest gap coming once the Cup schedule is set. The team pages still show each season so far." : <MissingValue>Not measured for this game.</MissingValue>}</p>
          <p>
            <Link className="fc-textlink" href={teamHref(game.awayTeam.abbreviation)}>{subject(game.awayTeam).possessive} season</Link>{" "}
            <Link className="fc-textlink" href={teamHref(game.homeTeam.abbreviation)} style={{ marginLeft: "1rem" }}>{subject(game.homeTeam).possessive} season</Link>
          </p>
        </section>
      )}
      {detail.awayRecentWeek.length || detail.homeRecentWeek.length ? (
        <section className="fc-panel" aria-labelledby="l5-h">
          <h2 id="l5-h">Last 5 results</h2>
          <p>Recent form, for context. It plays no part in the rest answer.</p>
          <div className="fc-factors">
            <LastFive team={game.awayTeam} games={detail.awayRecentWeek} />
            <LastFive team={game.homeTeam} games={detail.homeRecentWeek} />
          </div>
        </section>
      ) : null}
    </>
  )
}

/**
 * Game (ADR 0017): who is more rested and why, then what history says, read against home court.
 * `/game?id=<id>` opens one game; with no id it opens the first game in Tonight's order for the
 * night (`date`, or tonight), so the page always has an answer to show.
 */
export function GameScreen() {
  const params = useSearchParams()
  const idParam = params.get("id")
  const id = idParam && /^\d+$/.test(idParam) ? Number(idParam) : null
  const dateParam = params.get("date")
  const date = validDate(dateParam) ? dateParam : slateDateKey()
  const fallback = useDefaultGameId(date, id === null && !idParam)
  const gameId = id ?? fallback.id
  const detail = useSWR<GameDetailResponse>(gameId !== null ? `/api/game/${gameId}` : null, apiFetcher, { revalidateOnFocus: false })
  const { data: analysis } = useSWR<AnalysisResponse>("/api/analysis", apiFetcher, { revalidateOnFocus: false })

  let body
  const notFound = (idParam && id === null) || (detail.error instanceof Error && /not found/i.test(detail.error.message))
    || (id === null && !fallback.loading && fallback.id === null && !fallback.error)
  if (notFound) {
    body = (
      <>
        <div className="fc-lede">
        <p className="fc-kicker">Game · Schedule comparison</p>
          <h1>We can&apos;t find that game.</h1>
          <p className="fc-sub">It may be from another night. Tonight&apos;s games are one tap away.</p>
        </div>
        <p className="fc-backrow" style={{ marginTop: "1rem" }}><Link className="fc-btn" href="/">See tonight&apos;s games</Link></p>
      </>
    )
  } else if (detail.error || fallback.error) {
    body = (
      <>
        <div className="fc-lede">
        <p className="fc-kicker">Game · Schedule comparison</p><h1>We couldn&apos;t load this game.</h1></div>
        <div style={{ marginTop: "1rem" }}>
          <MessageCard tone="error" title="The game did not load" body={errMsg(detail.error ?? fallback.error)}
            action={<button className="fc-btn" type="button" onClick={() => void detail.mutate()}>Try again</button>} />
        </div>
      </>
    )
  } else if (!detail.data) {
    body = (
      <>
        <p className="fc-backrow fc-wait" aria-hidden="true"><span className="fc-btn">Back</span></p>
        <div className="fc-lede" aria-busy="true"><p className="fc-kicker">Game · Schedule comparison</p><h1>Loading the game</h1></div>
        <div className="fc-metarow" aria-hidden="true">&nbsp;</div>
        <div className="fc-two" aria-hidden="true"><div className="fc-skel fc-skel-card fc-skel-tall" /><div className="fc-skel fc-skel-card fc-skel-tall" /></div>
      </>
    )
  } else {
    body = <GameView detail={detail.data} analysis={analysis} backDate={validDate(dateParam) ? dateParam : detail.data.game.date} team={params.get("team")} />
  }

  return (
    <div className="fc-night">
      {body}
      <p className="fc-topic-link"><Link className="fc-textlink" href="/behind-the-data/rest-advantage">How the rest reading is made</Link></p>
    </div>
  )
}
