"use client"

import useSWR from "swr"

import { MessageCard } from "@/components/ui/message-card"
import { apiFetcher, errMsg } from "@/lib/fetcher"
import {
  barShare, clock, signed, summarizePlayer, WINDOW_SIZE,
  type Cell, type GameWorkloadResponse, type WorkloadPlayer, type WorkloadSide,
} from "@/lib/game-workload"
import { addDays, shortDate, weekday } from "@/lib/team-calendar"
import { LEAD, SPACE, TRACK, TYPE } from "@/lib/terminal-styles"

const MUTED = { color: "var(--term-text-muted)" } as const
const STRIP_H = 28
const CELL_W = 11

const MARK: Record<string, { glyph: string; label: string }> = {
  d: { glyph: "×", label: "did not play" },
  n: { glyph: "·", label: "not on the box score" },
  "?": { glyph: "?", label: "minutes missing" },
}

function minutesText(c: Cell): string {
  if (c[0] === "m") return `${clock(c[1] ?? 0)}`
  if (c[0] === "z") return "0:00 (played)"
  return MARK[c[0]].label
}

/** Ten cells aligned to the team's fixture dates: bar height is minutes over 48, with a mark where there is no bar. */
function Strip({ cells, dates, name }: { cells: readonly Cell[]; dates: readonly string[]; name: string }) {
  const label = `${name}, last ten team games, oldest first: ${cells.map((c, i) => `${shortDate(dates[i])} ${minutesText(c)}`).join("; ")}`
  return (
    <svg
      role="img"
      aria-label={label}
      width={CELL_W * 10 + 8}
      height={STRIP_H + 2}
      viewBox={`0 0 ${CELL_W * 10 + 8} ${STRIP_H + 2}`}
      className="shrink-0"
      data-testid="workload-strip"
    >
      <line x1={0} x2={CELL_W * 10 + 8} y1={STRIP_H + 1} y2={STRIP_H + 1} stroke="var(--term-border)" />
      {cells.map((c, i) => {
        const x = i * CELL_W + (i >= WINDOW_SIZE ? 8 : 0)
        const recent = i >= WINDOW_SIZE
        const fill = recent ? "var(--term-accent)" : "var(--term-text-muted)"
        if (c[0] === "m") {
          const h = Math.max(2, Math.round(barShare(c[1] ?? 0) * STRIP_H))
          return <rect key={i} x={x + 1} y={STRIP_H - h} width={CELL_W - 3} height={h} fill={fill} />
        }
        if (c[0] === "z") {
          // A true 0:00 with participation: a baseline tick, distinct from every mark below.
          return <rect key={i} x={x + 1} y={STRIP_H - 2} width={CELL_W - 3} height={2} fill={fill} />
        }
        return (
          <text key={i} x={x + CELL_W / 2 - 0.5} y={STRIP_H - 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--term-text-muted)">
            {MARK[c[0]].glyph}
          </text>
        )
      })}
    </svg>
  )
}

const avg = (v: number | null) => (v === null ? "—" : v.toFixed(1))

function PlayerRow({ player, side, gameDate }: { player: WorkloadPlayer; side: WorkloadSide; gameDate: string }) {
  const s = summarizePlayer(player, side, gameDate)
  const cells = player.cells as Cell[]
  const log = (range: [number, number]) =>
    cells.slice(...range).map((c, i) => (
      <li key={i} className="flex justify-between gap-3">
        <span>{weekday(side.dates[range[0] + i])} {shortDate(side.dates[range[0] + i])}</span>
        <span className="tabular-nums">{minutesText(c)}</span>
      </li>
    ))
  const window7 = `${shortDate(addDays(side.cutoff, -7))} to ${shortDate(addDays(side.cutoff, -1))}`
  return (
    <details className="group" style={{ borderTop: "1px solid var(--term-hairline)" }} data-testid="workload-player">
      <summary
        className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 py-2"
        style={{ fontSize: TYPE.data }}
      >
        <span className="min-w-0 flex-1 basis-40 truncate" style={{ fontWeight: 700 }}>{player.name}</span>
        <span className="mono tabular-nums" style={MUTED}>
          {s.earlier.appearances}/{WINDOW_SIZE} → {s.recent.appearances}/{WINDOW_SIZE}
          <span className="sr-only"> appearances, earlier five to recent five</span>
        </span>
        <Strip cells={cells} dates={side.dates} name={player.name} />
        <span className="mono tabular-nums" data-testid="workload-minutes">
          {avg(s.earlier.average)} → {avg(s.recent.average)} min
          <span style={MUTED}> {s.change === null ? "—" : signed(s.change)}</span>
        </span>
      </summary>
      <div className="flex flex-col gap-2 pb-3" style={{ fontSize: TYPE.data, lineHeight: LEAD.body }}>
        <p className="m-0" data-testid="workload-cause">{s.cause.endsWith(".") ? s.cause : `${s.cause}.`}</p>
        <p className="m-0" style={MUTED}>
          Court time: {clock(s.earlier.seconds)} in the earlier five, {clock(s.recent.seconds)} in the recent five.
          Minutes per appearance leave out games missed and games with no recorded minutes.
        </p>
        <p className="m-0" style={MUTED}>
          Last seven days ({window7}): {clock(s.sevenDaySeconds)}.{" "}
          {s.lastAppearance === null
            ? "No appearance in these ten games."
            : `Last appearance ${shortDate(s.lastAppearance)}, ${s.daysOffSinceLast} full ${s.daysOffSinceLast === 1 ? "day" : "days"} off before this game.`}
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {([["Earlier five", [0, WINDOW_SIZE]], ["Recent five", [WINDOW_SIZE, 2 * WINDOW_SIZE]]] as const).map(([label, range]) => (
            <div key={label}>
              <p className="m-0 mono" style={{ fontSize: TYPE.label, letterSpacing: TRACK.label, ...MUTED, fontWeight: 600 }}>{label.toUpperCase()}</p>
              <ul className="m-0 list-none p-0">{log([range[0], range[1]])}</ul>
            </div>
          ))}
        </div>
      </div>
    </details>
  )
}

