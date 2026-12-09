/**
 * The half court for Shot value (css/shot-value.css, data/shot-value.js `court`): real NBA
 * geometry in feet, basket at (0, 0), baseline at the bottom, the picture stopping `top` feet
 * above the basket. Squares are sized by attempts and coloured by the chosen model; zone labels
 * hang inside the wide zones and below the baseline for the narrow ones.
 */
import type { MapModel, Scales, SeasonMap, ZoneKey } from "@/lib/shot-value"
import { MAP_TOP_FEET, ZONES, points } from "@/lib/shot-value"
import { signedNumber } from "@/lib/signed-number"

const G = { width: 50, hoopFromBaseline: 5.25, backboardFromBaseline: 4, backboardWidth: 6, rimRadius: 0.75, threeRadius: 23.75, cornerX: 22, laneWidth: 16, laneLength: 19, ftRadius: 6, raRadius: 4 }
const f = (n: number) => (Math.round(n * 1000) / 1000).toString()
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

const TOP = MAP_TOP_FEET
const sy = (y: number) => TOP - y
const BASE = sy(-G.hoopFromBaseline)
const STRIP = 7.4
export const COURT_VIEWBOX = `-25.4 -0.3 50.8 ${f(BASE + STRIP + 0.6)}`

function lines() {
  const hw = G.width / 2, lw = G.laneWidth / 2, ra = G.raRadius, R = G.threeRadius, cx = G.cornerX
  const ft = sy(G.laneLength - G.hoopFromBaseline), bk = sy(-(G.hoopFromBaseline - G.backboardFromBaseline))
  const br = sy(Math.sqrt(R * R - cx * cx)), h = sy(0)
  return {
    solid: [
      `M${-hw} 0V${f(BASE)}H${hw}V0`,
      `M${-lw} ${f(BASE)}V${f(ft)}H${lw}V${f(BASE)}`,
      `M${-G.ftRadius} ${f(ft)}A${G.ftRadius} ${G.ftRadius} 0 0 1 ${G.ftRadius} ${f(ft)}`,
      `M${-ra} ${f(bk)}V${f(h)}A${ra} ${ra} 0 0 1 ${ra} ${f(h)}V${f(bk)}`,
      `M${-G.backboardWidth / 2} ${f(bk)}H${G.backboardWidth / 2}M0 ${f(bk)}V${f(h + G.rimRadius)}`,
      `M${-cx} ${f(BASE)}V${f(br)}A${R} ${R} 0 0 1 ${cx} ${f(br)}V${f(BASE)}`,
    ],
    dash: `M${-G.ftRadius} ${f(ft)}A${G.ftRadius} ${G.ftRadius} 0 0 0 ${G.ftRadius} ${f(ft)}`,
    rim: { cx: 0, cy: h, r: G.rimRadius },
  }
}
const LINES = lines()

function zoneValue(s: SeasonMap, k: ZoneKey, model: MapModel): number | null | undefined {
  if (!s.hasZone) return null
  const z = s.zones[k]
  const v = model === "zone" ? z.zone : model === "location" ? z.loc : z.diff
  return v === null ? undefined : v
}

