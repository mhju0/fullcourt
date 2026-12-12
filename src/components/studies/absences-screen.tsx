/**
 * Absences (ADR 0017; D-175): what a missing best player went with, next to home court and the
 * schedule, in points of final margin. A finished study, not a live injury feed. Drawn on the
 * server from the published figures.
 */
import Link from "next/link"

import { CmpBars, SeasonStrip, StripKey } from "@/components/studies/charts"
import { effectRows, effectScale, seasonEnds, signedPoints, SMALL_SAMPLE_TEAM_GAMES, unmeasuredRuns, type AbsenceSeason } from "@/lib/absences"
import {
  AVAILABILITY_EFFECTS,
  AVAILABILITY_FREQUENCY,
  AVAILABILITY_NOISE,
  AVAILABILITY_SAMPLE,
  AVAILABILITY_SCHEDULE_HOLDS_UP,
} from "@/lib/availability-facts"
import { of100 } from "@/lib/night-answer"

const CAVEAT = "This shows what happened, not what caused it."
const num = (n: number) => n.toLocaleString("en-US")
const f1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1)
const range = ([a, b]: [string, string]) => (a === b ? a : `${a} to ${b}`)

function EffectBars() {
  const rows = effectRows()
  const max = effectScale(rows)
  const ticks = Array.from({ length: Math.floor(max) + 1 }, (_, i) => i)
  const home = rows.find((r) => r.key === "homeCourt")!
  return (
    <>
      <div className="fc-hb" role="img" aria-label={`${rows.map((r) => `${r.label}: ${signedPoints(r)}`).join(". ")}. Bars show size from 0 points; home court goes the other way.`}>
        <div className="fc-hb-grid" aria-hidden="true">{ticks.map((t) => <i key={t} style={{ left: `${(t / max) * 100}%` }} />)}</div>
        {rows.map((r) => (
          <div className="fc-hb-row" key={r.key} data-effect={r.key} data-direction={r.direction}>
            <span className="fc-lab">{r.label}</span>
            <span className="fc-val">{signedPoints(r)}</span>
            <div className="fc-track">
              <div className={`fc-fill ${r.key === "bestPlayerOut" ? "fc-ink" : "fc-dim"}`} style={{ width: `${(r.points / max) * 100}%` }} />
              <div className="fc-ref" style={{ left: `calc(${(home.points / max) * 100}% - 1px)` }} />
            </div>
          </div>
        ))}
        <div className="fc-hb-axis" aria-hidden="true">{ticks.map((t) => <span key={t} style={{ left: `${(t / max) * 100}%` }}>{t}</span>)}</div>
      </div>
      <p className="fc-reflegend"><i aria-hidden="true" />Home court: {f1(home.points)} points. It goes the other way: home teams finished ahead.</p>
    </>
  )
}

