"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import useSWR from "swr"

import { MessageCard } from "@/components/ui/message-card"
import { useGameSlate } from "@/hooks/useGameSlate"
import { useNow } from "@/hooks/useNow"
import { apiFetcher } from "@/lib/fetcher"
import { gameDayContext } from "@/lib/game-day-context"
import { readSlateUrl } from "@/lib/game-slate-url"
import { gameAnswer, nightCounts, plural, rankGames } from "@/lib/night-answer"
import { isCalledSide } from "@/lib/rest-advantage-evidence"
import type { AnalysisResponse, GameResponse } from "@/types"

import { GameCard, GameRow, longDate, nightHref, shortDate } from "./game-parts"
import { Explainer, SlateChecked } from "./how-dialog"
import { NightsNav } from "./nights-nav"
import { LegendInline } from "./strip"
import { UpcomingGaps } from "./upcoming-gaps"

/** Same-page navigation (a night's link, Back, a shared URL) reaches the slate through here. */
function RouteObserver({ onSearch }: { onSearch: (search: string) => void }) {
  const search = useSearchParams().toString()
  useEffect(() => { onSearch(search) }, [search, onSearch])
  return null
}

type NightKind = "today" | "past" | "future"

function Lede({ h1, sub, extra, busy }: { h1: ReactNode; sub?: ReactNode; extra?: ReactNode; busy?: boolean }) {
  return (
    <div className="fc-lede" aria-busy={busy || undefined}>
      <h1>{h1}</h1>
      {sub ? <p className="fc-sub">{sub}</p> : null}
      {extra}
    </div>
  )
}

function headline(kind: NightKind, date: string, clear: number, projected: boolean): string {
  const gaps = plural(clear, "clear rest gap", "clear rest gaps")
  if (kind === "past") {
    return clear
      ? `There ${clear === 1 ? "was" : "were"} ${gaps} that night with the rested team at home.`
      : "There was no clear rest gap that night with the rested team at home."
  }
  if (projected) {
    return clear ? `${gaps} projected for ${shortDate(date)} with the rested team at home.` : `No clear rest gap projected for ${shortDate(date)} with the rested team at home.`
  }
  const when = kind === "today" ? "tonight" : `on ${shortDate(date)}`
  return clear ? `${gaps} ${when} with the rested team at home.` : `No clear rest gap ${when} with the rested team at home.`
}

/** How the called home teams did on a past night: a total, never a mark on one game. */
function PastTotals({ games }: { games: readonly GameResponse[] }) {
  const called = games.filter((g) => g.status === "final" && g.homeScore !== null && g.awayScore !== null
    && g.restAdvantage !== null && isCalledSide(g.restAdvantage.advantageTeam, g.neutralCity !== null))
  const won = called.filter((g) => g.homeScore! > g.awayScore!).length
  return (
    <section className="fc-panel fc-agg" aria-labelledby="agg-h">
      <h2 id="agg-h">How the rested home teams did</h2>
      <p>{called.length ? `More-rested home teams won ${won} of ${called.length}.` : "No home team was the more rested side that night."} One night proves nothing.</p>
    </section>
  )
}

/**
 * Tonight (ADR 0017): the night in one line, then each game's answer, then any other night.
 * `/` is Tonight; `/games` redirects here with its `date` and `game`. The slate machine
 * (`useGameSlate`) keeps the URL, the season and the background refresh exactly as the games
 * board did; this screen only draws what it holds.
 */
