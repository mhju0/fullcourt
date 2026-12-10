"use client"

import { useEffect, useMemo, useRef } from "react"
import useSWR from "swr"

import { useNow } from "@/hooks/useNow"
import { apiFetcher } from "@/lib/fetcher"
import { hasNotTipped } from "@/lib/game-phase"
import { defaultNbaSeason } from "@/lib/nba-season"
import { teamCity } from "@/lib/night-answer"
import { LARGE_REST_EDGE_THRESHOLD, restEdgeSize } from "@/lib/rest-edge"
import { compareUpcomingTipOff } from "@/lib/upcoming-rest-edges"
import type { UpcomingGameWithRA } from "@/types"

import { gameHref, MatchupLine, shortDate } from "./game-parts"
import { Tri } from "./strip"

const SHOWN = 3
const RESERVE = 6

/** The board's mark for an upcoming game (`restEdgeSize`), from its rested side and venue. */
export function upcomingMark(game: UpcomingGameWithRA) {
  const advantageTeam = game.predictedAdvantageAbbreviation === game.homeTeam.abbreviation ? "home" : "away"
  return restEdgeSize({ differential: game.restAdvantageDifferential, advantageTeam }, game.neutralCity ?? null)
}

/** The next large marked gaps not yet tipped, on other nights than the one on screen. */
export function upcomingShown(games: readonly UpcomingGameWithRA[], now: number, excludeDate: string | null): UpcomingGameWithRA[] {
  return games
    .filter((g) => g.date !== excludeDate && hasNotTipped(g.tipOffUtc, now) && upcomingMark(g) === "large")
    .sort(compareUpcomingTipOff)
    .slice(0, SHOWN)
}

/**
 * Big gaps coming up: the next games where the home team is much more rested. Each row's mark is
 * the board's own (`restEdgeSize` of "large": a gap of 5 or more, the rested team at home and not
 * at a neutral site), so it does not lean on the upcoming query's filter.
 * A game drops off once it tips, and the list refills from a small reserve.
 */
export function UpcomingGaps({ excludeDate }: { excludeDate: string | null }) {
  const season = defaultNbaSeason()
  const now = useNow()
  const refilled = useRef<string | null>(null)
  const { data: games, mutate } = useSWR<UpcomingGameWithRA[]>(
    `/api/games/upcoming?${new URLSearchParams({ season, minRA: String(LARGE_REST_EDGE_THRESHOLD), order: "soonest", limit: String(RESERVE) })}`,
    apiFetcher,
    { refreshInterval: 60_000, revalidateOnFocus: true, revalidateOnReconnect: true, refreshWhenHidden: false, refreshWhenOffline: false },
  )
  const shown = useMemo(() => upcomingShown(games ?? [], now, excludeDate), [games, now, excludeDate])

  useEffect(() => {
    if (!games || games.length < RESERVE || shown.length >= SHOWN) return
    const signature = games.map((g) => g.gameId).join(",")
    if (refilled.current === signature || document.visibilityState !== "visible" || !navigator.onLine) return
    refilled.current = signature
    void mutate().catch(() => {})
  }, [games, shown.length, mutate])

  if (!shown.length) return null
  const projected = shown.some((g) => g.projectedFatigue)
  return (
    <section className="fc-panel" aria-labelledby="up-h">
      <h2 id="up-h">Big gaps coming up</h2>
      <p>The next games where the home team is much more rested.{projected ? " Projected from the schedule so far." : ""}</p>
      <ul className="fc-rows fc-mrows">
        {shown.map((g) => (
          <li key={g.gameId}>
            <MatchupLine
              href={gameHref({ id: g.gameId, date: g.date })}
              when={shortDate(g.date)}
              season={g.season}
              away={g.awayTeam}
              home={g.homeTeam}
              side={<><Tri dir="up" />{teamCity(g.homeTeam)} much more rested</>}
              sideClass="fc-called"
              sideProps={{ "data-fc-mark": "called", "data-fc-venue": "home", "data-fc-gap": upcomingMark(g) ?? undefined }}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
