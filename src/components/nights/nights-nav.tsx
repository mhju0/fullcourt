"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, type FormEvent, type KeyboardEvent } from "react"

import type { GameDayContext } from "@/lib/game-day-context"
import { browsableSeasons } from "@/lib/nba-season"
import { dayMark, plural } from "@/lib/night-answer"
import type { GameDateCount } from "@/types"

import { longDate, nightHref } from "./game-parts"

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

const SPAN = 24

function dayWords(day: GameDateCount | undefined, date: string, isToday: boolean, context: GameDayContext | null): string {
  const when = `${longDate(date)}${isToday ? ", today" : ""}`
  const mark = dayMark(day)
  switch (mark.kind) {
    case "off":
      if (context?.count === "TBD") return `${when}: games to be set by the NBA Cup schedule. ${context.message}`
      if (context?.count === "—") return `${when}: game count not known. ${context.message}`
      return `${when}: no games.${context ? ` ${context.message}` : ""}`
    case "unmeasured":
      return `${when}: ${plural(mark.games, "game", "games")}, rest gaps not measured.`
    case "measured":
      return `${when}: ${plural(mark.games, "game", "games")}, ${
        mark.clearHomeRested ? `${plural(mark.clearHomeRested, "clear rest gap", "clear rest gaps")} with the rested team at home` : "no clear rest gap with the rested team at home"
      }${mark.projected ? ", projected" : ""}.`
  }
}

/**
 * Browse nights: one cell per night, earlier to the left, today ringed, the night on screen
 * filled. Each cell gives the night's games and its clear rest gaps with the rested team at home
 * (the date index's `clearHomeRested`); a night with no measured game reads "—", not 0, and a
 * projected night sits on a dashed line. The date picker reaches any night of any season.
 */
