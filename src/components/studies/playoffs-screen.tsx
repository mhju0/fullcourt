/**
 * Playoffs (ADR 0017, change 2; D-175): how home-court teams did by how long each side's last
 * series ran, read against every home-court series in those rounds. History only: the series
 * model's picks, chances and right-or-wrong marks are not on the site. Drawn on the server from
 * the published figures.
 */
import Link from "next/link"

import { PairBars } from "@/components/studies/charts"
import { OfBars } from "@/components/nights/game-parts"
import { of100 } from "@/lib/night-answer"
import type { PlayoffStudy, SeriesRate } from "@/lib/playoff-study"

const CAVEAT = "This shows what happened, not what caused it."
const num = (n: number) => n.toLocaleString("en-US")
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function Cell({ c, base }: { c: SeriesRate; base: number }) {
  return (
    <div className="fc-mc">
      <b data-fc-rate="" data-fc-n={c.n}>{of100(c.winPct)} of 100</b>
      <span>{c.n} series</span>
      <span className="fc-mini" aria-hidden="true"><i style={{ width: `${c.winPct}%` }} /><u style={{ left: `${base}%` }} /></span>
    </div>
  )
}

export function PlayoffsScreen({ study }: { study: PlayoffStudy }) {
  const { base, long, early, bothLong, longVsEarly, matrix, up, down, entry, equalRest, exogenous: x } = study
  const bp = of100(base.pct)
  const entryRows = (["short", "even", "rested"] as const).flatMap((k) => {
    const r = entry[k]
    if (!r) return []
    const label = { short: "2 or more days short", even: "Within a day either way", rested: "2 or more days rested" }[k]
    return [{ rate: { label: cap(label), pct: r.winPct, n: r.n }, tone: k === "rested" ? "rest" as const : "base" as const }]
  })
  return (
    <div className="fc-night fc-study fc-playoffs">
      <div className="fc-lede">
        <p className="fc-kicker">Studies · Playoffs</p>
        <h1>Rested home-court teams won more often against an opponent off a long series.</h1>
        <p className="fc-sub">Round 2 on, {num(base.n)} series. History only: it does not say rest caused it, and it names no winners.</p>
      </div>

      <div className="fc-hero">
        <p className="fc-big">
          <span data-fc-rate="" data-fc-n={long.n}>{of100(long.winPct)}</span>{" "}
          <small>of 100 vs <span data-fc-rate="" data-fc-n={early.n}>{of100(early.winPct)}</span></small>
        </p>
        <PairBars scale={100}
          rows={[
            { label: `Opponent off a long series · ${long.n} series`, v: long.winPct, text: String(of100(long.winPct)), cls: "f-ink" },
            { label: `Opponent finished early · ${early.n} series`, v: early.winPct, text: String(of100(early.winPct)), cls: "f-grey" },
          ]}
          reference={{ v: base.pct, label: `${bp} all series` }}
          label={`Home-court teams that had finished early won ${of100(long.winPct)} of 100 series against an opponent off a long series (${long.n} series) and ${of100(early.winPct)} of 100 against one that finished early (${early.n} series). All series: ${bp}.`} />
        <p className="fc-hn">Home-court teams that had finished early themselves, by how long the opponent&apos;s last series ran. Tick = {bp}, all {base.n} series.</p>
      </div>

      <section className="fc-panel" aria-labelledby="po-1">
        <h2 id="po-1">All four combinations, against the baseline</h2>
        <p>When the home-court team had also gone long, it reversed: <span data-fc-rate="" data-fc-n={bothLong.n}>{of100(bothLong.winPct)} of 100</span> against a long-series opponent ({bothLong.n} series) and <span data-fc-rate="" data-fc-n={longVsEarly.n}>{of100(longVsEarly.winPct)}</span> against an early finisher ({longVsEarly.n}). The tick in each cell is the {bp} baseline.</p>
        <div className="fc-mx" role="group" aria-label={`Home-court series wins by how long each team's last series was. Baseline ${bp} of 100 across ${base.n} series.`}>
          <span className="fc-corner" />
          <span className="fc-ch">Opponent finished early</span>
          <span className="fc-ch">Opponent came off a long series</span>
          <span className="fc-rh">Home-court team finished early</span>
          <Cell c={matrix.ownLowOppLow} base={base.pct} />
          <Cell c={matrix.ownLowOppHigh} base={base.pct} />
          <span className="fc-rh">Home-court team also went long</span>
          <Cell c={matrix.ownHighOppLow} base={base.pct} />
          <Cell c={matrix.ownHighOppHigh} base={base.pct} />
        </div>
        <p className="fc-xnote">Zero-based bars out of 100 series. Tick = {bp} of 100, the all-groups baseline.</p>
        <details className="fc-more">
          <summary>What &ldquo;early&rdquo; and &ldquo;long&rdquo; mean</summary>
          <div><p>A sweep is the fewest games a series can take. A series that finished early took 0 or 1 games beyond a sweep. A long series took 2 or 3 games beyond one, so 6 or 7 games in a best-of-seven. First-round series are not counted here, because there is no earlier round to have been long.</p></div>
        </details>
      </section>

      <section className="fc-panel" aria-labelledby="po-2">
        <h2 id="po-2">It depends on both teams&apos; last rounds</h2>
        <p>Top row: {up} more in 100 than the baseline against a long-series opponent, {down} fewer against an early finisher. Bottom row: the order flipped. The gap runs {Math.abs(x.mirrorDeltaPts).toFixed(1)} points the other way. So the difference between the two teams&apos; last rounds went with the result, not a long series on its own.</p>
      </section>

      <section className="fc-panel" aria-labelledby="po-3">
        <h2 id="po-3">The same question, by days off before Game 1</h2>
        {entry.rested && entry.even ? (
          <p>Compared with its opponent, a home-court team with 2 or more extra days off won <span data-fc-rate="" data-fc-n={entry.rested.n}>{of100(entry.rested.winPct)} of 100</span> series. One within a day either way won <span data-fc-rate="" data-fc-n={entry.even.n}>{of100(entry.even.winPct)}</span>{entry.short && entry.even.winPct < entry.short.winPct ? ", the lowest, so this is not a straight line from less rest to more wins" : ""}. Rest can only differ before Game 1: from Game 2 on, both teams had equal rest in all {num(equalRest.laterGames)} games, and in Game 1 in {num(equalRest.game1Equal)} of {num(equalRest.game1Games)}.</p>
        ) : null}
        <OfBars rows={entryRows} unit="series" reference={{ pct: base.pct, legend: `all home-court teams in these rounds, ${bp} of 100 (${base.n} series)` }} />
      </section>

      <section className="fc-panel" aria-labelledby="po-4">
        <h2 id="po-4">What this can&apos;t tell you</h2>
        <p className="fc-caveat">It doesn&apos;t separate tiredness from team strength. The home-court teams that faced a long-series opponent also had slightly better regular-season records: {(x.oppWentLong.meanWinPctDiff * 100).toFixed(1)} win-rate points ahead on average, against {(x.oppClosedEarly.meanWinPctDiff * 100).toFixed(1)} for the early finishers.</p>
        <p>A fairer look uses only teams within eight points of each other in regular-season win rate. Those home-court teams won <span data-fc-rate="" data-fc-n={x.closeMatchupOppWentLong.n}>{of100(x.closeMatchupOppWentLong.winPct)} of 100</span> against a long-series opponent ({x.closeMatchupOppWentLong.n} series) and <span data-fc-rate="" data-fc-n={x.closeMatchupOppClosedEarly.n}>{of100(x.closeMatchupOppClosedEarly.winPct)} of 100</span> against an early finisher ({x.closeMatchupOppClosedEarly.n} series). {x.closeMatchupOppWentLong.winPct - x.closeMatchupOppClosedEarly.winPct < long.winPct - early.winPct ? "The gap is smaller than the headline gap, and it is still there." : "The gap holds."}</p>
        <p className="fc-notice">{CAVEAT} Play-in games are not counted. FullCourt shows the history here and names no series winners ahead of time.</p>
      </section>

      <p className="fc-link-row">
        <Link className="fc-textlink" href="/studies">Back to all studies</Link>
        <Link className="fc-textlink" href="/behind-the-data/playoffs">How this was measured</Link>
        <Link className="fc-textlink" href="/history">Does rest matter in the regular season?</Link>
      </p>
    </div>
  )
}