function SeasonTable({ items }: { items: readonly AbsenceSeason[] }) {
  return (
    <details className="fc-more">
      <summary>Every season&apos;s figure</summary>
      <div className="fc-stbl" role="region" tabIndex={0} aria-label="Share of team-games with the best player out, by season">
        <table>
          <thead><tr><th scope="col">Season</th><th scope="col">Best player out, of 100 team-games</th><th scope="col">Team-games</th></tr></thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.label} className={s.kind === "plain" ? undefined : "fc-thin"}>
                <th scope="row" className="fc-nb">{s.label}</th>
                {s.v === null
                  ? <><td><span data-fc-missing="">— <small>Not measured</small></span></td><td>—</td></>
                  : <><td><span data-fc-rate="" data-fc-n={s.n}>{f1(s.v)}</span>{s.kind === "thin" ? <small>Small sample</small> : null}</td><td>{num(s.n)}</td></>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

export function AbsencesScreen({ seasons }: { seasons: readonly AbsenceSeason[] }) {
  const e = AVAILABILITY_EFFECTS, f = AVAILABILITY_FREQUENCY, smp = AVAILABILITY_SAMPLE, hold = AVAILABILITY_SCHEDULE_HOLDS_UP
  const { first, last } = seasonEnds(seasons)
  const gaps = unmeasuredRuns(seasons)
  const after = gaps.filter(([a]) => a > smp.lastSeason)
  const inside = gaps.filter(([a]) => a <= smp.lastSeason)
  const shifts = [
    ["On a back-to-back", hold.backToBack],
    ["Visiting altitude", hold.visitingAltitude],
    ["Off an overtime game", hold.priorOvertime],
    ["Schedule density", hold.scheduleDensity],
  ] as const
  const worst = Math.max(...shifts.map(([, v]) => v.shiftPct))
  const max = Math.max(25, Math.ceil(Math.max(...seasons.map((s) => s.v ?? 0)) / 5) * 5)
  const ticks = [0, 10, 20].filter((t) => t <= max)
  return (
    <div className="fc-night fc-study fc-absences">
      <div className="fc-lede">
        <p className="fc-kicker">Studies · Absences</p>
        <h1>A team without its best player finished about {Math.round(e.bestPlayerOut.points)} points worse.</h1>
        <p className="fc-sub">About the size of home court. {num(smp.games)} games, <span className="fc-nb">{smp.firstSeason}</span> to <span className="fc-nb">{smp.lastSeason}</span>. Not a live injury feed.</p>
      </div>

      <div className="fc-hero">
        <p className="fc-big">−{f1(e.bestPlayerOut.points)} <small>points of final margin</small></p>
        <CmpBars scale={Math.max(e.bestPlayerOut.points, e.homeCourt.points, e.backToBack.points) * 1.06}
          rows={[
            { label: "Best player out", v: e.bestPlayerOut.points, text: `−${f1(e.bestPlayerOut.points)} pts`, cls: "f-ink" },
            { label: "Home court", v: e.homeCourt.points, text: `+${f1(e.homeCourt.points)} pts`, cls: "f-grey" },
            { label: "Back-to-back", v: e.backToBack.points, text: `−${f1(e.backToBack.points)} pts`, cls: "f-grey" },
          ]}
          label={`Points of margin on one scale starting at 0: best player out −${f1(e.bestPlayerOut.points)}, home court +${f1(e.homeCourt.points)}, back-to-back −${f1(e.backToBack.points)}.`} />
        <p className="fc-hn">Bar length shows the size of the difference from zero after accounting for both teams&apos; earlier records. Positive means a better margin.</p>
      </div>

      <section className="fc-panel" aria-labelledby="ab-1">
        <h2 id="ab-1">Next to home court and the schedule</h2>
        <dl className="fc-samples">
          <div><dt>Availability before matching</dt><dd><b>{num(smp.teamGames)} team-games</b>One team in one game counts once.</dd></div>
          <div><dt>Final margin after matching</dt><dd><b>{num(smp.games)} games</b>Each game needs records for both teams and a final margin.</dd></div>
        </dl>
        <EffectBars />
        <p className="fc-notice">{e.bestPlayerOut.points.toFixed(2)} points is the average over all those games, not a forecast for any one team.</p>
      </section>

      <section className="fc-panel" aria-labelledby="ab-2">
        <h2 id="ab-2">How often it happens</h2>
        <p>A best player missing is common enough that the number above matters.</p>
        <div className="fc-facts">
          <div><b data-fc-rate="" data-fc-n={smp.teamGames}>{of100(f.teamGamesMissingBestPlayer * 100)} of 100</b><span>team-games with the best player out</span></div>
          <div><b data-fc-rate="" data-fc-n={smp.games}>{of100(f.gamesEitherSideMissingBest * 100)} of 100</b><span>games where one side was missing its best player</span></div>
          <div><b data-fc-rate="" data-fc-n={smp.teamGames}>{of100(f.teamGamesMissingNobody * 100)} of 100</b><span>team-games with nobody out of the rotation</span></div>
          <div><b>{f1(f.meanRotationSize)}</b><span>players in a typical rotation</span></div>
        </div>
        <details className="fc-more">
          <summary>What counts as the rotation</summary>
          <div><p>A rotation player averaged 15 or more minutes over the team&apos;s last 5 games and appeared in at least 2 of them. Only completed regular-season games are used.</p></div>
        </details>
      </section>

      <section className="fc-panel" aria-labelledby="ab-3">
        <h2 id="ab-3">Season by season</h2>
        {first && last ? (
          <p>The best player was out in <span data-fc-rate="" data-fc-n={first.n}>{of100(first.v!)} of 100</span> team-games in <span className="fc-nb">{first.label}</span> and <span data-fc-rate="" data-fc-n={last.n}>{of100(last.v!)} of 100</span> in <span className="fc-nb">{last.label}</span>. Source coverage varies by season, so this is a hint and not a proven trend.</p>
        ) : null}
        <SeasonStrip items={seasons} min={0} max={max} ticks={ticks} fmt={(t) => `${t}%`} now={seasons.length - 1}
          label={`Share of team-games with the best player out, one mark per season from ${seasons[0]?.label} to ${seasons.at(-1)?.label}.${first && last ? ` From ${of100(first.v!)} of 100 in ${first.label} to ${of100(last.v!)} of 100 in ${last.label}.` : ""}${gaps.length ? ` Not measured: ${gaps.map(range).join(", ")}.` : ""}`} />
        <StripKey dot="Share of team-games, one season" thin={`Small sample (under ${SMALL_SAMPLE_TEAM_GAMES} team-games)`} items={seasons} latestLabel="This season" />
        <p className="fc-xnote">
          {inside.length ? <>{inside.map((g, i) => <span key={g[0]}>{i ? ", " : ""}<span className="fc-nb">{g[0]}</span>{g[0] === g[1] ? null : <> to <span className="fc-nb">{g[1]}</span></>}</span>)} {inside.length === 1 && inside[0][0] === inside[0][1] ? "has" : "have"} no eligible sample. </> : null}
          {after.length ? <><span className="fc-nb">{after[0][0]}</span>{after[0][0] === after[0][1] ? null : <> to <span className="fc-nb">{after[0][1]}</span></>} {after[0][0] === after[0][1] ? "is" : "are"} not in this study yet. </> : null}
          0% is the line at the bottom.
        </p>
        <SeasonTable items={seasons} />
      </section>

      <section className="fc-panel" aria-labelledby="ab-4">
        <h2 id="ab-4">Schedule effects hold up</h2>
        <p>Counting who was missing moved every schedule estimate by under {Math.ceil(worst)}%. A back-to-back goes with {hold.backToBack.scheduleOnly.toFixed(2)} points worse on its own and {hold.backToBack.absenceControlled.toFixed(2)} once absences are counted.</p>
        <div className="fc-stbl" role="region" tabIndex={0} aria-label="Schedule effects with and without absences">
          <table>
            <thead><tr><th scope="col">Schedule effect, points</th><th scope="col">Schedule only</th><th scope="col">After counting absences</th><th scope="col">Smaller by</th></tr></thead>
            <tbody>
              {shifts.map(([l, v]) => (
                <tr key={l}><th scope="row">{l}</th><td>{v.scheduleOnly.toFixed(2)}</td><td>{v.absenceControlled.toFixed(2)}</td><td>{v.shiftPct.toFixed(1)}%</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>Much of the margin remains unexplained. Final margins vary by about {f1(AVAILABILITY_NOISE.marginStdDev)} points from game to game; with team strength, the schedule and absences all counted, the typical miss is still {f1(AVAILABILITY_NOISE.rmseWithAbsence)} points, against {f1(AVAILABILITY_NOISE.rmseScheduleOnly)} without absences.</p>
        <p className="fc-caveat">{CAVEAT} Absences the data could not see, and changes in minutes, can still matter. It is not a live injury feed: it ends with <span className="fc-nb">{smp.lastSeason}</span>.</p>
      </section>

      <p className="fc-link-row">
        <Link className="fc-textlink" href="/studies">Back to all studies</Link>
        <Link className="fc-textlink" href="/behind-the-data/availability">How this was measured</Link>
        <Link className="fc-textlink" href="/history">Does rest matter?</Link>
      </p>
    </div>
  )
}
