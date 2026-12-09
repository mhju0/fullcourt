import type { ReactNode } from "react"
import { TRAVEL_LOOKBACK_DAYS } from "@/lib/fatigue-windows"
import { formatRestAdvantageValue } from "@/lib/rest-advantage-display"
import { formatDaysOff } from "@/lib/days-off"
import { finalGameLabel } from "@/lib/game-phase"
import { TRACK, TYPE } from "@/lib/terminal-styles"
import type { FatigueInfo, GameResponse } from "@/types"

/**
 * The Explore game modal's status, fatigue and gap parts, moved from `matchup-parts.tsx` when its
 * last screen (Team) was rebuilt. They leave with the modal in Studies (PR 9).
 */

// ─── Score display (kept for live/final game status) ─────────────

function LiveIndicator() {
  return (
    <span className="mono inline-flex items-center gap-2" style={{ fontSize: "11px", letterSpacing: TRACK.data, color: "var(--term-amber)", fontWeight: 700 }}>
      <span
        className="animate-[pulse_1.7s_ease-in-out_infinite]"
        style={{ display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: "var(--term-amber)", boxShadow: "0 0 8px var(--term-amber)" }}
      />
      LIVE
    </span>
  )
}

export function GameStatusRow({
  status,
  homeScore,
  awayScore,
  overtimePeriods,
}: {
  status: string
  homeScore: number | null
  awayScore: number | null
  overtimePeriods?: number
}) {
  if (status === "postponed" || status === "cancelled") {
    return <span className="mono" style={{ fontSize: "11px", letterSpacing: TRACK.label, color: "var(--term-text-muted)" }}>{status.toUpperCase()}</span>
  }
  if (status === "live") {
    return (
      <div className="mono flex items-center gap-3" style={{ fontSize: "12px" }}>
        <LiveIndicator />

      </div>
    )
  }

  if (status === "final" && awayScore !== null && homeScore !== null) {
    return (
      <div className="mono flex items-center gap-3" style={{ fontSize: "12px" }}>
        <span style={{ color: "var(--term-text-muted)", letterSpacing: TRACK.label }}>{finalGameLabel(overtimePeriods)}</span>
        <span className="tabular-nums" style={{ fontSize: TYPE.stat, letterSpacing: TRACK.figure, color: "var(--term-text)", fontWeight: 800 }}>
          {awayScore} – {homeScore}
        </span>
      </div>
    )
  }

  if (status === "final") {
    return (
      <span className="mono" style={{ fontSize: "11px", letterSpacing: TRACK.label, color: "var(--term-text-muted)" }}>
        {finalGameLabel(overtimePeriods)}
      </span>
    )
  }

  // An unplayed game prints no status: the label said nothing the missing score did not.
  return null
}

// ─── Expanded detail (kept, restyled) ────────────────────────────

function PenaltyMark({ active }: { active: boolean }) {
  return (
    <span
      className="mono tabular-nums"
      style={{ fontSize: 12, fontWeight: 700, color: active ? "var(--term-red-text)" : "var(--term-pos)" }}
      aria-label={active ? "Yes" : "No"}
    >
      {active ? "Y" : "N"}
    </span>
  )
}

function FatigueDetailRow({
  k,
  v,
  highlight,
}: {
  k: string
  v: ReactNode
  highlight?: boolean
}) {
  return (
    <div className="mono flex justify-between gap-2" style={{ fontSize: 12 }}>
      <span style={{ color: "var(--term-text-muted)", letterSpacing: TRACK.sub }}>{k}</span>
      {/* A value never breaks across lines — "15 / 4" split after its slash reads as two
          values. The label keeps its ability to wrap as the narrow-space fallback. */}
      <span
        className="shrink-0 whitespace-nowrap tabular-nums"
        style={{ color: highlight ? "var(--term-red-text)" : "var(--term-text)", fontWeight: 600 }}
      >
        {v}
      </span>
    </div>
  )
}

