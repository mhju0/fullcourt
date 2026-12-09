import { latestUsableResultSeason } from "@/lib/result-season"
import { rankScheduleTeams } from "@/lib/schedule-ranking"
import { REST_SHARE_OF_HOME_COURT, REST_STATE_LIFT_PP, type RestStateCounts } from "@/lib/schedule-value"
import { winRateInterval, type SeasonReportDay, type SeasonReportTeamLabelled } from "@/lib/season-report"
import type { ScheduleDisparityTeam } from "@/types"

/**
 * League (ADR 0017): every team's schedule in one season, ranked friendliest first, with travel,
 * time zones, worth in wins and the rested-at-home record per team, the season so far against
 * home court, and the crowded days. These are the rules the screen draws from; it adds none.
 */

// ─── The season shown, and whether its results are published ──────

export interface LeagueSeason {
  /** The one season the page shows. */
  season: string
  /**
   * The season's results are not published (or publication could not be checked), so nothing
   * read from a result (the season so far, the two win-rate columns) is fetched or shown.
   * Schedule figures still are: they need no result.
   */
  held: boolean
  /** No season in the address and the newest one is held: the page shows the last published one. */
  fellBack: boolean
  /** The newest published season before `latest`, for the "see the last season" link. */
  previousPublished: string | null
}

/**
 * Which season League shows. A season in the address is always kept, through Back and Forward.
 * With none, the page opens on the newest season whose results are published, as the Season
 * Report did; until publication is known it opens on `latest` and holds its results.
 */
export function leagueSeason(opts: {
  urlSeason: string
  explicit: boolean
  latest: string
  published: readonly string[] | undefined
  publicationError: boolean
}): LeagueSeason {
  const published = opts.published ?? []
  const defaultSeason = opts.published ? latestUsableResultSeason(published, opts.latest) : null
  const season = opts.explicit ? opts.urlSeason : defaultSeason ?? opts.latest
  const held = season === opts.latest && (!published.includes(opts.latest) || opts.publicationError)
  return {
    season,
    held,
    fellBack: !opts.explicit && defaultSeason !== null && defaultSeason < opts.latest,
    previousPublished: latestUsableResultSeason(published, opts.latest, false),
  }
}

// ─── The ranking ──────────────────────────────────────────────────

export interface RankedTeam {
  team: ScheduleDisparityTeam
  /** Net edge games, or net rest days when no team in the season is measured yet; null when this team is not. */
  value: number | null
  /** Shared by ties, like Team's "ranks 5th of 30" (`scheduleRank`); null when not measured. */
  rank: number | null
}

export interface LeagueRanking {
  /** "games": net edge games, from fatigue. "rest days": no fatigue yet, so the published calendar's net rest days. */
  unit: "games" | "rest days"
  rows: RankedTeam[]
  /** The teams tied for friendliest and for toughest. Empty when nothing is measured. */
  friendliest: RankedTeam[]
  toughest: RankedTeam[]
  unmeasured: number
}

/**
 * Friendliest first, in `rankScheduleTeams` order. Ranks count the teams strictly ahead, so a tie
 * shares a rank and League's ordinal matches the one Team prints for the same team.
 */
export function leagueRanking(teams: readonly ScheduleDisparityTeam[]): LeagueRanking {
  const ranked = rankScheduleTeams(teams)
  const values = ranked.rows.map((r) => r.value).filter((v): v is number => v !== null)
  const rows = ranked.rows.map(({ team, value }) => ({
    team,
    value,
    rank: value === null ? null : 1 + values.filter((v) => v > value).length,
  }))
  const measured = rows.filter((r) => r.value !== null)
  const top = measured[0]?.value
  const bottom = measured.at(-1)?.value
  const uniform = top === bottom
  return {
    unit: ranked.basis === "fatigue" ? "games" : "rest days",
    rows,
    friendliest: uniform ? [] : measured.filter((r) => r.value === top),
    toughest: uniform ? [] : measured.filter((r) => r.value === bottom),
    unmeasured: rows.length - measured.length,
  }
}

// ─── Team by team: travel, time zones, worth and two records ──────

/** Under this many games a rate swings too widely to read: the cell shows the count only. */
export const MIN_RATE_GAMES = 20

export interface WorkloadRow {
  abbreviation: string
  name: string
  /** Null: no game counted for this team yet, so "—", never 0. */
  miles: number | null
  timeZones: number | null
  worth: number | null
  restStates: RestStateCounts
  /** Games priced into worth (each state counted once per game). */
  pricedGames: number
  /** More rested at home (the called side), and more tired on the road against a rested home team. */
  restedHome: { games: number; wins: number }
  tiredRoad: { games: number; wins: number }
}

export function workloadRows(teams: readonly SeasonReportTeamLabelled[]): WorkloadRow[] {
  return teams.map((t) => {
    const pricedGames = Object.values(t.restStates).reduce((a, b) => a + b, 0)
    const counted = pricedGames > 0 || t.travelMiles > 0 || t.backToBacks > 0
    return {
      abbreviation: t.abbreviation,
      name: t.name,
      miles: counted ? t.travelMiles : null,
      timeZones: counted ? t.jetLagGames : null,
      worth: pricedGames > 0 ? t.scheduleValueWins : null,
      restStates: t.restStates,
      pricedGames,
      restedHome: { games: t.restedGames, wins: t.restedWins },
      tiredRoad: { games: t.tiredGames, wins: t.tiredWins },
    }
  })
}

