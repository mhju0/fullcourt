"use client"

import { signedNumber } from "@/lib/signed-number"
import Link from "next/link"
import { Fragment, type ReactNode } from "react"
import useSWR from "swr"

import { MissingValue } from "@/components/nights/game-parts"
import { HowThisWorks } from "@/components/nights/how-dialog"
import { Tri } from "@/components/nights/strip"
import { keepTogether } from "@/components/ui/keep-together"
import { MessageCard } from "@/components/ui/message-card"
import { useHashTarget } from "@/hooks/useHashTarget"
import { apiFetcher, errMsg } from "@/lib/fetcher"
import {
  at, dotFigure, eraRows, HOME_EDGE_CHECKS, homeCourtExtremes, homeCourtSeasons, homeRows, ladderScale, ROAD_SAMPLE, roadAll, roadRows,
  signedLift, VERDICT_MIN_GAMES, type DotFigure, type EraRow, type HomeCourtSeasonRow, type LadderRow, type LadderScale,
} from "@/lib/history"
import { of100 } from "@/lib/night-answer"
import { liftOverBaseline } from "@/lib/rest-split-facts"
import { tabHref } from "@/lib/shell-nav"
import type { AnalysisResponse } from "@/types"

const num = (n: number) => n.toLocaleString("en-US")
const pct = (n: number) => `${n.toFixed(1)}%`
const CAVEAT = "This shows what happened, not what caused it."

// ─── The 100-dot picture ──────────────────────────────────────────

function Dots({ wins, extraFrom, label }: { wins: number; extraFrom: number | null; label: string }) {
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={label} focusable="false">
      {Array.from({ length: 100 }, (_, i) => {
        const cx = 5 + (i % 10) * 10
        const cy = 5 + Math.floor(i / 10) * 10
        if (i >= wins) return <circle key={i} className="fc-d-loss" cx={cx} cy={cy} r={3.3} />
        if (extraFrom !== null && i >= extraFrom) {
          return <path key={i} className="fc-d-extra" d={`M${cx} ${cy - 4.6}l4.6 4.6-4.6 4.6-4.6-4.6Z`} />
        }
        return <circle key={i} className="fc-d-win" cx={cx} cy={cy} r={3.6} />
      })}
    </svg>
  )
}

function DotFigureView({ fig }: { fig: DotFigure }) {
  const w = of100(fig.winPct)
  const extra = w - fig.base
  return (
    <>
      <div className="fc-dotfig">
        <figure className="fc-dotcol">
          <strong>All home teams</strong>
          <Dots wins={fig.base} extraFrom={null} label={`Any home team: ${fig.base} wins in 100 games, shown as ${fig.base} filled dots`} />
          <figcaption>
            <b data-fc-rate="" data-fc-n={fig.baseGames}>{fig.base} <small>of 100</small></b><span>{num(fig.baseGames)} games</span>
          </figcaption>
        </figure>
        <figure className="fc-dotcol">
          <strong>Much more rested</strong>
          <Dots wins={w} extraFrom={extra > 0 ? fig.base : null}
            label={`Home team much more rested: ${w} wins in 100 games.${extra > 0 ? ` ${extra} more than the overall home rate, shown as diamonds` : ""}`} />
          <figcaption>
            <b data-fc-rate="" data-fc-n={fig.games}>{w} <small>of 100</small></b><span>{num(fig.games)} games</span>
          </figcaption>
        </figure>
      </div>
      <p className="fc-dotkey" aria-hidden="true">
        <span><svg viewBox="0 0 10 10"><circle className="fc-d-win" cx="5" cy="5" r="3.6" /></svg>A win</span>
        <span><svg viewBox="0 0 10 10"><circle className="fc-d-loss" cx="5" cy="5" r="3.3" /></svg>A loss</span>
        {extra > 0 ? <span><svg viewBox="0 0 10 10"><path className="fc-d-extra" d="M5 0 10 5 5 10 0 5Z" /></svg>The {extra} extra wins</span> : null}
      </p>
      <p className="fc-note fc-dotnote">
        {num(fig.games)} games. {fig.enough && fig.clear ? "The win rate was clearly above the overall home rate." : fig.enough ? "About the same as the overall home rate." : "Too few games to say."}
      </p>
    </>
  )
}

