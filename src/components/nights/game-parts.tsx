import { restComparison, teamPair } from "@/lib/team-prose"
import Link from "next/link"
import type { ReactNode } from "react"

import { gamePhase } from "@/lib/game-phase"
import {
  answerWords, gameAnswer, historyLine, matchupWords, of100, SIZE_WORDS, teamCity,
  type GameAnswer, type HistoryLine, type HistoryRate,
} from "@/lib/night-answer"
import { tabHref } from "@/lib/shell-nav"
import { currentDisplaySeason } from "@/lib/nba-season"
import { getTeamBranding, teamLogoUrl } from "@/lib/team-history"
import type { AnalysisResponse, GameResponse, TeamInfo } from "@/types"

import { calledMark, Strips, Tri } from "./strip"

/** A game's own page, kept on the night it came from. */
export function gameHref(game: Pick<GameResponse, "id" | "date">, extra?: Record<string, string>): string {
  return `/game?${new URLSearchParams({ id: String(game.id), date: game.date, ...extra })}`
}

export function nightHref(date: string | null): string {
  return date ? `/?date=${date}` : "/"
}

/** "Thu, Dec 25" */
export function shortDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" })
}

/** "Thursday, December 25" */
export function longDate(date: string, year = false): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC", weekday: "long", month: "long", day: "numeric", ...(year ? { year: "numeric" } : {}),
  })
}

function overtimeWords(periods?: number): string {
  if (!periods || periods < 1) return ""
  return periods === 1 ? " (OT)" : ` (${periods}OT)`
}

/** Where the game is in its night: tip time, live, waiting for the final, the final score, or held. */
export function WhenText({ game, now }: { game: GameResponse; now: number }) {
  const phase = gamePhase(game.status, game.tipOffUtc, now)
  switch (phase) {
    case "final":
      return game.awayScore !== null && game.homeScore !== null
        ? <>Final: {teamCity(game.awayTeam)} {game.awayScore}, {teamCity(game.homeTeam)} {game.homeScore}{overtimeWords(game.overtimePeriods)}</>
        : <>Final{overtimeWords(game.overtimePeriods)}</>
    // D-81: no in-game score is stored. Live is read off the tip time, and three hours after
    // the tip the game waits for its final score.
    case "live":
      return <><span className="fc-live">Live</span>{game.tipOffEt ? `, tipped ${game.tipOffEt}` : ""}</>
    case "awaitingFinal":
      return <>Result pending{game.tipOffEt ? `, tipped ${game.tipOffEt}` : ""}</>
    case "postponed":
      return <>Postponed</>
    case "cancelled":
      return <>Cancelled</>
    case "upcoming":
      return <>{game.tipOffEt ? game.tipOffEt.replace(/ (AM|PM) ET$/, " $1 ET") : "Tip time not set"}</>
  }
}

/** The answer's sentence, with the called team in the accent. */
export function Headline({ game, answer, past }: { game: GameResponse; answer: GameAnswer; past: boolean }) {
  const { head } = answerWords(game, answer, { past })
  if (!answer.call || !answer.rested) return <>{head}</>
  const city = answer.tired ? teamPair(answer.rested, answer.tired)[0].lead : teamCity(answer.rested)
  return <><span className="fc-called">{city}</span>{head.slice(city.length)}</>
}

function Rate({ rate, unit }: { rate: HistoryRate; unit?: string }) {
  return (
    <span data-fc-rate="" data-fc-n={rate.n}>
      {of100(rate.pct)}{unit ?? ""} <span className="fc-nb">({rate.n.toLocaleString("en-US")} games)</span>
    </span>
  )
}

/** The history line in words, every rate with its count. */
export function HistoryWords({ line }: { line: HistoryLine }) {
  if (!line.rate || !line.base) return <>{line.text}</>
  switch (line.kind) {
    case "visitor":
      return <>Rested visitors won <Rate rate={line.rate} unit=" of 100" />. Visitors overall win <Rate rate={line.base} />.</>
    case "small":
      return <>Home teams a bit more rested won <Rate rate={line.rate} unit=" of 100" />. Any home team wins <Rate rate={line.base} />. About the same as home court.</>
    default:
      return <>Home teams this rested won <Rate rate={line.rate} unit=" of 100" />. Any home team wins <Rate rate={line.base} />.</>
  }
}

export function MissingValue({ children }: { children?: ReactNode }) {
  return (
    <span data-fc-missing="">
      <span className="fc-dash" aria-hidden="true">—</span> {children ?? "Not measured"}
    </span>
  )
}

