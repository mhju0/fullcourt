/**
 * Shot value (ADR 0017, change 11; D-174): what one season's shot map holds, zone by zone, for
 * both published models and their difference. Pure, so every figure on the page is tested
 * here. Ported from the prototype (docs/redesign/prototype/b2-strip/pages/shot-value.js) onto
 * the real `/api/shot-quality` grid: "Zone average" is baseline-zone-v1, "Location model" is
 * gbm-v1, a cell is a one-foot square with its centre at (cellX + 0.5, cellY + 0.5) feet from
 * the basket.
 */
import { signedNumber } from "@/lib/signed-number"
import type { ShotQualityCell } from "@/types"

export type ZoneKey = "rim" | "paint" | "mid" | "corner" | "arc"
export type MapModel = "zone" | "location" | "diff"
export type SeasonStatus = "none" | "unpublished" | "attempts" | "partial" | "full"

export const ZONES: readonly { key: ZoneKey; label: string; where: string }[] = [
  { key: "rim", label: "At the rim", where: "within 4 feet of the basket" },
  { key: "paint", label: "In the paint", where: "inside the lane, outside the rim area" },
  { key: "mid", label: "Mid-range", where: "inside the three-point line, outside the lane" },
  { key: "corner", label: "Corner threes", where: "beyond the line, below the foul-line corners" },
  { key: "arc", label: "Threes above the break", where: "beyond the arc, up top and on the wings" },
]

export const MODEL_LABEL: Record<MapModel, string> = { zone: "Zone average", location: "Location model", diff: "Difference" }

/** Shot coordinates begin in 1996-97. */
export const FIRST_COORDINATES = "1996-97"
/** The map stops this many feet above the basket; every attempt still counts in the table. */
export const MAP_TOP_FEET = 34
/** A square needs this many attempts before its model difference is quoted in words. */
export const QUOTE_ATTEMPTS = 20

const PHRASE: Record<ZoneKey, string> = { rim: "shots at the rim", paint: "shots in the paint", mid: "mid-range shots", corner: "corner threes", arc: "threes above the break" }
const PLACE: Record<ZoneKey, string> = { rim: "at the rim", paint: "in the paint", mid: "in mid-range", corner: "in the corners", arc: "on threes above the break" }

const SOURCE_ZONE: Record<string, ZoneKey> = {
  "Restricted Area": "rim",
  "In The Paint (Non-RA)": "paint",
  "Mid-Range": "mid",
  "Left Corner 3": "corner",
  "Right Corner 3": "corner",
  "Above the Break 3": "arc",
  Backcourt: "arc",
}

/** The source's zone when it has one; otherwise the square's centre decides, as the prototype draws it. */
export function zoneOf(cell: Pick<ShotQualityCell, "cellX" | "cellY" | "zoneBasic">): ZoneKey {
  const named = cell.zoneBasic ? SOURCE_ZONE[cell.zoneBasic] : undefined
  if (named) return named
  const x = cell.cellX + 0.5, y = cell.cellY + 0.5, r = Math.hypot(x, y)
  if (r < 4) return "rim"
  if (Math.abs(x) >= 22 && y < 9) return "corner"
  if (r > 23.75) return "arc"
  if (Math.abs(x) <= 8 && y <= 13.75) return "paint"
  return "mid"
}

export interface SvCell { cellX: number; cellY: number; x: number; y: number; zone: ZoneKey; fga: number; zoneEfg: number | null; locEfg: number | null }
/** Each rate with the attempts behind it: in a partial season the location model covers fewer squares than the zone average. */
export interface ZoneFigures { fga: number; zone: number | null; loc: number | null; diff: number | null; zoneN: number; locN: number; diffN: number }
export interface SeasonMap {
  label: string
  status: SeasonStatus
  cells: SvCell[]
  total: number
  zones: Record<ZoneKey, ZoneFigures>
  all: ZoneFigures
  /** Some square has a zone average. */
  hasZone: boolean
  /** Some square has a location-model estimate. */
  hasLoc: boolean
}

const sum = <T,>(a: readonly T[], f: (t: T) => number) => a.reduce((t, c) => t + f(c), 0)

/** Attempt-weighted mean of `pick` over the squares that have it. */
function weightedN(cells: readonly SvCell[], pick: (c: SvCell) => number | null): { v: number | null; n: number } {
  let w = 0, t = 0
  for (const c of cells) { const v = pick(c); if (v !== null) { w += c.fga; t += c.fga * v } }
  return { v: w ? t / w : null, n: w }
}
const weighted = (cells: readonly SvCell[], pick: (c: SvCell) => number | null) => weightedN(cells, pick).v