// ─── The ladder ───────────────────────────────────────────────────

function Axis({ scale }: { scale: LadderScale }) {
  return (
    <div className="fc-lrow fc-lax" aria-hidden="true">
      <span className="fc-lab" />
      <span className="fc-lt">
        {scale.ticks.map((t) => <span key={t} style={{ left: `${at(scale, t)}%` }}>{t > 0 ? `+${t}` : t < 0 ? `−${Math.abs(t)}` : "0"}</span>)}
      </span>
      <span className="fc-lv" />
    </div>
  )
}

function LadderLine({ r, scale, whiskers, sub }: { r: LadderRow; scale: LadderScale; whiskers: boolean; sub: ReactNode }) {
  const lo = at(scale, r.lift.lo)
  const hi = at(scale, r.lift.hi)
  return (
    <li className={`fc-lrow${r.visitor ? " fc-vis" : ""}${r.thin ? " fc-thin" : ""}`}>
      <span className="fc-lab">
        <span className="fc-lname"><Tri dir="up" hollow={r.visitor} />{r.label}</span>
        <span className="fc-lsub">{sub}</span>
        <span className="fc-lverd">{r.verdict}</span>
      </span>
      <span className="fc-lt" aria-hidden="true">
        {scale.ticks.map((t) => <i key={t} className="fc-gl" style={{ left: `${at(scale, t)}%` }} />)}
        <i className="fc-zl" style={{ left: `${at(scale, 0)}%` }} />
        {whiskers ? <i className="fc-ci" style={{ left: `${lo}%`, width: `${Math.max(0.5, hi - lo)}%` }} /> : null}
        {whiskers && r.lift.hi > scale.max ? <i className="fc-clip" style={{ left: `calc(${hi}% - 0.25rem)` }} /> : null}
        <i className="fc-pt" style={{ left: `${at(scale, r.lift.est)}%` }} />
      </span>
      <span className="fc-lv">
        <b>{signedLift(r.lift.est)}</b>
        {whiskers ? <span>{signedLift(r.lift.lo)} to {signedLift(r.lift.hi)}</span> : null}
      </span>
    </li>
  )
}

function rateSub(r: LadderRow, extra?: string) {
  return (
    <><span data-fc-rate="" data-fc-n={r.games}>{of100(r.winPct)} of 100 won, {num(r.games)} games</span>{extra ?? ""}{r.thin ? ", few games" : ""}</>
  )
}

function Ladder({ home, road, scale, whiskers, homeBase, homeError }: {
  home: LadderRow[] | null
  road: LadderRow[]
  scale: LadderScale
  whiskers: boolean
  homeBase: number | null
  homeError: ReactNode
}) {
  return (
    <div className="fc-ladder">
      <h3 className="fc-lg-h">Rested team at home</h3>
      {home && homeBase !== null ? (
        <>
          <p className="fc-lg-note">Read against any home team, which wins {of100(homeBase)} of 100.</p>
          <Axis scale={scale} />
          <ul className="fc-lrows">{home.map((r) => <LadderLine key={r.key} r={r} scale={scale} whiskers={whiskers} sub={rateSub(r)} />)}</ul>
          <p className="fc-laxis">Wins per 100 above what any home team wins ({of100(homeBase)}). The line at 0 is that baseline.</p>
        </>
      ) : homeError ?? <div className="fc-skel fc-skel-ladder" aria-hidden="true" />}
      <div className="fc-quiet-group">
        <h3 className="fc-lg-h">Rested team visiting</h3>
        <p className="fc-lg-note">
          A separate group, read against what any visitor wins ({of100(ROAD_SAMPLE.roadWinPct)} of 100). FullCourt does not call games for
          rested visitors, because they still lose most of them. Counted <span className="fc-nb">{ROAD_SAMPLE.firstSeason}</span> to <span className="fc-nb">{ROAD_SAMPLE.lastSeason}</span>.
        </p>
        <Axis scale={scale} />
        <ul className="fc-lrows">{road.map((r) => <LadderLine key={r.key} r={r} scale={scale} whiskers={whiskers} sub={rateSub(r)} />)}</ul>
        <p className="fc-laxis">Wins per 100 above what any visitor wins ({of100(ROAD_SAMPLE.roadWinPct)}). Same scale as above.</p>
      </div>
    </div>
  )
}