export function GameCard({ game, now, analysis, dayName, target }: {
  game: GameResponse
  now: number
  analysis: AnalysisResponse | undefined
  dayName: string
  target?: boolean
}) {
  const answer = gameAnswer(game)
  const past = game.status === "final"
  const words = answerWords(game, answer, { past, short: true })
  const line = answer.size ? historyLine(answer, game.neutralCity, analysis) : null
  return (
    <article className="fc-card" id={`preview-${game.id}`} data-target={target ? "" : undefined}>
      <div className="fc-card-head">
        <h2>
          <Link href={gameHref(game)}>
            <span className="fc-card-logos"><TeamLogo abbreviation={game.awayTeam.abbreviation} season={game.season} /><TeamLogo abbreviation={game.homeTeam.abbreviation} season={game.season} /></span>
            {matchupWords(game)}
          </Link>
        </h2>
        <span className="fc-when"><WhenText game={game} now={now} />{game.neutralCity ? ` · ${game.neutralCity}` : ""}</span>
      </div>
      <p className="fc-answer">
        <strong>{answer.rested && answer.tired && answer.size
          ? restComparison(answer.rested, answer.tired, past ? "past" : "present", SIZE_WORDS[answer.size].toLowerCase())
          : words.head}</strong> {words.body}
      </p>
      <Strips game={game} answer={answer} dayName={dayName} />
      {line ? (
        line.kind === "neutral"
          ? <p className="fc-history">{line.text}</p>
          : <Link className={`fc-history${line.quiet ? " fc-quiet-line" : ""}`} href={tabHref("history")}><HistoryWords line={line} /></Link>
      ) : null}
      {game.projectedFatigue && answer.size ? <p className="fc-tagq">Projected from the schedule</p> : null}
    </article>
  )
}

/**
 * A team's mark and name. The logo is decorative (the name says who it is); ESPN draws one set for
 * a light ground and one for a dark ground, and the theme shows the one that reads. A logo that
 * fails to load hides itself and leaves the name.
 */