export type SortKey = "team" | "travel" | "tz" | "worth" | "rah" | "tor"
export type SortDir = "asc" | "desc"

export const SORT_COLUMNS: readonly { key: SortKey; label: string; unit?: string; dir: SortDir }[] = [
  { key: "team", label: "Team", dir: "asc" },
  { key: "travel", label: "Travel", unit: "mi", dir: "desc" },
  { key: "tz", label: "Time zones", unit: "road games", dir: "desc" },
  { key: "worth", label: "Worth", unit: "wins", dir: "desc" },
  { key: "rah", label: "Rested at home", unit: "won per 100", dir: "desc" },
  { key: "tor", label: "Tired on the road", unit: "won per 100", dir: "desc" },
]

export function sortState(sort: string | null, dir: string | null): { key: SortKey; dir: SortDir } {
  const col = SORT_COLUMNS.find((c) => c.key === sort) ?? SORT_COLUMNS[0]
  return { key: col.key, dir: dir === "asc" || dir === "desc" ? dir : col.dir }
}

/** A rate, per 100, once it has `MIN_RATE_GAMES` games; null before that. */
export function rateOf(x: { games: number; wins: number }): number | null {
  return x.games >= MIN_RATE_GAMES ? (x.wins / x.games) * 100 : null
}

function sortValue(row: WorkloadRow, key: SortKey): number | null {
  switch (key) {
    case "travel": return row.miles
    case "tz": return row.timeZones
    case "worth": return row.worth
    case "rah": return rateOf(row.restedHome)
    case "tor": return rateOf(row.tiredRoad)
    default: return null
  }
}

/** Sorted by one column. A team with no value (not measured, or too few games for a rate) goes last either way. */
export function sortRows(rows: readonly WorkloadRow[], key: SortKey, dir: SortDir): WorkloadRow[] {
  const s = dir === "asc" ? 1 : -1
  return rows.slice().sort((a, b) => {
    if (key === "team") return s * a.name.localeCompare(b.name)
    const x = sortValue(a, key), y = sortValue(b, key)
    if (x === null && y === null) return a.name.localeCompare(b.name)
    if (x === null) return 1
    if (y === null) return -1
    return (x - y) * s || a.name.localeCompare(b.name)
  })
}

export const REST_STATES: readonly { key: keyof RestStateCounts; label: string }[] = [
  { key: "restedHome", label: "More rested, at home" },
  { key: "neutralHome", label: "About even, at home" },
  { key: "tiredHome", label: "More tired, at home" },
  { key: "restedRoad", label: "More rested, on the road" },
  { key: "neutralRoad", label: "About even, on the road" },
  { key: "tiredRoad", label: "More tired, on the road" },
]

/** How a team's worth adds up: each game adds its state's league-wide lift (`schedule-value.ts`). */
export function worthBreakdown(counts: RestStateCounts): { key: keyof RestStateCounts; label: string; games: number; liftPp: number; wins: number }[] {
  return REST_STATES.map(({ key, label }) => ({
    key, label, games: counts[key], liftPp: REST_STATE_LIFT_PP[key], wins: (counts[key] * REST_STATE_LIFT_PP[key]) / 100,
  }))
}

/** A rest edge is about this share of home court, in whole percent: the per-game size the wins figure needs beside it. */
export const REST_SHARE_PERCENT = Math.round(REST_SHARE_OF_HOME_COURT * 100)

/**
 * The plain verdict (ADR 0017's answer-first rule), from the 95% interval: clearly more, clearly
 * fewer, or about the same as the baseline it is read against. Null when there are too few games.
 */
export function verdict(x: { games: number; wins: number }, basePct: number, who: "home" | "visiting"): string | null {
  if (x.games < MIN_RATE_GAMES) return null
  const ci = winRateInterval(x.wins, x.games)
  if (!ci) return null
  if (ci.lower > basePct) return `Clearly more than any ${who} team`
  if (ci.upper < basePct) return `Clearly fewer than any ${who} team`
  return `About the same as any ${who} team`
}

// ─── Crowded days ─────────────────────────────────────────────────

/** Every calendar day from the first played day to the last, with the days off filled in as no games. */
export function calendarDays(days: readonly SeasonReportDay[]): Pick<SeasonReportDay, "date" | "games" | "backToBacks">[] {
  if (!days.length) return []
  const byDate = new Map(days.map((d) => [d.date, d]))
  const out: Pick<SeasonReportDay, "date" | "games" | "backToBacks">[] = []
  const end = Date.parse(`${days.at(-1)!.date}T12:00:00Z`)
  for (let t = Date.parse(`${days[0].date}T12:00:00Z`); t <= end; t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10)
    const d = byDate.get(date)
    out.push({ date, games: d?.games ?? 0, backToBacks: d?.backToBacks ?? 0 })
  }
  return out
}