function figures(cells: readonly SvCell[]): ZoneFigures {
  const zone = weightedN(cells, (c) => c.zoneEfg), loc = weightedN(cells, (c) => c.locEfg)
  const diff = weightedN(cells, (c) => (c.locEfg !== null && c.zoneEfg !== null ? c.locEfg - c.zoneEfg : null))
  return { fga: sum(cells, (c) => c.fga), zone: zone.v, loc: loc.v, diff: diff.v, zoneN: zone.n, locN: loc.n, diffN: diff.n }
}

/**
 * One season's map. `cells` null means the season has not loaded or has no grid; `latest` is
 * the newest published season, so a later one reads "not published yet" rather than "no map".
 */
export function seasonMap(label: string, cells: readonly ShotQualityCell[] | null, latest: string | null): SeasonMap {
  const out: SvCell[] = (cells ?? []).map((c) => ({
    cellX: c.cellX, cellY: c.cellY, x: c.cellX + 0.5, y: c.cellY + 0.5, zone: zoneOf(c), fga: c.fga,
    zoneEfg: c.baseline?.expectedEfg ?? null, locEfg: c.gbm?.expectedEfg ?? null,
  }))
  const hasZone = out.some((c) => c.zoneEfg !== null), hasLoc = out.some((c) => c.locEfg !== null)
  const status: SeasonStatus = !out.length ? (latest !== null && label > latest ? "unpublished" : "none")
    : !hasZone && !hasLoc ? "attempts"
      : out.every((c) => c.zoneEfg !== null && c.locEfg !== null) ? "full" : "partial"
  const zones = Object.fromEntries(ZONES.map((z) => [z.key, figures(out.filter((c) => c.zone === z.key))])) as Record<ZoneKey, ZoneFigures>
  return { label, status, cells: out, total: sum(out, (c) => c.fga), zones, all: figures(out), hasZone, hasLoc }
}

/** The prototype's quantile: the nearest rank, no interpolation. */
export function quantile(values: readonly number[], p: number): number {
  if (!values.length) return 0
  const s = [...values].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))]
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export interface Scales { lo: number; hi: number; scaleFga: number; divD: number; avgZone: number | null; avgLoc: number | null }

/** One colour scale for every season shown, so the same shade means the same value on both maps. */
export function scales(shown: readonly SeasonMap[]): Scales {
  const all = shown.flatMap((s) => s.cells)
  const vals: number[] = []
  for (const c of all) { if (c.zoneEfg !== null) vals.push(c.zoneEfg); if (c.locEfg !== null) vals.push(c.locEfg) }
  const fgas = all.map((c) => c.fga), thr = Math.max(QUOTE_ATTEMPTS, quantile(fgas, 0.4)), diffs: number[] = []
  for (const c of all) if (c.locEfg !== null && c.zoneEfg !== null && c.fga >= thr) diffs.push(Math.abs(c.locEfg - c.zoneEfg))
  const lo = quantile(vals, 0.05), hi = Math.max(quantile(vals, 0.95), lo + 1e-3)
  return {
    lo, hi, scaleFga: Math.max(1, quantile(fgas, 0.95)), divD: clamp(quantile(diffs, 0.9), 0.03, 0.15),
    avgZone: weighted(all, (c) => c.zoneEfg), avgLoc: weighted(all, (c) => c.locEfg),
  }
}