export function TeamLogo({ abbreviation, season }: { abbreviation: string; season: string }) {
  const hide = (event: { currentTarget: HTMLImageElement }) => { event.currentTarget.hidden = true }
  // ESPN serves undated marks. Keep the season code visible until that season has verified artwork.
  const mark = getTeamBranding(abbreviation, season).abbreviation
  if (season !== "2026-27" || season !== currentDisplaySeason()) return <span className="fc-logo fc-initials" aria-hidden="true" data-code={mark} />
  return (
    <span key={mark} className="fc-logo" aria-hidden="true">
      <span className="fc-initials" data-code={mark} />
      {/* Hotlinked from ESPN as D-74 and the privacy page say; next/image would proxy them instead. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="fc-logo-l" src={teamLogoUrl(mark)} alt="" width={28} height={28} loading="lazy" decoding="async" onError={hide} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="fc-logo-d" src={teamLogoUrl(mark, "dark")} alt="" width={28} height={28} loading="lazy" decoding="async" onError={hide} />
    </span>
  )
}

export function TeamMark({ team, season, score, className }: { team: Pick<TeamInfo, "abbreviation" | "city" | "name">; season: string; score?: number | null; className?: string }) {
  return (
    <span className={`fc-tmark${className ? ` ${className}` : ""}`}>
      <TeamLogo abbreviation={team.abbreviation} season={season} />
      <span className="fc-tname">{team.city} {team.name}</span>
      {score !== undefined && score !== null ? <>{" "}<span className="fc-tscore">{score}</span></> : null}
    </span>
  )
}

/**
 * One matchup on a line, in shared columns so every row lines up: when, the visitor, "at", the
 * home team, then the answer at the right edge. Tonight's other games and Big gaps coming up both
 * draw their rows with it.
 */
export function MatchupLine({ select, selected, id, href, target, when, season, away, home, neutral, awayScore, homeScore, side, sideClass, sideProps }: {
  select?: () => void
  selected?: boolean
  id?: string
  href: string
  target?: boolean
  when: ReactNode
  /** The game's season, for the era's logo. */
  season: string
  away: Pick<TeamInfo, "abbreviation" | "city" | "name">
  home: Pick<TeamInfo, "abbreviation" | "city" | "name">
  neutral?: boolean
  awayScore?: number | null
  homeScore?: number | null
  side: ReactNode
  sideClass?: string
  sideProps?: Record<string, string | undefined>
}) {
  const content = (
    <>
      {/* The spaces keep the link's name readable ("Tue, Jan 12 Denver Nuggets at ..."); the grid ignores them. */}
      <span className="fc-rwhen">{when}</span>{" "}
      <TeamMark className="fc-away" team={away} season={season} score={awayScore} />{" "}
      <span className="fc-rat">{neutral ? "vs" : "at"}</span>{" "}
      <TeamMark className="fc-home" team={home} season={season} score={homeScore} />{" "}
      <span className={`fc-side${sideClass ? ` ${sideClass}` : ""}`} {...sideProps}>{side}</span>
    </>
  )
  const row = { className: "fc-row fc-mrow", id, "data-target": target ? "" : undefined }
  return select
    ? <button {...row} type="button" aria-pressed={selected} aria-controls="selected-matchup" onClick={select}>{content}</button>
    : <Link {...row} href={href}>{content}</Link>
}

/** The row's time column: the tip, or "Final" with the scores beside the names. */
function RowWhen({ game, now }: { game: GameResponse; now: number }) {
  if (gamePhase(game.status, game.tipOffUtc, now) === "final") return <>Final{overtimeWords(game.overtimePeriods)}</>
  return <WhenText game={game} now={now} />
}

export function GameRow({ game, now, target, select, selected }: { game: GameResponse; now: number; target?: boolean; select?: () => void; selected?: boolean }) {
  const answer = gameAnswer(game)
  let side: ReactNode
  if (answer.rested && answer.size) {
    const where = answer.kind === "away" ? ", visiting" : game.neutralCity ? `, in ${game.neutralCity}` : ""
    side = <><Tri dir="up" hollow={!answer.call} />{teamCity(answer.rested)} {SIZE_WORDS[answer.size].toLowerCase()}{where}</>
  } else if (answer.kind === "even") side = "About even"
  else if (answer.kind === "missing") side = <MissingValue />
  else side = "Rest gap coming once the Cup schedule is set"
  const final = gamePhase(game.status, game.tipOffUtc, now) === "final"
  return (
    <li>
      <MatchupLine
        select={select} selected={selected}
        id={`game-${game.id}`}
        href={gameHref(game)}
        target={target}
        when={<RowWhen game={game} now={now} />}
        season={game.season}
        away={game.awayTeam}
        home={game.homeTeam}
        neutral={game.neutralCity !== null}
        awayScore={final ? game.awayScore : undefined}
        homeScore={final ? game.homeScore : undefined}
        side={side}
        sideClass={answer.call ? "fc-called" : undefined}
        sideProps={selected && select ? undefined : calledMark(answer)}
      />
    </li>
  )
}

/** The bars that read a rate against its baseline: zero-based, every bar with its count. */
export function OfBars({ rows, unit = "games", reference }: {
  rows: { rate: HistoryRate; tone: "rest" | "ink" | "base" }[]
  /** What the counts count. */
  unit?: string
  /** A baseline that is not one of the bars; without it, the "base" row is the dashed line. */
  reference?: { pct: number; legend: string }
}) {
  const baseRow = rows.find((r) => r.tone === "base")
  const refPct = reference ? reference.pct : baseRow?.rate.pct
  const legend = reference ? reference.legend : baseRow ? `${baseRow.rate.label.toLowerCase()} wins ${of100(baseRow.rate.pct)} of 100` : null
  return (
    <>
      <div className="fc-bars" role="img" aria-label={rows.map((r) => `${r.rate.label}: ${of100(r.rate.pct)} of 100, ${r.rate.n.toLocaleString("en-US")} ${unit}`).join(". ")}>
        {rows.map((r) => (
          <div className="fc-bar-row" key={r.rate.label}>
            <span className="fc-lab">{r.rate.label}</span>
            <span className="fc-val" data-fc-rate="" data-fc-n={r.rate.n}>
              {of100(r.rate.pct)} of 100 <span className="fc-n">{r.rate.n.toLocaleString("en-US")} {unit}</span>
            </span>
            <div className="fc-track">
              <div className={`fc-fill${r.tone === "rest" ? "" : ` fc-${r.tone}`}`} style={{ width: `${r.rate.pct}%` }} />
              {refPct !== undefined ? <div className="fc-ref" style={{ left: `${refPct}%` }} /> : null}
            </div>
          </div>
        ))}
      </div>
      {legend ? <p className="fc-reflegend"><i aria-hidden="true" />Dashed line: {legend}. Bars start at 0.</p> : null}
    </>
  )
}