export function NightsNav({ selected, todayKey, days, contextFor }: {
  selected: string
  todayKey: string
  /** Every calendar day of the selected night's season, oldest first. */
  days: readonly GameDateCount[]
  /** Why a night has no games (a holiday, the All-Star break, a Cup schedule still to come). */
  contextFor: (date: string) => GameDayContext | null
}) {
  const router = useRouter()
  const strip = useRef<HTMLDivElement>(null)
  const first = days[0]?.date ?? selected
  const last = days[days.length - 1]?.date ?? selected
  const center = selected < first ? first : selected > last ? last : selected
  const from = addDays(center, -SPAN) < first ? first : addDays(center, -SPAN)
  const to = addDays(center, SPAN) > last ? last : addDays(center, SPAN)
  const byDate = new Map(days.map((d) => [d.date, d]))
  const cells: string[] = []
  if (days.length) for (let d = from; d <= to; d = addDays(d, 1)) cells.push(d)

  const seasons = browsableSeasons(todayKey)
  const min = `${seasons[0].slice(0, 4)}-10-01`
  const max = `${Number(seasons[seasons.length - 1].slice(0, 4)) + 1}-09-30`

  // Centre the night on screen, without animating the first placement.
  useEffect(() => {
    const box = strip.current
    if (!box) return
    const cur = box.querySelector<HTMLElement>('[aria-current="date"]') ?? box.querySelector<HTMLElement>(".fc-today")
    if (!cur) return
    const li = cur.parentElement as HTMLElement
    box.scrollLeft = Math.max(0, li.offsetLeft + cur.offsetWidth / 2 - box.clientWidth / 2)
  }, [selected, cells.length])

  // One stop in the tab order; the arrow keys move along the nights.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const box = strip.current
    if (!box) return
    const links = [...box.querySelectorAll<HTMLAnchorElement>("a.fc-dc")]
    const i = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (i < 0) return
    const step: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, PageDown: 7, PageUp: -7 }
    const j = event.key === "Home" ? 0 : event.key === "End" ? links.length - 1 : event.key in step ? i + step[event.key] : -1
    if (j < 0 && !(event.key in step)) return
    event.preventDefault()
    const k = Math.max(0, Math.min(links.length - 1, j))
    links[i].tabIndex = -1
    links[k].tabIndex = 0
    links[k].focus()
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    const value = new FormData(event.currentTarget).get("date")
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return
    event.preventDefault()
    router.push(nightHref(value), { scroll: false })
  }

  const focusDate = cells.includes(selected) ? selected : cells.includes(todayKey) ? todayKey : cells[0]

  return (
    <section className="fc-nights fc-panel" aria-labelledby="nt-h">
      <div className="fc-nights-head">
        <h2 id="nt-h">Browse nights</h2>
        <div className="fc-nights-nav">
          {addDays(center, -7) >= first ? <Link className="fc-btn" href={nightHref(addDays(center, -7))} scroll={false}>Earlier</Link> : null}
          {addDays(center, 7) <= last ? <Link className="fc-btn" href={nightHref(addDays(center, 7))} scroll={false}>Later</Link> : null}
          {selected !== todayKey ? <Link className="fc-btn" href="/" scroll={false}>Back to today</Link> : null}
        </div>
      </div>
      {cells.length ? (
        <div className="fc-dstrip" ref={strip} onKeyDown={onKeyDown}>
          <ul className="fc-days" aria-label="Nights of the season, earlier to the left">
            {cells.map((date) => {
              const day = byDate.get(date)
              const mark = dayMark(day)
              const context = mark.kind === "off" ? contextFor(date) : null
              const isToday = date === todayKey
              const dn = Number(date.slice(8, 10))
              const mo = dn === 1 || date === first
                ? new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short" }) : ""
              const wd = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short" })
              const projected = mark.kind === "measured" && mark.projected
              const cls = ["fc-dc", isToday && "fc-today", projected && "fc-fut", mark.kind === "off" && "fc-off"].filter(Boolean).join(" ")
              return (
                <li key={date}>
                  <Link
                    className={cls}
                    href={nightHref(date)}
                    scroll={false}
                    aria-current={date === selected ? "date" : undefined}
                    tabIndex={date === focusDate ? 0 : -1}
                  >
                    {/* The cell's marks are a picture of the sentence; the sentence is its name. */}
                    <span className="fc-vh">{dayWords(day, date, isToday, context)}</span>
                    <span className="fc-mo" aria-hidden="true">{mo}</span>
                    <span className="fc-wd" aria-hidden="true">{wd}</span>
                    <span className="fc-dn" aria-hidden="true">{dn}</span>
                    <span aria-hidden="true">
                      {mark.kind !== "off" ? <b className="fc-gn">{mark.games}</b>
                        : context && context.count !== 0 ? <b className="fc-gn">{context.count}</b>
                          : <b className="fc-gn fc-off">off</b>}
                    </span>
                    <span className="fc-mkw" aria-hidden="true">
                      {mark.kind === "unmeasured" ? <span className="fc-cl fc-none">—</span>
                        : mark.kind === "measured" && mark.clearHomeRested > 0
                          ? <span className="fc-cl"><i className="fc-dmark fc-up" />{mark.clearHomeRested}</span> : null}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}
      <p className="fc-dkey">
        <span><b>9</b> games that night</span>
        <span><i className="fc-dmark fc-up" aria-hidden="true" />a clear rest gap, rested team at home</span>
        <span><b>—</b> not measured</span>
        <span><i className="fc-ring" aria-hidden="true" />today</span>
        <span><i className="fc-dashline" aria-hidden="true" />projected from the schedule</span>
      </p>
      <form className="fc-pickd" method="get" action="/" onSubmit={submit}>
        <label htmlFor="pick-date">Pick a date</label>
        <input id="pick-date" name="date" type="date" min={min} max={max} defaultValue={selected} key={selected} required />
        <button className="fc-btn" type="submit">Go to date</button>
      </form>
    </section>
  )
}
