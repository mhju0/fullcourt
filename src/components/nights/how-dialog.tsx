"use client"

import { useRef } from "react"

import type { GameSlate } from "@/hooks/useGameSlate"
import { formatEasternTipTime } from "@/lib/nba-season"

import { LegendFull } from "./strip"

/** "How this works": what a strip shows and what the marks mean, one tap from every answer. */
export function HowThisWorks({ seasons }: { seasons: number | null }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const close = () => {
    dialog.current?.close()
    opener.current?.focus()
  }
  return (
    <>
      <button
        ref={opener}
        className="fc-btn fc-btn-quiet"
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal()
          dialog.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true })
        }}
      >
        How this works
      </button>
      <dialog
        ref={dialog}
        className="fc-dialog fc-how"
        aria-labelledby="how-h"
        onClick={(event) => { if (event.target === dialog.current) close() }}
        onClose={() => opener.current?.focus()}
      >
        <h2 id="how-h" tabIndex={-1}>How this works</h2>
        <p>Each strip is one team&apos;s last 10 days up to the game, which sits at the right edge. The fuller the strip, the heavier the week.</p>
        <LegendFull />
        <p>
          We add those up for each team and compare. The team with the lighter week is the more rested one. An upward
          mark means more rested and a downward mark means more tired. The three small bars show how big the gap is.
          Teal and orange are used only when the rested team is at home and the gap is bigger than &quot;a bit&quot;.
          Everything else, including every rested visitor, is drawn in plain ink.
        </p>
        <p>
          It is not a prediction. {seasons ? `Over ${seasons} seasons, rest` : "Rest"} has shown up most reliably when
          the rested team was at home and the gap was big. Rested visitors also won a little more often than other
          visitors. They still lost most of their games, so they are never called.
        </p>
        <div className="fc-close-row">
          <button className="fc-btn" type="button" onClick={close}>Close</button>
        </div>
      </dialog>
    </>
  )
}

export function Explainer({ seasons }: { seasons: number | null }) {
  return (
    <div className="fc-howrow">
      <p className="fc-explain">&quot;More rested&quot; means a lighter recent schedule: more days off, fewer games, less flying.</p>
      <HowThisWorks seasons={seasons} />
    </div>
  )
}

type RefreshNotice = Pick<GameSlate, "checkedAt" | "refreshStatus" | "refreshMessage" | "retryRefresh">

/**
 * When this view last arrived, in ET like the tip times, with a way to fetch it again. A failed
 * background refresh keeps the games on screen and says so once.
 */
export function SlateChecked({ slate }: { slate: RefreshNotice }) {
  if (slate.checkedAt === null) return null
  const time = new Date(slate.checkedAt)
  const refreshing = slate.refreshStatus === "refreshing"
  const label = slate.refreshMessage ? "Try again" : "Refresh view"
  return (
    <>
      <span className="fc-checked">
        <span>Checked <time dateTime={time.toISOString()}>{formatEasternTipTime(time)}</time></span>
        <button
          type="button"
          className="fc-btn fc-btn-quiet"
          aria-disabled={refreshing}
          aria-label={label}
          onClick={() => { if (!refreshing) slate.retryRefresh() }}
        >
          {refreshing ? "Refreshing…" : slate.refreshMessage ? "Try again" : "Refresh"}
        </button>
      </span>
      {slate.refreshMessage ? <p role="status" className="fc-callout">Could not refresh this view. Showing the last fetched games.</p> : null}
    </>
  )
}
