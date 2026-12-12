"use client"

/**
 * Shot value (ADR 0017, change 11; D-174): where shots came from and what each spot is worth,
 * from both published models and their difference, for one season or two side by side. The
 * figures are `@/lib/shot-value`'s; this file lays them out. Ported from
 * docs/redesign/prototype/b2-strip/pages/shot-value.js, with real data in place of its sample.
 */
import Link from "next/link"
import { useMemo, useState, type ReactNode } from "react"
import useSWR from "swr"

import { MissingValue } from "@/components/nights/game-parts"
import { COURT_VIEWBOX, CourtSvg } from "@/components/shot-value/court"
import { MessageCard } from "@/components/ui/message-card"
import { usePageQuery } from "@/hooks/useSeasonUrl"
import { apiFetcher, errMsg } from "@/lib/fetcher"
import { currentDisplaySeason, NBA_SEASONS } from "@/lib/nba-season"
import {
  compareLine, FIRST_COORDINATES, headline, MAP_TOP_FEET, mapSeasons, MODEL_LABEL, pct, points, pp, queryValues, readQuery,
  scales, seasonMap, ZONES, zonePhrase, type MapModel, type Scales, type SeasonMap, type ZoneFigures, type ZoneKey,
} from "@/lib/shot-value"
import { signedNumber } from "@/lib/signed-number"
import type { ShotQualityPublication, ShotQualityResponse } from "@/types"

const num = (n: number) => n.toLocaleString("en-US")
const MODELS: MapModel[] = ["zone", "location", "diff"]
const shortDate = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" })

function useSeason(season: string | null, enabled = true, keepPreviousData = false) {
  return useSWR<ShotQualityResponse>(enabled ? `/api/shot-quality${season ? `?season=${season}` : ""}` : null, apiFetcher, { revalidateOnFocus: false, keepPreviousData })
}

const unitNote = (s: SeasonMap, model: MapModel) => !s.hasZone ? "Labels name the zones. There are no model values to show for this season."
  : model === "zone" ? "Labels are the zone average, in points a shot."
    : model === "location" ? "Labels are the location model's average for each zone, in points a shot."
      : "Labels are location model minus zone average, in percentage points of eFG%."

function summaryOf(s: SeasonMap, model: MapModel): string {
  const what = !s.hasZone ? "shot attempts only, no model estimates" : model === "zone" ? "zone average" : model === "location" ? "location model" : "difference between the models"
  const z = (k: ZoneKey) => {
    const x = s.zones[k], v = model === "zone" ? x.zone : model === "location" ? x.loc : x.diff
    return v === null || !s.hasZone ? "" : `, ${model === "diff" ? pp(v) : pct(v)}`
  }
  return `Half-court map for ${s.label}, ${what}. ${num(s.total)} attempts in ${num(s.cells.length)} one-foot squares. ` +
    ZONES.map((zz) => `${zz.label}: ${num(s.zones[zz.key].fga)} attempts${z(zz.key)}`).join(". ") + ". The same figures are in the table below the map."
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return <div className="fc-sv-card" role="group" aria-label={title}><p className="fc-sv-card-t">{title}</p>{children}</div>
}

function FigBody({ s, d, model, latest, onLatest, zone }: { s: SeasonMap; d: Scales; model: MapModel; latest: string | null; onLatest: () => void; zone: ZoneKey | null }) {
  const back = latest && s.label !== latest ? <button type="button" className="fc-btn" onClick={onLatest}><span>View the latest season, <span className="fc-nb">{latest}</span></span></button> : null
  if (s.status === "none") return <Card title={`No shot map for ${s.label}`}><p>Shot-location coordinates begin in {FIRST_COORDINATES}, so there is nothing to draw for this season.</p>{back}</Card>
  if (s.status === "unpublished") return <Card title={`${s.label} is not published yet`}><p>The {s.label} shot map has not been published, so there are no attempts or model values to show.</p>{back}</Card>
  if (model === "diff" && s.status === "partial") return <Card title="Model comparison incomplete"><p>A difference needs both models at every square. In {s.label} the location model has no estimate for some squares, so those differences read <MissingValue />. Choose Location model to see the squares it does cover.</p></Card>
  return (
    <>
      <div className="fc-court" data-zone={zone ?? undefined} role="img" aria-label={summaryOf(s, model)}><CourtSvg s={s} d={d} model={model} /></div>
      <p className="fc-court-ends"><span>{unitNote(s, model)}</span><span>Baseline at the bottom; the map stops {MAP_TOP_FEET} feet from the basket.</span></p>
    </>
  )
}

