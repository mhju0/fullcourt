/**
 * More studies (ADR 0017, D-173): five tiles, each a question, one figure with its count, a
 * small picture and the link to the study. Drawn on the server from published figures only.
 */
import Link from "next/link"
import type { ReactNode } from "react"

import { CmpBars, PairBars, Waffle } from "@/components/studies/charts"
import { of100 } from "@/lib/night-answer"
import { defaultNbaSeason } from "@/lib/nba-season"
import type { StudiesFacts } from "@/lib/studies"


const num = (n: number) => n.toLocaleString("en-US")
const f1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1)

const Arrow = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M2 8h11M9 4l4 4-4 4" /></svg>
)

function Tile({ id, href, tint, q, big, pic, keyRow, one, n }: {
  id: string; href: string; tint: string; q: string; big: ReactNode; pic?: ReactNode; keyRow?: ReactNode; one?: ReactNode; n: ReactNode
}) {
  return (
    <li>
      <Link className={`fc-tile ${tint}`} data-study={id} href={href}>
        <span className="fc-go" aria-hidden="true"><Arrow /></span>
        <h2 className="fc-q">{q}</h2>
        <p className="fc-big">{big}</p>
        {pic}
        {keyRow ? <p className="fc-k">{keyRow}</p> : null}
        {one ? <p className="fc-one">{one}</p> : null}
        <p className="fc-n">{n}</p>
      </Link>
    </li>
  )
}

const Key = ({ cls, children }: { cls: string; children: ReactNode }) => <span><i className={cls} />{children}</span>

function ShootingTile({ facts }: { facts: StudiesFacts["shooting"] }) {
  if (!facts) {
    return <Tile id="shooting" href="/shooting" tint="t1" q="Do players shoot better with rest?" big="—" one="The player figures did not load. The study page has every player." n="Shooting by rest" />
  }
  const l = facts.last
  return (
    <Tile id="shooting" href="/shooting" tint="t1" q="Do players shoot better with rest?" big="Both ways"
      pic={<Waffle parts={[{ n: l.higher, cls: "w-rest" }, { n: l.same, cls: "w-grey" }, { n: l.lower, cls: "w-tired" }]} cols={44} size={6.5} gap={1}
        label={`${l.players} players in ${l.season}: ${l.higher} shot higher with rest, ${l.lower} lower, ${l.same} within half a point.`} />}
      keyRow={<><Key cls="w-rest">{l.higher} higher</Key><Key cls="w-tired">{l.lower} lower</Key><Key cls="w-grey">{l.same} about the same</Key></>}
      n={<><span className="fc-nb">{l.season}</span> · {l.players} players with 50+ shots in both rest groups{facts.current && facts.current.bothGroups === 0 ? <> · <span className="fc-nb">{facts.current.season}</span> not measured yet</> : null}</>} />
  )
}

function PlayoffsTile({ facts }: { facts: StudiesFacts["playoffs"] }) {
  const { long, early, base } = facts
  return (
    <Tile id="playoffs" href="/playoffs" tint="t2" q="Does the opponent's long series go with winning?"
      big={<><span data-fc-rate="" data-fc-n={long.n}>{of100(long.winPct)}</span> <small>of 100 vs</small> <span data-fc-rate="" data-fc-n={early.n}>{of100(early.winPct)}</span></>}
      pic={<PairBars scale={100}
        rows={[
          { label: `Opponent off a long series · ${long.n} series`, v: long.winPct, text: String(of100(long.winPct)), cls: "f-ink" },
          { label: `Opponent finished early · ${early.n} series`, v: early.winPct, text: String(of100(early.winPct)), cls: "f-grey" },
        ]}
        reference={{ v: base.pct, label: `${of100(base.pct)} all series` }}
        label={`Home-court teams that finished their last series early won ${of100(long.winPct)} of 100 series against an opponent off a long series (${long.n} series) and ${of100(early.winPct)} of 100 against one that also finished early (${early.n} series). All of these series: ${of100(base.pct)} of 100.`} />}
      one="Rested home-court teams, by how long the opponent's last series ran."
      n={<>{base.n} series, round 2 on · the tick is all {base.n}, <span data-fc-rate="" data-fc-n={base.n}>{of100(base.pct)} of 100</span></>} />
  )
}

function AbsencesTile({ facts }: { facts: StudiesFacts["absences"] }) {
  return (
    <Tile id="absences" href="/availability" tint="t3" q="How big is a missing star?" big={<>−{f1(facts.bestOut)} <small>points</small></>}
      pic={<CmpBars scale={3.2}
        rows={[
          { label: "Best player out", v: facts.bestOut, text: `−${f1(facts.bestOut)} pts`, cls: "f-ink" },
          { label: "Home court", v: facts.homeCourt, text: `+${f1(facts.homeCourt)} pts`, cls: "f-grey" },
          { label: "Back-to-back", v: facts.backToBack, text: `−${f1(facts.backToBack)} pts`, cls: "f-grey" },
        ]}
        label={`Points of margin: best player out −${f1(facts.bestOut)}, home court +${f1(facts.homeCourt)}, back-to-back −${f1(facts.backToBack)}. Bars start at 0.`} />}
      n={<>{num(facts.games)} games, <span className="fc-nb">{facts.first}</span> to <span className="fc-nb">{facts.last}</span></>} />
  )
}

function ShotValueTile() {
  return (
    <Tile id="shot-value" href="/shot-value" tint="t4" q="Where are shots worth the most?" big="The shot map"
      one="Every spot on the floor and what a shot there has been worth, from both models, season by season."
      n="Shot locations and points per shot" />
  )
}

function OfficiatingTile({ facts }: { facts: StudiesFacts["officiating"] }) {
  if (!facts) {
    return <Tile id="officiating" href="/officiating" tint="t5" q="What do the NBA's close-game reviews find?" big="—" one="The reviews did not load. The study page has every season." n="Last Two Minute reports" />
  }
  const total = facts.missed + facts.wrong
  const m = Math.round((facts.missed / total) * 100)
  const seasonLabel = facts.season === defaultNbaSeason() ? `${facts.season} so far` : facts.season
  return (
    <Tile id="officiating" href="/officiating" tint="t5" q="What do the NBA's close-game reviews find?"
      big={<><span data-fc-rate="" data-fc-n={total}>{m}</span> <small>of 100 errors were missed calls</small></>}
      pic={<Waffle parts={[{ n: m, cls: "w-ink" }, { n: 100 - m, cls: "w-hollow" }]} cols={25} size={9.6} gap={2.4}
        label={`Of every 100 errors in ${facts.season}, ${m} were missed calls and ${100 - m} wrong whistles.`} />}
      keyRow={<><Key cls="w-ink">missed call</Key><Key cls="w-hollow">wrong whistle</Key></>}
      n={<><span className="fc-nb">{seasonLabel}</span> · {num(total)} errors in {num(facts.games)} reviewed endings</>} />
  )
}

export function StudiesScreen({ facts }: { facts: StudiesFacts }) {
  return (
    <div className="fc-night fc-studies">
      <div className="fc-lede">
        <p className="fc-kicker">Studies · NBA research</p>
        <h1>Five things the record shows.</h1>
        <p className="fc-sub">What happened, not what caused it.</p>
      </div>
      <ul className="fc-tiles">
        <ShootingTile facts={facts.shooting} />
        <PlayoffsTile facts={facts.playoffs} />
        <AbsencesTile facts={facts.absences} />
        <ShotValueTile />
        <OfficiatingTile facts={facts.officiating} />
      </ul>
    </div>
  )
}
