/**
 * The study pictures (ADR 0017): a season strip, counts as squares, bars from zero and the
 * histogram of gaps against luck. Plain SVG with no state, so the server can draw them; ported
 * from the prototype's study helpers. Classes live in `src/app/nights.css` under "Studies".
 */
import type { ReactNode } from "react"

import type { Kind } from "@/lib/shooting"

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export interface StripItem { label: string; v: number | null; kind: Kind | "plain" }

/** One mark per season on a line through 0: a stem and a triangle up or down, a dot, a hollow small sample, or a dashed gap. */
export function SeasonStrip({ items, min, max, ticks, fmt, now, label, axisNote }: {
  items: readonly StripItem[]
  min: number
  max: number
  ticks: readonly number[]
  fmt: (v: number) => string
  /** Index of the season ringed as the latest. */
  now?: number
  /** The whole picture in words; the marks themselves are hidden from assistive technology. */
  label: string
  axisNote?: string
}) {
  const n = items.length
  const step = clamp(Math.floor(340 / n), 10, 32)
  const r = clamp(step * 0.3, 2.4, 5)
  const used = n * step
  const W = n <= 10 ? 340 : used
  const H = 104, pad = 11
  const y = (v: number) => pad + ((max - v) / (max - min)) * (H - 2 * pad)
  const zero = y(0)
  const cx = (i: number) => i * step + step / 2
  const marks: ReactNode[] = []
  items.forEach((it, i) => {
    const x = cx(i)
    if (it.kind === "none" || it.v === null) {
      marks.push(<path key={i} className="fc-sx-none" d={`M${x} ${zero - r} v${r * 2}`} />)
      return
    }
    const yy = y(clamp(it.v, min, max))
    if (it.kind === "thin") marks.push(<circle key={i} className="fc-sx-thin" cx={x} cy={yy} r={r * 0.85} />)
    else if (it.kind === "flat") marks.push(<circle key={i} className="fc-sx-flat" cx={x} cy={yy} r={r * 0.75} />)
    else if (it.kind === "plain") marks.push(<g key={i}><line className="fc-sx-stem plain" x1={x} y1={zero} x2={x} y2={yy} /><circle className="fc-sx-dot" cx={x} cy={yy} r={r * 0.8} /></g>)
    else {
      const up = it.kind === "up", t = r * 1.1
      marks.push(
        <g key={i}>
          <line className={`fc-sx-stem ${it.kind}`} x1={x} y1={zero} x2={x} y2={yy} />
          <path className={`fc-sx-tri ${it.kind}`} d={up
            ? `M${x} ${yy - t} ${x + t} ${yy + t * 0.8} ${x - t} ${yy + t * 0.8}z`
            : `M${x - t} ${yy - t * 0.8} ${x + t} ${yy - t * 0.8} ${x} ${yy + t}z`} />
        </g>,
      )
    }
  })
  const ring = now !== undefined && items[now]
    ? <circle className="fc-sx-ring" cx={cx(now)} cy={items[now].v !== null && items[now].kind !== "none" ? y(clamp(items[now].v!, min, max)) : zero} r={r * 2} />
    : null
  return (
    <div className="fc-sx">
      <div className="fc-sx-y" aria-hidden="true">
        {ticks.map((t) => <span key={t} style={{ top: `${(y(t) / H) * 100}%` }}>{fmt(t)}</span>)}
      </div>
      <div className="fc-sx-plot" role="img" aria-label={label}>
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
          {ticks.filter((t) => t !== 0).map((t) => <line key={t} className="fc-sx-grid" x1={0} y1={y(t)} x2={W} y2={y(t)} />)}
          <line className="fc-sx-zero" x1={0} y1={zero} x2={W} y2={zero} />
          {marks}
          {ring}
        </svg>
      </div>
      <div className="fc-sx-x" aria-hidden="true" style={used < W ? { width: `${((used / W) * 100).toFixed(1)}%`, minWidth: "min(9rem, 100%)", maxWidth: "100%" } : undefined}>
        <span className="fc-nb">{items[0]?.label}</span>
        <span>{axisNote ?? ""}</span>
        {n > 1 ? <span className="fc-nb">{items[n - 1].label}</span> : null}
      </div>
    </div>
  )
}