export function TonightScreen() {
  const slate = useGameSlate()
  const now = useNow()
  const [search, setSearch] = useState<string | null>(null)
  const [firstSearch, setFirstSearch] = useState<string | null>(null)
  const { syncRouteSearch } = slate
  const onSearch = useCallback((s: string) => {
    setSearch(s)
    setFirstSearch((first) => first ?? s)
    syncRouteSearch(s)
  }, [syncRouteSearch])

  const { data: analysis } = useSWR<AnalysisResponse>("/api/analysis", apiFetcher, { revalidateOnFocus: false })

  const selected = slate.selectedDate
  const todayKey = slate.todayKey
  const games = slate.games
  const kind: NightKind = !selected || selected === todayKey ? "today" : selected < todayKey ? "past" : "future"

  // A date in the address that cannot be read falls back to the default night, and says so.
  const rawDate = firstSearch === null ? null : new URLSearchParams(firstSearch).get("date")
  const badDate = rawDate !== null && rawDate !== "" && readSlateUrl(`?date=${encodeURIComponent(rawDate)}`, slate.season, todayKey).date === null

  // `?game=<id>` (an old /games link, or a Team row) brings that game into view once.
  const targetId = search ? Number(new URLSearchParams(search).get("game")) || null : null
  const scrolled = useRef<number | null>(null)
  useEffect(() => {
    if (!targetId || scrolled.current === targetId || slate.status !== "slateReady") return
    const el = document.getElementById(`game-${targetId}`)
    if (!el) return
    scrolled.current = targetId
    el.scrollIntoView({ block: "center" })
  }, [targetId, slate.status, games])

  const contextFor = (date: string) => gameDayContext({ season: slate.season, date, gameCount: 0, today: todayKey })
  // One slot for the picker in every state, so it stays mounted (and keeps keyboard focus) while
  // the next night loads.
  const nav = slate.status === "noDays"
    ? <NightsNav selected={todayKey} todayKey={todayKey} days={[]} contextFor={contextFor} />
    : selected && slate.calendarDays.length
      ? <NightsNav selected={selected} todayKey={todayKey} days={slate.calendarDays} contextFor={contextFor} />
      : null
  const upcoming = kind === "today" && (slate.status === "slateReady" || slate.status === "slateEmpty")
  const badNote = badDate ? <p className="fc-callout">That isn&apos;t a date we can read, so this shows {selected === todayKey ? "tonight" : "the nearest night with games"}. Pick one below.</p> : null
  const retry = <button className="fc-btn" type="button" onClick={() => slate.send({ type: "RETRY_REQUESTED" })}>Try again</button>
  const topic = (
    <p className="fc-topic-link"><Link className="fc-textlink" href="/behind-the-data/rest-advantage">How the rest reading is made</Link></p>
  )

  let body: ReactNode
  switch (slate.status) {
    case "loadingDays":
    case "loadingSlate":
      body = (
        <>
          <Lede busy h1={selected && kind !== "today" ? `The games on ${shortDate(selected)}` : "Tonight's games"} sub="Loading the night's games." />
          <div className="fc-slate" aria-hidden="true">
            <div className="fc-skel fc-skel-card" /><div className="fc-skel fc-skel-card" />
          </div>
        </>
      )
      break
    case "daysError":
    case "slateError":
      body = (
        <>
          <Lede h1={selected ? `We couldn't load the games for ${shortDate(selected)}.` : "We couldn't load the schedule."} />
          <div style={{ marginTop: "1rem" }}>
            <MessageCard tone="error" title="The games did not load" body={slate.message ?? undefined} action={retry} />
          </div>
        </>
      )
      break
    case "noDays":
      body = (
        <>
          <Lede h1={`No games in the ${slate.season} schedule yet.`} sub="The schedule appears here once the league publishes it. Pick another date to see an earlier season." />
        </>
      )
      break
    case "slateEmpty": {
      const date = selected!
      const context = slate.emptyContext
      const next = slate.calendarDays.find((d) => d.date > date && d.gameCount > 0)?.date
      const prev = slate.calendarDays.findLast((d) => d.date < date && d.gameCount > 0)?.date
      const cupTbd = context?.count === "TBD"
      const go = next
        ? <>The next games are on <Link className="fc-textlink" href={nightHref(next)} scroll={false}>{longDate(next)}</Link>.</>
        : prev ? <>The last games were on <Link className="fc-textlink" href={nightHref(prev)} scroll={false}>{longDate(prev)}</Link>.</> : null
      body = (
        <>
          <Lede
            h1={cupTbd ? `Games ${kind === "today" ? "tonight" : `on ${shortDate(date)}`} wait on the NBA Cup schedule.` : kind === "today" ? "No games today." : `No games on ${shortDate(date)}.`}
            sub={<>{longDate(date)}. {context?.message ?? "No games on the schedule this night."} {go}</>}
          />
          {badNote}
        </>
      )
      break
    }
    case "slateReady": {
      const date = selected!
      const counts = nightCounts(games)
      const projected = games.some((g) => g.projectedFatigue)
      const cupAll = counts.cup === games.length
      const ranked = rankGames(games)
      let cards = ranked.filter((g) => gameAnswer(g).call)
      // With no call, the night still leads with its biggest measured gap, drawn in ink.
      if (!cards.length) cards = ranked.filter((g) => gameAnswer(g).size).slice(0, 1)
      const rows = ranked.filter((g) => !cards.includes(g))
      const allFinal = games.every((g) => g.status === "final")
      const dayName = kind === "today" ? "Tonight" : shortDate(date)

      // No measured game means no count to give: say so, never a measured zero.
      const h1 = cupAll
        ? `Rest gaps ${kind === "today" ? "tonight" : `for ${shortDate(date)}`} are waiting on the NBA Cup schedule.`
        : counts.measured === 0
          ? `Rest ${kind === "past" ? "was" : "is"} not measured for ${kind === "today" ? "tonight's games" : `the games on ${shortDate(date)}`}.`
          : headline(kind, date, counts.clearHomeRested, projected && kind !== "past")
      const sub = cupAll
        ? `${longDate(date)}. ${plural(games.length, "game", "games")}. The matchups are set and the rest answer follows once the schedule is final.`
        : kind === "past" ? `${longDate(date)}. ${plural(games.length, "game", "games")}${allFinal ? ", all final" : ""}.`
          : projected ? `${longDate(date)}. ${plural(games.length, "game", "games")}, worked out from the schedule so far.`
            : `${longDate(date)}. ${plural(games.length, "game", "games")}.`

      const lines: string[] = []
      if (counts.clearVisitorRested) lines.push(`${counts.clearVisitorRested} more where the rested team ${kind === "past" ? "was" : "is"} visiting.`)
      if (counts.cup && !cupAll) lines.push(`${plural(counts.cup, "game is", "games are")} waiting on the Cup schedule.`)
      if (counts.missing) lines.push(`${plural(counts.missing, "game is", "games are")} not measured.`)

      const rowsTitle = cards.length ? (rows.length === 1 ? "The other game" : `The other ${rows.length} games`)
        : kind === "today" ? "Tonight's games" : "The games that night"
      const rowsIntro = cupAll ? "Each opens with its matchup. The strips appear once the Cup schedule is set."
        : kind === "past" ? "Small gaps, even games and games without a reading. Each opens with its strips."
          : "Small gaps, even games and games still waiting on a reading. Each opens with its strips."

      body = (
        <>
          <Lede
            h1={h1}
            sub={sub}
            extra={
              <>
                {projected && kind !== "past" ? <p className="fc-proj"><span className="fc-tag">Projected from the schedule</span></p> : null}
                <p className="fc-metarow"><SlateChecked slate={slate} /></p>
              </>
            }
          />
          {badNote}
          {cards.length ? (
            <div className="fc-slate">
              {cards.map((g) => <GameCard key={g.id} game={g} now={now} analysis={analysis} dayName={dayName} target={g.id === targetId} />)}
            </div>
          ) : null}
          {cards.length ? <LegendInline /> : null}
          <Explainer />
          {lines.length ? <p className="fc-quiet">{lines.join(" ")}</p> : null}
          <p className="fc-note fc-why">Rest has shown up most reliably when the rested team is at home and the gap is big.</p>
          {kind === "past" && allFinal ? <PastTotals games={games} /> : null}
          {rows.length ? (
            <section className="fc-panel" aria-labelledby="rest-h">
              <h2 id="rest-h">{rowsTitle}</h2>
              <p>{rowsIntro}</p>
              <ul className="fc-rows fc-mrows">{rows.map((g) => <GameRow key={g.id} game={g} now={now} target={g.id === targetId} />)}</ul>
            </section>
          ) : null}
        </>
      )
      break
    }
  }

  return (
    <div className="fc-night fc-tonight">
      <Suspense fallback={null}><RouteObserver onSearch={onSearch} /></Suspense>
      {body}
      {upcoming ? <UpcomingGaps excludeDate={selected} /> : null}
      {nav}
      {topic}
    </div>
  )
}