function EraLadder({ eras, scale, whiskers }: { eras: EraRow[]; scale: LadderScale; whiskers: boolean }) {
  return (
    <>
      <Axis scale={scale} />
      <ul className="fc-lrows">
        {eras.map((r) => <LadderLine key={r.key} r={r} scale={scale} whiskers={whiskers} sub={rateSub(r, `, any visitor ${of100(r.basePct)}`)} />)}
      </ul>
      <p className="fc-laxis">Wins per 100 above what any visitor won in the same seasons. Same scale as above.</p>
    </>
  )
}

// ─── Home court, season by season ─────────────────────────────────

function HomeCourtStrip({ rows, avg }: { rows: HomeCourtSeasonRow[]; avg: { pct: number; games: number } }) {
  const ext = homeCourtExtremes(rows)
  const drawn = rows.filter((r) => r.home)
  const label = ext
    ? `Home win rate in each of ${drawn.length} seasons, from 0. Highest ${of100(ext.high.home!.pct)} of 100 in ${ext.high.season}, lowest ${of100(ext.low.home!.pct)} in ${ext.low.season}. All seasons together ${of100(avg.pct)} of 100.`
    : `Home win rate by season, from 0. All seasons together ${of100(avg.pct)} of 100.`
  return (
    <div className="fc-hc">
      <p className="fc-hc-key" aria-hidden="true">
        <span><i className="fc-k" />A season</span>
        <span><i className="fc-k fc-k-now" />Still being played</span>
        <span><i className="fc-k fc-k-avg" />All seasons together</span>
      </p>
      <div className="fc-hc-plot" role="img" aria-label={label}>
        {rows.map((r) => (
          <span key={r.season} className={`fc-st${r.complete ? "" : " fc-now"}`}>
            {r.home ? <i style={{ height: `${r.home.pct}%` }} /> : <i className="fc-empty" />}
            {ext && (r === ext.high || r === ext.low) ? (
              <span className={`fc-hl${rows.indexOf(r) > rows.length / 2 ? " fc-r" : ""}`} style={{ bottom: `calc(${r.home!.pct}% + 0.25rem)` }}>
                {of100(r.home!.pct)}<small>{r.season}</small>
              </span>
            ) : null}
          </span>
        ))}
        <span className="fc-hc-avg" style={{ bottom: `${avg.pct}%` }} />
      </div>
      <p className="fc-hc-ends" aria-hidden="true">
        <span className="fc-nb">{rows[0]?.season}</span>
        <span>Bars start at 0. Dashed line: every season, {of100(avg.pct)} of 100</span>
        <span className="fc-nb">{rows.at(-1)?.season}</span>
      </p>
    </div>
  )
}

function RateCell({ x }: { x: { wins: number; games: number; pct: number } | null }) {
  if (!x) return <td><MissingValue /></td>
  return (
    <td>
      <span className="fc-v" data-fc-rate="" data-fc-n={x.games}>{pct(x.pct)}</span>
      <span className="fc-s">{num(x.wins)}&nbsp;/&nbsp;{num(x.games)}</span>
    </td>
  )
}