function FigNote({ s, model, latest }: { s: SeasonMap; model: MapModel; latest: string | null }) {
  if (s.status === "attempts") return <p className="fc-sv-flag">{s.label === latest ? <>No model has been published for <span className="fc-nb">{s.label}</span> yet.</> : <>No model covers <span className="fc-nb">{s.label}</span>.</>} The squares show only where shots were taken; every value is <MissingValue />.</p>
  if (s.status === "partial" && model === "location") return <p className="fc-sv-flag">Outlined squares have no location-model estimate in {s.label}.</p>
  return null
}

function Legend({ d, model, anyModel, anyAttemptsOnly, anyOutline }: { d: Scales; model: MapModel; anyModel: boolean; anyAttemptsOnly: boolean; anyOutline: boolean }) {
  const size = <p className="fc-lg-size"><span className="sz s1" />few attempts <span className="sz s2" />many attempts</p>
  const grey = anyAttemptsOnly ? <p className="fc-lg-size"><span className="sz s2 g" />Grey: shots only, no model estimate</p> : null
  const out = anyOutline ? <p className="fc-lg-size"><span className="sz s2 m" />Outlined: no estimate for this square</p> : null
  if (!anyModel) return <div className="fc-lg">{size}{grey}</div>
  if (model === "diff") {
    const t = (d.divD * 100).toFixed(1)
    return (
      <div className="fc-lg">
        <p className="fc-lg-cap">Difference in expected eFG%, location model minus zone average (percentage points)</p>
        <div className="fc-lg-bar diverge" role="img" aria-label={`Color scale from minus ${t} percentage points or lower, location model lower, through 0, models agree, to plus ${t} percentage points or higher, location model higher`} />
        <div className="fc-lg-ends three">
          <span>{signedNumber(-d.divD * 100, 1)} pp or lower<br /><small>location model lower</small></span>
          <span className="mid">0<br /><small>models agree</small></span>
          <span>{signedNumber(d.divD * 100, 1)} pp or higher<br /><small>location model higher</small></span>
        </div>
        {size}{grey}{out}
      </div>
    )
  }
  const avg = model === "zone" ? d.avgZone : d.avgLoc
  const at = avg === null ? null : Math.min(1, Math.max(0, (avg - d.lo) / (d.hi - d.lo))) * 100
  return (
    <div className="fc-lg">
      <p className="fc-lg-cap">Expected points a shot: what a league-average shooter would score from that spot. It is twice the expected eFG% in the table.</p>
      <div className="fc-lg-bar seq" role="img" aria-label={`Color scale from ${points(d.lo, 2)} points a shot or less, to ${points(d.hi, 2)} points a shot or more${avg === null ? "" : `. Tick at ${points(avg, 2)}, the average over all mapped shots`}`}>
        {at === null ? null : <i className="fc-lg-tick" style={{ left: `${at.toFixed(1)}%` }} />}
      </div>
      <div className="fc-lg-ends"><span>{points(d.lo, 2)}<br /><small>or less</small></span><span>{points(d.hi, 2)}<br /><small>or more</small></span></div>
      {avg === null ? null : <p className="fc-lg-size"><span className="tk" />Tick: {points(avg, 2)}, the average over all mapped shots</p>}
      {size}{grey}{out}
    </div>
  )
}

function Rate({ v, n, f }: { v: number | null; n: number; f: (v: number) => string }) {
  return v === null ? <MissingValue /> : <span data-fc-rate="" data-fc-n={n}>{f(v)}</span>
}