export function FatigueDetailColumn({
  label,
  fatigue,
  pending = false,
}: {
  label: string
  fatigue: FatigueInfo | null
  pending?: boolean
}) {
  if (pending || !fatigue) {
    return (
      <div
        className="mono px-3 py-3 text-center"
        style={{ fontSize: 12, color: "var(--term-text-muted)", background: "var(--term-surface)", border: "1px solid var(--term-border)", borderRadius: "var(--term-radius)" }}
      >
        {pending ? `${label.toUpperCase()} · TBD` : "NO FATIGUE DATA"}
      </div>
    )
  }

  const travelHigh = fatigue.travelDistanceMiles >= 1000

  return (
    <div
      className="flex flex-col gap-2 px-3 py-3"
      style={{ background: "var(--term-surface)", border: "1px solid var(--term-border)", borderRadius: "var(--term-radius)" }}
    >
      <p
        className="mono pb-2"
        style={{
          fontSize: 11,
          letterSpacing: TRACK.label,
          color: "var(--term-text-muted)",
          fontWeight: 700,
          borderBottom: "1px solid var(--term-border)",
        }}
      >
        {label.toUpperCase()}
      </p>

      <FatigueDetailRow k="GAMES, LAST 30 / 7 DAYS" v={`${fatigue.gamesInLast30Days} / ${fatigue.gamesInLast7Days}`} />
      <FatigueDetailRow k="BACK-TO-BACK" v={<PenaltyMark active={fatigue.isBackToBack} />} />
      <FatigueDetailRow k="3 IN 4" v={<PenaltyMark active={fatigue.is3In4} />} />
      <FatigueDetailRow k="4 IN 6" v={<PenaltyMark active={fatigue.is4In6} />} />
      <FatigueDetailRow
        k="ROAD STREAK"
        v={fatigue.roadTripConsecutiveAway === 0 ? "—" : `×${fatigue.roadTripConsecutiveAway}`}
      />
      <FatigueDetailRow
        k={`MILEAGE, LAST ${TRAVEL_LOOKBACK_DAYS} DAYS`}
        v={Math.round(fatigue.travelDistanceMiles).toLocaleString()}
        highlight={travelHigh}
      />
      <FatigueDetailRow k="DAYS REST" v={formatDaysOff(fatigue.daysRest)} />
    </div>
  )
}

// Kept for compat — some pages import RaBadge directly. Re-render as the new badge.
export function RaBadge({
  restAdvantage,
  homeAbbr,
  awayAbbr,
  pending = false,
}: {
  pending?: boolean
  restAdvantage: GameResponse["restAdvantage"]
  homeAbbr: string
  awayAbbr: string
}) {
  if (pending || !restAdvantage) {
    return (
      <span className="mono" style={{ fontSize: 11, color: "var(--term-text-muted)", letterSpacing: TRACK.label }}>
        {pending ? "TBD" : "NO DATA"}
      </span>
    )
  }
  if (restAdvantage.advantageTeam === "neutral") {
    return (
      <span
        className="mono inline-flex items-center"
        style={{
          fontSize: 10,
          letterSpacing: TRACK.data,
          padding: "4px 8px",
          borderRadius: "var(--term-radius-sm)",
          border: "1px solid var(--term-neutral)",
          color: "var(--term-text-muted)",
        }}
      >
        EVEN
      </span>
    )
  }
  const isHomeAdv = restAdvantage.advantageTeam === "home"
  const abbr = isHomeAdv ? homeAbbr : awayAbbr
  const diff = formatRestAdvantageValue(restAdvantage.differential)
  return (
    <span
      className="mono inline-flex items-center"
      style={{
        fontSize: 10,
        letterSpacing: TRACK.data,
        padding: "4px 8px",
        borderRadius: "var(--term-radius-sm)",
        // Always the rested pole: the named team is the more-rested side, whichever side it is.
        // Text grade, not the pole hue: the chip grounds 10px white text, which needs 4.5:1.
        background: "var(--term-blue-text)",
        color: "var(--term-surface)",
        fontWeight: 700,
      }}
    >
      {abbr} {diff} RA
    </span>
  )
}