function SeasonTable({ rows }: { rows: HomeCourtSeasonRow[] }) {
  return (
    <div className="fc-tbl-wrap" role="region" tabIndex={0} aria-label="Each season, home teams and the rested home team">
      <table className="fc-cmp fc-cmp-l fc-hist-tbl">
        <caption>Each season: what home teams won, and what the more rested home team won</caption>
        <thead>
          <tr><th scope="col">Season</th><th scope="col">Home teams</th><th scope="col">Rested home team</th><th scope="col">Difference</th></tr>
        </thead>
        <tbody>
          {[...rows].reverse().map((r) => (
            <tr key={r.season}>
              <th scope="row"><span className="fc-nb">{r.season}</span>{r.complete ? null : <span className="fc-s">so far</span>}</th>
              <RateCell x={r.home} />
              <RateCell x={r.rested} />
              <td>{r.gap === null ? <MissingValue /> : signedLift(r.gap)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function HomeCourt({ analysis, error, retry }: { analysis: AnalysisResponse | undefined; error: unknown; retry: () => void }) {
  const rows = analysis ? homeCourtSeasons(analysis) : []
  const ext = homeCourtExtremes(rows)
  const now = rows.find((r) => !r.complete && r.home)
  const base = analysis?.venueBaseline
  let body: ReactNode
  if (!analysis) {
    body = error
      ? <MessageCard tone="error" title="Home court by season did not load" body={errMsg(error)} action={<button className="fc-btn" type="button" onClick={retry}>Try again</button>} />
      : <div className="fc-skel fc-skel-hc" aria-hidden="true" />
  } else if (!rows.some((r) => r.home) || !base || base.games <= 0) {
    body = <p className="fc-quiet">No season has a home figure yet. Home court appears here once games are final.</p>
  } else {
    body = (
      <>
        <p>
          {ext ? keepTogether(`Home teams won ${of100(ext.high.home!.pct)} of 100 in ${ext.high.season}, the most of any finished season, and ${of100(ext.low.home!.pct)} in ${ext.low.season}, the fewest. `) : null}
          The dashed line is every game since <span className="fc-nb">{rows[0].season}</span> together, <span data-fc-rate="" data-fc-n={base.games}>{of100(base.homeWinPct)} of 100 ({num(base.games)} games)</span>.
          {now ? <> <span className="fc-nb">{now.season}</span> so far: <span data-fc-rate="" data-fc-n={now.home!.games}>{of100(now.home!.pct)} of 100 ({num(now.home!.wins)} of {num(now.home!.games)})</span>, drawn hollow.</> : null}
          {" "}That is why a rested home team is always compared with home teams.
        </p>
        <HomeCourtStrip rows={rows} avg={{ pct: base.homeWinPct, games: base.games }} />
        <details className="fc-more">
          <summary>Every season, with the rested home team</summary>
          <div className="fc-more-wide">
            <p>Each season&apos;s own home rate, then how the more rested home team did that season, with its wins and games. The difference is the two rates as printed. A season still being played is marked so far.</p>
            <SeasonTable rows={rows} />
          </div>
        </details>
      </>
    )
  }
  const title = ext ? `Home court, season by season: ${of100(ext.high.home!.pct)} of 100 home wins in ${ext.high.season}, ${of100(ext.low.home!.pct)} in ${ext.low.season}` : "Home court, season by season"
  return (
    <section aria-labelledby="hc-h" id="home-court" tabIndex={-1} className="fc-panel fc-hc-sec">
      <h2 id="hc-h">{keepTogether(title)}</h2>
      {body}
    </section>
  )
}

// ─── The exact figures ────────────────────────────────────────────

function FigureTable({ caption, head, rows }: { caption: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="fc-tbl-wrap" role="region" tabIndex={0} aria-label={caption}>
      <table className="fc-cmp fc-cmp-l fc-hist-tbl">
        <caption>{keepTogether(caption)}</caption>
        <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i}>
              <th scope="row">{cells[0]}</th>
              {cells.slice(1).map((c, j) => <td key={j}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const rateText = (r: { winPct: number; games: number }) => <span data-fc-rate="" data-fc-n={r.games}>{pct(r.winPct)}</span>

function ladderCells(r: LadderRow, label: string, ci: boolean): ReactNode[] {
  return [label, num(r.games), num(r.wins), rateText(r), signedLift(r.lift.est), ...(ci ? [`${signedLift(r.lift.lo)} to ${signedLift(r.lift.hi)}`] : [])]
}

function Figures({ analysis, home, road, eras, ci }: { analysis: AnalysisResponse | undefined; home: LadderRow[] | null; road: LadderRow[]; eras: EraRow[]; ci: boolean }) {
  const head = ["Gap", "Games", "Won", "Win rate", "Over baseline", ...(ci ? ["95% interval"] : [])]
  const base = analysis?.venueBaseline
  const all = roadAll()
  const homeTotal = analysis && base && analysis.totalGames > 0
    ? { games: analysis.totalGames, wins: analysis.overallWins, winPct: analysis.overallWinRate } : null
  return (
    <>
      <h3 className="fc-tbl-h">Rested team at home</h3>
      {home && base ? (
        <FigureTable caption={`Rested team at home, by gap size, against any home team (${pct(base.homeWinPct)})`} head={head} rows={[
          ...home.map((r) => ladderCells(r, r.label, ci)),
          ...(homeTotal ? [[
            "Any rested home team", num(homeTotal.games), num(homeTotal.wins), rateText(homeTotal),
            signedLift(liftOverBaseline(homeTotal.winPct, base.homeWinPct)), ...(ci ? [""] : []),
          ]] : []),
          ["Any home team (baseline)", num(base.games), num(base.homeWins), rateText({ winPct: base.homeWinPct, games: base.games }), "0.0", ...(ci ? ["Baseline"] : [])],
        ]} />
      ) : <p className="fc-quiet">The rested-at-home figures load with the ladder above.</p>}
      <h3 className="fc-tbl-h">Rested team visiting</h3>
      <FigureTable caption={`Rested team visiting, by gap size, against any visitor (${pct(ROAD_SAMPLE.roadWinPct)}), ${ROAD_SAMPLE.firstSeason} to ${ROAD_SAMPLE.lastSeason}`} head={head} rows={[
        ...road.map((r) => ladderCells(r, r.label, ci)),
        ...(all ? [ladderCells(all, "Any rested visitor", ci)] : []),
        ["Any visitor (baseline)", num(ROAD_SAMPLE.baselineGames), num(ROAD_SAMPLE.roadWins), rateText({ winPct: ROAD_SAMPLE.roadWinPct, games: ROAD_SAMPLE.baselineGames }), "0.0", ...(ci ? ["Baseline"] : [])],
      ]} />
      <h3 className="fc-tbl-h">Rested visitors by era</h3>
      <FigureTable caption="Rested visitors by era, each against its own visitor baseline"
        head={["Seasons", "Games", "Won", "Win rate", "Visitor baseline", "Over baseline", ...(ci ? ["95% interval"] : [])]}
        rows={eras.map((e) => [
          `${e.label} (${e.seasons})`, num(e.games), num(e.wins), rateText(e), pct(e.basePct), signedLift(e.lift.est),
          ...(ci ? [`${signedLift(e.lift.lo)} to ${signedLift(e.lift.hi)}`] : []),
        ])} />
    </>
  )
}

const GAP_PHRASE: Record<string, string> = { small: "a bit", medium: "clearly", large: "much" }

function EraGapTable({ eras }: { eras: EraRow[] }) {
  return (
    <FigureTable caption="Rested visitors by era and gap size" head={["Era and gap", "Games", "Won", "Win rate", "Verdict"]}
      rows={eras.flatMap((e) => e.ranges.map((r) => [
        `${e.label}, ${GAP_PHRASE[r.key]} more rested`, num(r.games), num(r.wins), rateText(r),
        r.games < VERDICT_MIN_GAMES ? "Too few games to say" : "Enough games to read",
      ]))} />
  )
}

// ─── The screen ───────────────────────────────────────────────────

export function HistoryScreen() {
  const { data: analysis, error, mutate, isValidating } = useSWR<AnalysisResponse>("/api/analysis", apiFetcher, { revalidateOnFocus: false })
  useHashTarget(Boolean(analysis) || Boolean(error), "history")
  const retry = () => void mutate().catch(() => undefined)

  const home = analysis ? homeRows(analysis) : null
  const road = roadRows()
  const eras = eraRows()
  const fig = analysis ? dotFigure(analysis) : null
  const homeBase = analysis?.venueBaseline?.games ? analysis.venueBaseline.homeWinPct : null
  const scale = ladderScale([...(home ?? []), ...road, ...eras], false)
  const wide = ladderScale([...(home ?? []), ...road, ...eras], true)
  const largeRoad = road.find((r) => r.key === "road-large")
  const all = roadAll()
  const seasons = analysis ? homeCourtSeasons(analysis).filter((r) => r.home) : []

  const homeError = error && !analysis ? (
    <MessageCard tone="error" title="The rested-at-home figures did not load" body={errMsg(error)}
      action={<button className="fc-btn" type="button" aria-disabled={isValidating || undefined} onClick={retry}>{isValidating ? "Trying again" : "Try again"}</button>} />
  ) : null

  return (
    <div className="fc-night fc-history">
      <div className="fc-lede">
        <p className="fc-kicker">Does rest matter? · Regular season</p>
        {fig && <div className="fc-finding"><strong>{signedNumber(fig.winPct - fig.basePct, 1)} pp</strong> {fig.winPct.toFixed(1)}% vs {fig.basePct.toFixed(1)}% at home</div>}
        <h1>{fig && of100(fig.winPct) > fig.base ? `At home, a big rest gap went with ${of100(fig.winPct) - fig.base} more wins per 100.` : fig ? "How often did more rested home teams win?" : "Rest has shown up most reliably at home, when the gap is big."}</h1>
        {fig ? (
          <p className="fc-sub">
            Much more rested home teams won <span data-fc-rate="" data-fc-n={fig.games}><span className="fc-nb">{of100(fig.winPct)} of 100</span> <span className="fc-nb">({num(fig.games)} games)</span></span>.
            Home teams overall won <span className="fc-nb">{fig.base} of 100</span>. Team strength and scheduling can also explain the difference.
          </p>
        ) : !error ? <p className="fc-sub" aria-busy="true">Counting every game since 1985-86.</p> : null}
      </div>
      <div className="fc-metarow">
        {analysis && seasons.length ? <span>{num(analysis.venueBaseline.games)} games, <span className="fc-nb">{seasons[0].season}</span> to <span className="fc-nb">{seasons.at(-1)!.season}</span></span> : null}
        <HowThisWorks />
      </div>

      <nav className="fc-contents" aria-label="In this study">
        <a href="#ev1">Per 100 games</a><a href="#ev2">By gap size</a><a href="#ev3">Visitors</a>
        <a href="#home-court">By season</a><a href="#ev5">Figures</a><a href="#ev6">Limits</a>
      </nav>
      <div className="fc-evpair">
        <section className="fc-panel fc-dot-study" aria-labelledby="ev1">
          <h2 id="ev1">Two ways to read 100 home games</h2>
          {fig ? (
            <>
              <p>
                Each group shows 100 games, rounded from the observed win rate. A big gap means at least 5 schedule points, not five days off.
                {of100(fig.winPct) > fig.base ? ` The ${of100(fig.winPct) - fig.base} extra wins appear as diamonds.` : ""}
              </p>
              <DotFigureView fig={fig} />
            </>
          ) : homeError ?? <div className="fc-skel fc-skel-dots" aria-hidden="true" />}
        </section>
        <section className="fc-panel" aria-labelledby="ev2">
          <h2 id="ev2">Gap by gap, against home court</h2>
          <p>
            Each row is how many more wins per 100 a group had than the matching baseline, with its number of games and a plain verdict.
            The line at 0 is the baseline. Rows with too few games say so instead of guessing.
          </p>
          <Ladder home={home} road={road} scale={scale} whiskers={false} homeBase={homeBase} homeError={homeError ? <p className="fc-quiet">See above: the rested-at-home rows did not load.</p> : null} />
          {all && largeRoad ? (
            <p className="fc-honest">
              <b>Read the visitor rows with care.</b> Rested visitors won {of100(all.winPct)} of 100 against {of100(ROAD_SAMPLE.roadWinPct)} for
              other visitors, but still lost most of those games, so we read them against other visitors and never call them. Much more rested
              visitors won {of100(largeRoad.winPct)} of 100, but that is only {num(largeRoad.games)} games, too few to say much. {CAVEAT}
            </p>
          ) : null}
        </section>
      </div>

      <section className="fc-panel fc-context" aria-labelledby="ev3">
        <h2 id="ev3">Rested visitors, era by era</h2>
        <p>
          Visitors have won more often in recent seasons, rested or not. So each era is read against its own visitor baseline:{" "}
          {eras.map((e, i) => <Fragment key={e.key}>{i ? (i === eras.length - 1 ? ", and " : ", ") : ""}{of100(e.basePct)}{i ? "" : " of 100"} over {e.label === "All seasons" ? "all seasons" : `the ${e.label.toLowerCase()}`}</Fragment>)}.
        </p>
        <div className="fc-ladder fc-quiet-group fc-solo">
          <EraLadder eras={eras} scale={scale} whiskers={false} />
          <p className="fc-lg-note fc-tiny-h">Splitting each era by gap leaves very small groups:</p>
          <ul className="fc-tiny">
            {eras.slice(1).map((e) => {
              const r = e.ranges.find((x) => x.key === "large")
              return r ? (
                <li key={e.key}>
                  <b>{e.label}</b>: much more rested visitors won {num(r.wins)} of {num(r.games)} games (<span data-fc-rate="" data-fc-n={r.games}>{of100(r.winPct)} of 100</span>).{" "}
                  <span>Too few games to say how much.</span>
                </li>
              ) : null
            })}
          </ul>
        </div>
      </section>

      <HomeCourt analysis={analysis} error={error} retry={retry} />

      <section className="fc-panel" aria-labelledby="ev5">
        <h2 id="ev5">The exact figures</h2>
        <p>Every number behind the charts above, with its own count of games. The likely ranges are one tap further down.</p>
        <details className="fc-more">
          <summary>How sure is each row?</summary>
          <div className="fc-more-wide">
            <p>
              A win rate from a few games can be luck. For each row, the bar shows the range of figures that the games played could plausibly
              come from, a 95% interval. If the bar stays clear of 0, the row is clearly different from the baseline. If it crosses 0, it is
              about the same. The verdicts above come from these bars.
            </p>
            <Ladder home={home} road={road} scale={wide} whiskers homeBase={homeBase} homeError={homeError ? <p className="fc-quiet">The rested-at-home rows did not load.</p> : null} />
            <div className="fc-ladder fc-quiet-group fc-solo">
              <h3 className="fc-lg-h">Rested visitors by era</h3>
              <EraLadder eras={eras} scale={wide} whiskers />
            </div>
          </div>
        </details>
        <Figures analysis={analysis} home={home} road={road} eras={eras} ci={false} />
        <EraGapTable eras={eras} />
        <h3 className="fc-tbl-h">Checks on the home edge</h3>
        <FigureTable caption="Home win rate in other groups of games" head={["Games", "Count", "Home win rate"]}
          rows={HOME_EDGE_CHECKS.map((c) => [c.label, num(c.games), rateText({ winPct: c.homeWinPct, games: c.games })])} />
        <details className="fc-more">
          <summary>Show the likely ranges</summary>
          <div className="fc-more-wide">
            <p>
              The same tables with a 95% interval: the range of figures the games played could plausibly come from. If the range stays clear of 0,
              the row is clearly different from its baseline. If it crosses 0, it is about the same.
            </p>
            <Figures analysis={analysis} home={home} road={road} eras={eras} ci />
            <p className="fc-note">Intervals are 95% Wilson intervals from the wins and games in these tables. Baselines are treated as fixed, since each rests on far more games.</p>
          </div>
        </details>
        <p className="fc-note fc-src">
          {keepTogether(`Rested team at home and home court by season: every final game through ${analysis?.latestEvidenceDate ?? "the latest final"}, recounted as games go final. Rested visitors, eras and the home-edge checks: the published measurement, ${ROAD_SAMPLE.firstSeason} to ${ROAD_SAMPLE.lastSeason}.`)}
        </p>
      </section>

      <section className="fc-panel fc-context" aria-labelledby="ev6">
        <h2 id="ev6">What this can&apos;t tell you</h2>
        <p>{CAVEAT} Rested teams are not picked at random, and good teams can have easy weeks. We report the record and make no picks.</p>
        <p><Link className="fc-textlink" href="/behind-the-data/rest-advantage">How the rest reading is built</Link></p>
        <p><Link className="fc-textlink" href={tabHref("studies")}>More studies: shooting, playoffs, absences</Link></p>
      </section>
    </div>
  )
}