function ZoneTable({ s }: { s: SeasonMap }) {
  if (!s.cells.length) {
    return <Card title={s.label}><p>{s.status === "none" ? `No shot map before ${FIRST_COORDINATES}.` : "Not published yet."} <MissingValue /></p></Card>
  }
  const row = (name: string, where: string, x: ZoneFigures) => (
    <tr key={name}>
      <th scope="row">{name}{where ? <small>{where}</small> : null}</th>
      <td>{num(x.fga)}</td>
      <td><Rate v={x.diff} n={x.diffN} f={pp} /></td>
      <td><Rate v={x.zone} n={x.zoneN} f={pct} /></td>
      <td><Rate v={x.loc} n={x.locN} f={pct} /></td>
    </tr>
  )
  return (
    <div className="fc-stbl" role="region" tabIndex={0} aria-label={`${s.label} zone table`}>
      <table>
        <caption>{s.label}. {num(s.total)} attempts in {num(s.cells.length)} squares.{s.status === "partial" ? " Location figures use only the squares that have an estimate." : ""}</caption>
        <thead><tr><th scope="col">Zone</th><th scope="col">Attempts</th><th scope="col">Difference</th><th scope="col">Zone average, eFG%</th><th scope="col">Location model, eFG%</th></tr></thead>
        <tbody>{ZONES.map((z) => row(z.label, z.where, s.zones[z.key]))}{row("All mapped attempts", "", s.all)}</tbody>
      </table>
    </div>
  )
}

function Source({ s, pub }: { s: SeasonMap; pub: ShotQualityPublication | undefined }) {
  if (!s.cells.length || !pub) return null
  if (pub.source === "database") return <span>{s.label}: the published league shot grid.</span>
  const from = pub.source === "nba-web-snapshot" ? "NBA.com play-by-play" : "NBA Stats shot charts"
  return (
    <span>
      <span className="fc-nb">{s.label}</span> so far: {from}{pub.gameCount !== null ? `, ${num(pub.gameCount)} games` : ""}
      {pub.firstGameDate && pub.lastGameDate ? <>, <span className="fc-nb">{shortDate(pub.firstGameDate)}</span> to <span className="fc-nb">{shortDate(pub.lastGameDate)}</span></> : null}.
      {pub.droppedShotCount ? ` ${num(pub.droppedShotCount)} attempts with no location or off the map are left out.` : ""}
    </span>
  )
}