/** eFG% as a percentage, one decimal. */
export const pct = (v: number) => `${(v * 100).toFixed(1)}%`
/** Points a shot: twice the expected eFG%. */
export const points = (v: number, digits = 1) => (v * 2).toFixed(digits)
/** A model difference in percentage points of eFG%, through the site's one signed formatter. */
export const pp = (v: number) => `${signedNumber(v * 100, 1)} pp`
const num = (n: number) => n.toLocaleString("en-US")
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The answer line and the line under it, for season A in one model. */
export function headline(A: SeasonMap, model: MapModel, latest: string | null): [string, string] {
  const a = A.label
  if (A.status === "unpublished") return [`The ${a} shot map has not been published yet.`, `Pick an earlier season. Shot maps run from ${FIRST_COORDINATES}${latest ? ` to ${latest}` : ""}.`]
  if (A.status === "none") return [`There is no shot map for ${a}.`, `Shot locations begin in ${FIRST_COORDINATES}.`]
  if (A.status === "attempts" && a === latest) return [`Shot locations for ${a} are in, but what each spot is worth is not ready yet.`, `${num(A.total)} attempts are mapped so far. Model values show as — until a model is published for this season.`]
  if (A.status === "attempts") return [`${a} shows where shots were taken, but no model puts a value on each spot.`, `${num(A.total)} attempts are mapped. Every value for ${a} shows as — (not measured).`]
  const n = `${num(A.total)} attempts from ${a}, in one-foot squares.`
  if (model === "zone") {
    const ranked = ZONES.filter((z) => A.zones[z.key].zone !== null).sort((p, q) => A.zones[q.key].zone! - A.zones[p.key].zone!)
    if (!ranked.length) return [`${a} has no zone average, so its zones cannot be ranked.`, n]
    const top = ranked[0], low = ranked[ranked.length - 1]
    return [`${cap(PHRASE[top.key])} are worth the most: about ${points(A.zones[top.key].zone!)} points a shot.`, `${cap(PHRASE[low.key])} are worth the least, about ${points(A.zones[low.key].zone!)}. ${n}`]
  }
  if (model === "location") {
    const rim = A.cells.filter((c) => c.zone === "rim" && c.locEfg !== null && c.fga >= QUOTE_ATTEMPTS)
    if (!rim.length || A.zones.rim.zone === null) return [`The location model has no estimate at the rim for ${a}.`, n]
    const lo = Math.min(...rim.map((c) => c.locEfg!)), hi = Math.max(...rim.map((c) => c.locEfg!))
    return [`The location model rates squares at the rim from ${points(lo)} to ${points(hi)} points a shot, where the zone average gives one figure, ${points(A.zones.rim.zone)}.`,
      `${n} Squares with fewer than ${QUOTE_ATTEMPTS} attempts are left out of that range.${A.status === "partial" ? " It has no estimate for some squares." : ""}`]
  }
  if (A.status === "partial") return [`The two models cannot be fully compared for ${a}.`, `The location model has no estimate for some squares, so a full difference is — (not measured). ${n}`]
  // The zone average of the difference, not one square: a single thin square can differ by 30 points.
  let best: { dd: number; zone: ZoneKey } | null = null
  for (const z of ZONES) {
    const dd = A.zones[z.key].diff
    if (dd !== null && (!best || Math.abs(dd) > Math.abs(best.dd))) best = { dd, zone: z.key }
  }
  if (!best || Math.abs(best.dd) < 0.0005) return [`The two models agree in every zone in ${a}.`, n]
  return [`The two models differ most ${PLACE[best.zone]}, by ${Math.abs(best.dd * 100).toFixed(1)} percentage points on average.`,
    `There the location model rates shots ${best.dd > 0 ? "higher" : "lower"} than the zone average. A difference alone does not say which model is better. ${n}`]
}

/** One sentence comparing two seasons: the share of threes and the zone average over all attempts. */
export function compareLine(A: SeasonMap, B: SeasonMap | null): string {
  if (!B) return ""
  if (!A.cells.length || !B.cells.length) return `${A.cells.length ? B.label : A.label} has no map, so there is nothing to compare.`
  const three = (s: SeasonMap) => Math.round(((s.zones.corner.fga + s.zones.arc.fga) / s.total) * 100)
  const t = `${three(A)}% of attempts in ${A.label} were threes, against ${three(B)}% in ${B.label}`
  const mA = A.all.zone, mB = B.all.zone
  if (mA === null || mB === null) return `${t}. At least one of the two has no model yet, so its values are — (not measured).`
  const same = pct(mA) === pct(mB)
  return `${t}. The zone average across all attempts is ${pct(mA)} against ${pct(mB)}, ${same ? "the same" : `higher in ${mA > mB ? A.label : B.label}`}.`
}

/** "shots at the rim", "corner threes": a zone as the subject of a sentence. */
export const zonePhrase = (k: ZoneKey) => PHRASE[k]

/** Where every season of the map stands, for the picker: the first with coordinates to the newest listed. */
export function mapSeasons(all: readonly string[], newest: string): string[] {
  return all.filter((s) => s >= FIRST_COORDINATES && s <= newest).sort().reverse()
}

export interface MapQuery { model: MapModel; a: string | null; b: string | null; note: string | null }

/**
 * Reads the page's URL, old Shot quality links included: `season` is season A, `mode=diff` the
 * difference, `model=gbm-v1` (with `mode=value` or none) the location model. Unknown seasons
 * fall back to the latest with a note.
 */
export function readQuery(params: URLSearchParams, seasons: readonly string[]): MapQuery {
  const m = params.get("model"), mode = params.get("mode")
  const model: MapModel = m === "location" || m === "gbm-v1" ? "location" : m === "diff" || mode === "diff" ? "diff" : "zone"
  const rawA = params.get("a") ?? params.get("season")
  const a = rawA && seasons.includes(rawA) ? rawA : null
  const rawB = params.get("b")
  const b = rawB && rawB !== a && seasons.includes(rawB) ? rawB : null
  const note = rawA && !a ? `${rawA} is not on this map. Showing the latest season.` : null
  return { model, a, b, note }
}

/** The URL values for a view: defaults drop out, old keys are cleared. */
export function queryValues(q: { model: MapModel; a: string | null; b: string | null }): Record<string, string | null> {
  return { model: q.model === "zone" ? null : q.model, a: q.a, b: q.b, season: null, mode: null, compare: null }
}