/**
 * The strip's key, naming only the marks it draws. `flat` names the middle mark: "Level" or
 * "About the same". A strip of plain dots names them with `dot` and leaves out the arrows.
 */
export function StripKey({ up, down, flat, dot, split, thin = "Small sample (under 50 shots in a group)", items, latest = true, latestLabel = "Latest season" }: {
  up?: string; down?: string; flat?: string; dot?: string; thin?: string
  split?: readonly [string, string];
  items: readonly StripItem[]; latest?: boolean; latestLabel?: string
}) {
  const has = (k: StripItem["kind"]) => items.some((i) => i.kind === k)
  return (
    <ul className="fc-skey" aria-label="Key">
      {split?.map((label, i) => <li key={label}><svg viewBox="0 0 16 16" aria-hidden="true"><rect className={i === 0 ? "w-ink" : "w-hollow"} x="3" y="2" width="10" height="12" rx="1.5" /></svg>{label}</li>)}
      {dot ? <li><svg viewBox="0 0 16 16" aria-hidden="true"><circle className="k-dot" cx="8" cy="8" r="3.5" /></svg>{dot}</li> : null}
      {up ? <li><svg viewBox="0 0 16 16" aria-hidden="true"><path className="k-up" d="M8 2 14 13H2z" /></svg>{up}</li> : null}
      {down ? <li><svg viewBox="0 0 16 16" aria-hidden="true"><path className="k-down" d="M2 3h12L8 14z" /></svg>{down}</li> : null}
      {flat ? <li><svg viewBox="0 0 16 16" aria-hidden="true"><circle className="k-flat" cx="8" cy="8" r="3.5" /></svg>{flat}</li> : null}
      {has("thin") ? <li><svg viewBox="0 0 16 16" aria-hidden="true"><circle className="k-thin" cx="8" cy="8" r="4" /></svg>{thin}</li> : null}
      {has("none") ? <li><svg viewBox="0 0 16 16" aria-hidden="true"><path className="k-none" d="M8 3v10" /></svg>Not measured</li> : null}
      {latest ? <li><svg viewBox="0 0 16 16" aria-hidden="true"><circle className="k-ring" cx="8" cy="8" r="6" /></svg>{latestLabel}</li> : null}
    </ul>
  )
}

/** Counts drawn as counts: one square each. */
export function Waffle({ parts, cols, size, gap, label, width = 330 }: {
  parts: readonly { n: number; cls: string }[]
  cols: number
  size: number
  gap: number
  label: string
  width?: number
}) {
  const total = parts.reduce((a, p) => a + p.n, 0)
  const rows = Math.ceil(total / cols)
  const H = rows * (size + gap) - gap + 1
  const rects: ReactNode[] = []
  let i = 0
  for (const p of parts) {
    for (let k = 0; k < p.n; k++, i++) {
      rects.push(<rect key={i} className={p.cls} x={((i % cols) * (size + gap) + 0.5).toFixed(2)} y={(Math.floor(i / cols) * (size + gap) + 0.5).toFixed(2)}
        width={size} height={size} rx={size > 6 ? 1.5 : 0.8} />)
    }
  }
  return <svg className="fc-vz" viewBox={`0 0 ${width} ${H}`} style={{ maxWidth: width }} role="img" aria-label={label} focusable="false">{rects}</svg>
}