function TeamBlock({ label, side, gameDate }: { label: string; side: WorkloadSide | null; gameDate: string }) {
  return (
    <section aria-label={`${label} minutes`} className="flex min-w-0 flex-col gap-1" data-testid="workload-team">
      <h4 className="mono m-0" style={{ fontSize: TYPE.label, letterSpacing: TRACK.label, ...MUTED, fontWeight: 700 }}>
        {label}
      </h4>
      {side === null ? (
        <p className="m-0" style={{ fontSize: TYPE.data, ...MUTED }}>
          Shown once this team&rsquo;s ten latest games are in and this is its next game.
        </p>
      ) : (
        <>
          <p className="m-0" style={{ fontSize: TYPE.data, ...MUTED }}>
            {side.daysOff === null ? "First game of the season." : `${side.daysOff} full ${side.daysOff === 1 ? "day" : "days"} off before this game.`}
            {side.fourInSix && " Fourth game in six nights."}
          </p>
          <p className="m-0" style={{ fontSize: TYPE.data, ...MUTED }}>
            Showing {side.players.length} of {side.playersAppeared} players who appeared in the last ten games, through {shortDate(addDays(side.cutoff, -1))}.
          </p>
          <div>
            {side.players.map((p) => <PlayerRow key={p.id} player={p} side={side} gameDate={gameDate} />)}
          </div>
        </>
      )}
    </section>
  )
}

/**
 * "Who's been playing" for one upcoming game: both teams, away first. Loaded when the game's
 * explanation opens, from the daily publication; it renders nothing when none exists for the game.
 */
export function GameWorkloadPanel({ externalId, awayLabel, homeLabel }: { externalId: string; awayLabel: string; homeLabel: string }) {
  const { data, error, isLoading } = useSWR<GameWorkloadResponse>(
    `/api/game-workload?game=${externalId}`,
    apiFetcher,
    { revalidateOnFocus: false },
  )
  if (isLoading) return <p className="m-0" style={{ fontSize: TYPE.data, ...MUTED }} data-testid="workload-loading">Loading minutes…</p>
  if (error && !data) return <MessageCard tone="muted" title="Minutes unavailable" body={errMsg(error)} />
  const game = data?.game
  if (!game) return null
  return (
    <section
      aria-labelledby={`workload-${externalId}`}
      className="flex flex-col gap-3"
      style={{ borderTop: "1px solid var(--term-border)", paddingTop: SPACE.md }}
      data-testid="workload-panel"
    >
      <div className="flex flex-col gap-1">
        <h3 id={`workload-${externalId}`} className="m-0" style={{ fontSize: TYPE.body, fontWeight: 700 }}>
          Who&rsquo;s been playing
        </h3>
        <p className="m-0" style={{ fontSize: TYPE.data, lineHeight: LEAD.body, ...MUTED }}>
          Each team&rsquo;s four players with the most court time in its last five games, against the five before.
          Minutes show court exposure, in whole minutes as ESPN reports them; they do not measure fatigue. A bar is minutes
          out of 48, × is a game missed, · is not on the box score, ? is minutes missing.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TeamBlock label={awayLabel} side={game.away} gameDate={game.date} />
        <TeamBlock label={homeLabel} side={game.home} gameDate={game.date} />
      </div>
    </section>
  )
}