export function ShotValueScreen() {
  const { params, update } = usePageQuery()
  const seasons = useMemo(() => mapSeasons(NBA_SEASONS, currentDisplaySeason()), [])
  const q = readQuery(params, seasons)
  const A = useSeason(q.a)
  const latest = A.data?.latestPublishedSeason ?? null
  // Keep the last labelled comparison in place while its replacement is in flight.
  const B = useSeason(q.b, q.b !== null, true)
  const [show, setShow] = useState<"a" | "b">("a")
  const [zone, setZone] = useState<ZoneKey | null>(null)

  const aLabel = A.data?.season ?? q.a
  const a = useMemo(() => (A.data ? seasonMap(A.data.season, A.data.cells, latest) : null), [A.data, latest])
  const comparison = q.b && B.data && (B.data.season === q.b || (B.isLoading && !B.error && B.data.season !== aLabel))
    ? B.data : null
  const b = useMemo(() => comparison ? seasonMap(comparison.season, comparison.cells, latest) : null, [comparison, latest])
  const shown = useMemo(() => [a, b].filter((s): s is SeasonMap => s !== null), [a, b])
  const d = useMemo(() => scales(shown), [shown])

  const set = (next: Partial<{ model: MapModel; a: string | null; b: string | null }>) => {
    const v = { model: q.model, a: q.a, b: q.b, ...next }
    if (v.b === v.a) v.b = null
    if (!v.b) setShow("a")
    update(queryValues(v))
  }

  if (!a) {
    if (A.error) {
      return (
        <div className="fc-night fc-shotvalue">
          <div className="fc-lede"><h1>Shot value</h1></div>
          <div className="fc-msg"><MessageCard tone="error" title="The shot map did not load" body={errMsg(A.error)}
            action={<button type="button" className="fc-btn" onClick={() => A.mutate()} disabled={A.isValidating}>{A.isValidating ? "Trying again" : "Try again"}</button>} /></div>
        </div>
      )
    }
    return (
      <div className="fc-night fc-shotvalue" aria-busy="true">
        <div className="fc-lede"><h1>Shot value</h1><p className="fc-sub">Loading the {aLabel ?? "latest"} shot map.</p></div>
        <div className="fc-skel fc-skel-court" aria-hidden="true" style={{ aspectRatio: COURT_VIEWBOX.split(" ").slice(2).join(" / ") }} />
      </div>
    )
  }

  const readings = (["zone", "location", "diff"] as const).map(key => ({
    key, copy: headline(a, key, latest),
  }))
  const model = q.model
  const cmp = q.b !== null
  const visibleSide = b ? show : "a"
  const anyModel = shown.some((s) => s.hasZone && (model !== "diff" || s.status === "full") && (model !== "location" || s.hasLoc))
  const anyAttemptsOnly = shown.some((s) => s.cells.length > 0 && !s.hasZone)
  const anyOutline = model === "location" && shown.some((s) => s.status === "partial")
  const intro = !shown.some((s) => s.cells.length) ? "There is no map to draw for the season you picked."
    : `${
      !shown.some((s) => s.hasZone) ? " There are no model values for this season, so the squares are grey."
        : model === "zone" ? " Color is the zone average: every square in a zone gets that zone's one value."
          : model === "location" ? " Color is the location model's estimate for that exact spot, so squares inside one zone can differ."
            : " Color shows where the two models disagree: pink where the location model rates a spot higher, blue where it rates it lower, pale where they agree."}${b ? " Both seasons use the same color scale, so the same shade represents the same range in each." : ""}`
  const zoneLine = (s: SeasonMap, k: ZoneKey) => {
    const x = s.zones[k]
    return `${s.label}: ${num(x.fga)} attempts. ${s.hasZone && x.zone !== null ? `Zone average ${pct(x.zone)}.` : "No model estimate yet."}${s.hasLoc && x.loc !== null && x.diff !== null ? ` Location model ${pct(x.loc)}, a difference of ${pp(x.diff)}.` : s.hasZone ? " Location model: no estimate." : ""}`
  }
  const readout = zone
    ? (() => { const z = ZONES.find((x) => x.key === zone)!; return `${z.label} (${z.where}). ` + shown.filter((s) => s.cells.length).map((s) => zoneLine(s, zone)).join(" ") })()
    : "Pick a zone to see its attempts and what each model says about it."
  const ranked = a.hasZone ? ZONES.filter((z) => a.zones[z.key].zone !== null).sort((p, r) => a.zones[r.key].zone! - a.zones[p.key].zone!) : []
  const goLatest = () => latest && set({ a: latest, b: null })

  const fig = (s: SeasonMap, side: "a" | "b") => (
    <figure className="fc-sv-fig" data-side={side} key={side}>
      <figcaption><strong>{cmp ? `${side.toUpperCase()} · ` : ""}<span className="fc-nb">{s.label}</span></strong><span className="n">{s.cells.length ? `n = ${num(s.total)} attempts, ${num(s.cells.length)} squares` : "n = —"}</span></figcaption>
      <FigBody s={s} d={d} model={model} latest={latest} onLatest={goLatest} zone={zone} />
      <FigNote s={s} model={model} latest={latest} />
    </figure>
  )

  return (
    <div className="fc-night fc-shotvalue">
      <div className="fc-lede">
        <p className="fc-kicker">Shot value · {a.label}</p>
        <div className="fc-model-headings">
          {readings.map(({ key, copy }) => (
            <div key={key} aria-hidden={key !== model}>
              {key === model ? <h1>{copy[0]}</h1> : <div className="fc-head-measure">{copy[0]}</div>}
              <p className="fc-sub">{copy[1]}</p>
            </div>
          ))}
        </div>
      </div>
      {q.note ? <p className="fc-callout" role="status">{q.note}</p> : null}

      <section aria-labelledby="sv-c" className="fc-panel fc-sv-ctl-wrap">
        <h2 id="sv-c" className="fc-vh">Choose what the map shows</h2>
        <div className="fc-sv-ctl">
          <div className="fc-ctl">
            <span className="fc-ctl-l" id="sv-model-l">Model</span>
            <div className="fc-sv-seg" role="group" aria-labelledby="sv-model-l">
              {MODELS.map((m) => <button key={m} type="button" aria-pressed={model === m} onClick={() => set({ model: m })}>{MODEL_LABEL[m]}</button>)}
            </div>
          </div>
          <div className="fc-ctl">
            <label className="fc-ctl-l" htmlFor="sv-a">Season</label>
            <select id="sv-a" value={a.label} onChange={(e) => set({ a: e.target.value === latest ? null : e.target.value })}>
              {seasons.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div className="fc-ctl">
            <label className="fc-ctl-l" htmlFor="sv-b">Compare with</label>
            <select id="sv-b" value={q.b ?? "none"} onChange={(e) => set({ b: e.target.value === "none" ? null : e.target.value })}>
              <option value="none">None</option>
              {seasons.filter((y) => y !== a.label).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>
      </section>

      <section className="fc-panel" aria-labelledby="sv-h">
        <h2 id="sv-h">The floor, square by square</h2>
        <p>Each square covers one square foot. Larger squares mean more shots. The basket is at the bottom.</p>
        {cmp && <div className="fc-sv-cmp" role="status">
          {b && b.label !== q.b && <span>Loading {q.b}. The maps still compare {a.label} with {b.label}.</span>}
          {b ? <span aria-hidden={b.label !== q.b}>{compareLine(a, b)}</span>
            : B.error ? <span>The {q.b} map did not load. {errMsg(B.error)}{" "}
              <button type="button" className="fc-textlink" disabled={B.isValidating} onClick={() => B.mutate()}>
                {B.isValidating ? "Trying again" : "Retry comparison"}
              </button>
            </span>
            : <span>Loading the {q.b} comparison.</span>}
        </div>}
        {cmp ? (
          <div className="fc-sv-seg fc-cmp-toggle" role="group" aria-label="Which season to show">
            <button type="button" aria-pressed={visibleSide === "a"} onClick={() => setShow("a")}>A · {a.label}</button>
            <button type="button" aria-pressed={visibleSide === "b"} disabled={!b} onClick={() => setShow("b")}>B · {b?.label ?? q.b}</button>
          </div>
        ) : null}
        <div className={`fc-sv-main ${cmp ? "compare" : "single"}`}>
          <div className="fc-sv-figs" data-show={visibleSide}>
            {fig(a, "a")}
            {b ? fig(b, "b") : null}
          </div>
          <div className="fc-sv-aside">
            <p className="fc-note">{intro}</p>
            {shown.some((s) => s.cells.length) ? <Legend d={d} model={model} anyModel={anyModel} anyAttemptsOnly={anyAttemptsOnly} anyOutline={anyOutline} /> : null}
            {shown.some((s) => s.cells.length) ? (
              <>
                <p className="fc-note fc-sv-pick" id="sv-zone-l">Look closer at one part of the floor:</p>
                <div className="fc-chips" role="group" aria-labelledby="sv-zone-l">
                  {ZONES.map((z) => <button key={z.key} type="button" className="fc-chip" aria-pressed={zone === z.key} onClick={() => setZone(zone === z.key ? null : z.key)}>{z.label}</button>)}
                </div>
                <p className="fc-readout" role="status" aria-live="polite">{readout}</p>
              </>
            ) : null}
          </div>
        </div>
        <p className="fc-note fc-src">
          <Source s={a} pub={A.data?.meta.publication} />
          {b ? <> <Source s={b} pub={B.data?.meta.publication} /></> : null}
        </p>
      </section>

      <section className="fc-panel" aria-labelledby="sv-t">
        <h2 id="sv-t">The same maps as a table</h2>
        <p>
          {a.hasZone && ranked.length
            ? <>The same maps, zone by zone. In <span className="fc-nb">{a.label}</span>, {zonePhrase(ranked[0].key)} come first at {pct(a.zones[ranked[0].key].zone!)} and {zonePhrase(ranked[ranked.length - 1].key)} come last at {pct(a.zones[ranked[ranked.length - 1].key].zone!)}, on the zone average.</>
            : "Attempts by zone. Model values stay blank where no model covers the season, so a missing value never reads as zero."}
        </p>
        {shown.map((s) => <ZoneTable key={s.label} s={s} />)}
        <details className="fc-more">
          <summary>What the two models are</summary>
          <div>
            <p>Both models give a spot&apos;s expected eFG%: the share of shots expected to go in, with a made three counted as one and a half makes. Both use the same shot locations.</p>
            <p>The zone average gives every square in a zone that zone&apos;s average. The location model uses court coordinates to estimate differences within a zone, so squares near a zone&apos;s border can differ from its average. Neither sees the defender, the shot clock or who took the shot.</p>
            <p>The difference is the location model minus the zone average, in percentage points (pp). A difference alone does not establish which estimate is better.</p>
          </div>
        </details>
        <p className="fc-caveat">This is where shots came from and what the models expect them to be worth. It does not say who should take them. This shows what happened, not what caused it.</p>
      </section>

      <p className="fc-link-row">
        <Link className="fc-textlink" href="/behind-the-data/shot-value">How shot value is measured</Link>
        <Link className="fc-textlink" href="/studies">Back to all studies</Link>
      </p>
    </div>
  )
}