/** Bars from zero on one scale, a label above each, with an optional dashed reference. */
export function PairBars({ rows, scale, reference, label }: {
  rows: readonly { label: string; v: number; text: string; cls: string }[]
  scale: number
  reference?: { v: number; label: string }
  label: string
}) {
  const W = 330, bw = 250, step = 34, H = rows.length * step + (reference ? 14 : 0)
  const rx = reference ? (bw * reference.v) / scale : 0, yb = rows.length * step - 6
  return (
    <svg className="fc-vz" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: W }} role="img" aria-label={label} focusable="false">
      {rows.map((r, i) => (
        <g key={r.label}>
          <text className="fc-vz-t" x={0} y={i * step + 10}>{r.label}</text>
          <rect className="fc-vz-track" x={0} y={i * step + 15} width={bw} height={11} rx={2} />
          <rect className={r.cls} x={0} y={i * step + 15} width={((bw * r.v) / scale).toFixed(1)} height={11} rx={2} />
          <text className="fc-vz-n" x={bw + 8} y={i * step + 25}>{r.text}</text>
        </g>
      ))}
      {reference ? (
        <g>
          <line className="fc-vz-ref" x1={rx.toFixed(1)} x2={rx.toFixed(1)} y1={12} y2={yb} />
          <text className="fc-vz-t" x={rx.toFixed(1)} y={yb + 11} textAnchor="middle">{reference.label}</text>
        </g>
      ) : null}
    </svg>
  )
}

/** A comparison on one scale from zero: label, bar, value. */
export function CmpBars({ rows, scale, label }: {
  rows: readonly { label: string; v: number; text: string; cls: string }[]
  scale: number
  label: string
}) {
  const W = 330, lw = 96, bw = 150, step = 27, H = rows.length * step + 2
  return (
    <svg className="fc-vz" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: W }} role="img" aria-label={label} focusable="false">
      {rows.map((r, i) => {
        const w = (bw * r.v) / scale
        return (
          <g key={r.label}>
            <text className="fc-vz-t ink" x={0} y={i * step + 16}>{r.label}</text>
            <rect className={r.cls} x={lw} y={i * step + 5} width={w.toFixed(1)} height={14} rx={2} />
            <text className="fc-vz-n" x={(lw + w + 6).toFixed(1)} y={i * step + 17}>{r.text}</text>
          </g>
        )
      })}
      <line className="fc-vz-axis" x1={lw} x2={lw} y1={0} y2={H} />
    </svg>
  )
}

/** Bars of how many players sit at each gap in their own margins of error, under the curve luck alone gives. */
export function LuckHistogram({ observed, expected, label }: { observed: readonly number[]; expected: readonly number[]; label: string }) {
  const L = 14, W = 330, H = 140, bw = W / 13, top = 10
  const max = Math.max(...observed, ...expected) * 1.04
  const y = (v: number) => top + H - (v / max) * H
  const xc = (i: number) => L + i * bw + bw / 2
  const base = top + H
  const curve = expected.map((v, i) => `${i ? "L" : "M"}${xc(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ")
  const ticks = [-3, -2, -1, 0, 1, 2, 3]
  return (
    <svg className="fc-vz" viewBox={`0 0 ${W + L} ${H + 48}`} style={{ maxWidth: 440 }} role="img" aria-label={label} focusable="false">
      {observed.map((v, i) => (
        <rect key={i} className="fc-vz-bar" x={(L + i * bw + 1).toFixed(1)} y={y(v).toFixed(1)} width={(bw - 2).toFixed(1)} height={(base - y(v)).toFixed(1)} rx={1.5} />
      ))}
      <path className="fc-vz-line" d={curve} />
      <line className="fc-vz-axis" x1={L} x2={L + W} y1={base} y2={base} />
      {ticks.map((t) => (
        <text key={t} className="fc-vz-t" x={xc(t * 2 + 6).toFixed(1)} y={base + 14} textAnchor="middle">{t === 0 ? "0" : t > 0 ? `+${t}` : `−${-t}`}</text>
      ))}
      <text className="fc-vz-t" x={(L + W / 2).toFixed(1)} y={base + 32} textAnchor="middle">Rest gap, in the player&apos;s own margins of error</text>
    </svg>
  )
}