/** One label per zone: the value above the name. The zone with the largest value is set in a pill. */
function Labels({ s, model }: { s: SeasonMap; model: MapModel }) {
  const text = (k: ZoneKey) => {
    const v = zoneValue(s, k, model)
    return v === null ? "" : v === undefined ? "—" : model === "diff" ? signedNumber(v * 100, 1) : points(v)
  }
  let top: ZoneKey | null = null, topV = -1
  for (const z of ZONES) {
    const v = zoneValue(s, z.key, model)
    if (v !== null && v !== undefined) { const m = model === "diff" ? Math.abs(v) : v; if (m > topV) { topV = m; top = z.key } }
  }
  const stripV = BASE + 4.4
  const lab = (k: ZoneKey, name: string, x: number, vy: number, anchor: "start" | "middle" | "end") => {
    const t = text(k), hi = k === top && t !== ""
    const w = Math.max(3.4, t.length * 1.5 + 1.4)
    const px = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w + 0.7 : x - 0.7
    return (
      <g key={`${k}${x}`} className={`ct-lab${hi ? " hi" : ""}`} data-zone={k}>
        {hi ? <rect className="pill" x={f(px)} y={f(vy - 1.95)} width={f(w)} height="2.6" rx="0.7" /> : null}
        {t ? <text className="ct-v" x={x} y={f(vy)} textAnchor={anchor}>{t}</text> : null}
        <text className="ct-n" x={x} y={f(t ? vy + 2.3 : vy + 1.1)} textAnchor={anchor}>{name}</text>
      </g>
    )
  }
  const lead = (x: number, y: number) => (
    <g key={`ld${x}`}>
      <path className="ct-ld" d={`M${x} ${f(y)}V${f(BASE + 2.2)}`} />
      <circle className="ct-dot2" cx={x} cy={f(y)} r="0.55" />
    </g>
  )
  const midY = sy(5.2) - 0.25, arcY = sy(29) - 0.25
  return (
    <>
      {lab("mid", "Mid-range", -15, midY, "middle")}
      {lab("mid", "Mid-range", 15, midY, "middle")}
      {lab("arc", "Threes above the break", 0, arcY, "middle")}
      {lead(-23.5, sy(3))}{lab("corner", "Corner 3", -24.6, stripV, "start")}
      {lead(23.5, sy(3))}{lab("corner", "Corner 3", 24.6, stripV, "end")}
      {lead(-6.2, sy(6.5))}{lab("paint", "Paint", -6.2, stripV, "middle")}
      {lead(3.5, sy(0.5))}{lab("rim", "At the rim", 5.5, stripV, "middle")}
    </>
  )
}

/** The squares, the lines and the labels. Hidden from assistive technology: the figure's label and the table carry it. */
export function CourtSvg({ s, d, model }: { s: SeasonMap; d: Scales; model: MapModel }) {
  return (
    <svg viewBox={COURT_VIEWBOX} aria-hidden="true" focusable="false">
      {s.cells.filter((c) => c.y <= TOP - 0.5).map((c) => {
        const side = 0.62 + 0.38 * Math.sqrt(Math.min(1, c.fga / d.scaleFga))
        const val = model === "zone" ? c.zoneEfg : model === "location" ? c.locEfg : c.locEfg !== null && c.zoneEfg !== null ? c.locEfg - c.zoneEfg : null
        let cls: string, op: number | null
        if (!s.hasZone) { cls = "sv-g"; op = 0.55 }
        else if (val === null) { cls = "sv-m"; op = null }
        else if (model === "diff") {
          const u = clamp(val / d.divD, -1, 1)
          if (Math.abs(u) < 0.03) { cls = "sv-g"; op = 0.45 } else { cls = u > 0 ? "sv-t" : "sv-r"; op = 0.62 + 0.38 * Math.abs(u) }
        } else { cls = "sv-r"; op = 0.14 + 0.86 * clamp((val - d.lo) / (d.hi - d.lo), 0, 1) }
        return (
          <rect key={`${c.cellX}:${c.cellY}`} className={`ct-cell ${cls}`} data-zone={c.zone}
            x={f(c.x - side / 2)} y={f(sy(c.y) - side / 2)} width={f(side)} height={f(side)}
            style={op === null ? undefined : { fillOpacity: op.toFixed(2) }} />
        )
      })}
      <g className="ct-lines">
        {LINES.solid.map((p) => <path key={p} d={p} />)}
        <path className="dash" d={LINES.dash} />
        <circle cx={LINES.rim.cx} cy={f(LINES.rim.cy)} r={LINES.rim.r} />
      </g>
      <Labels s={s} model={model} />
    </svg>
  )
}
