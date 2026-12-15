import type { SideMark } from "@/lib/team-season"

const HEIGHT = { small: 5, medium: 9, large: 14 } as const

/**
 * One team's season at a glance: one mark per game, up when more rested, down when more tired,
 * longer for a bigger gap, teal or orange only for the called side (`SideMark.role`), outlined from
 * the next game on, and a line at the next game. League draws one per team.
 */
export function OverviewSvg({ marks, next }: { marks: readonly Pick<SideMark, "sign" | "size" | "role">[]; next: number }) {
  const w = Math.max(1, marks.length) * 4
  return (
    <svg viewBox={`0 0 ${w} 32`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <line className="t-mid" x1="0" y1="16" x2={w} y2="16" />
      {marks.map((g, i) => {
        const x = i * 4 + 0.5
        const ink = `${g.role ? "" : " fc-n"}${next >= 0 && i >= next ? " t-todo" : ""}`
        if (g.sign === 1 && g.size) return <rect key={i} className={`t-up${ink}`} x={x} y={16 - HEIGHT[g.size]} width="3" height={HEIGHT[g.size]} />
        if (g.sign === -1 && g.size) return <rect key={i} className={`t-down${ink}`} x={x} y="16" width="3" height={HEIGHT[g.size]} />
        if (g.sign === 0) return <rect key={i} className={`t-eq${next >= 0 && i >= next ? " t-todo" : ""}`} x={x} y="15" width="3" height="2" />
        return <rect key={i} className="t-pend" x={x + 0.5} y="13" width="2" height="6" />
      })}
      {next >= 0 ? <line className="t-now" x1={next * 4 + 2} y1="0" x2={next * 4 + 2} y2="32" /> : null}
    </svg>
  )
}
