import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { LeagueScreen } from "@/components/league/league-screen"
import { buildSeasonReport, type SeasonReportRow } from "@/lib/season-report"

// Moved from the Season Report's checks (early-result-publication.test.ts) when League replaced /season.

const state = vi.hoisted(() => ({
  search: "", data: {} as Record<string, unknown>, reads: [] as string[], errorKey: "",
}))
vi.mock("@/lib/nba-season", async (original) => {
  const real = await original<typeof import("@/lib/nba-season")>()
  // Pinned so the newest season stays 2026-27 whatever the date.
  return { ...real, browsableSeasons: () => real.NBA_SEASONS.filter((s) => s <= "2026-27") }
})
vi.mock("@/hooks/useSeasonUrl", () => ({
  useSeasonUrl: (fallback: string) => {
    const requested = new URLSearchParams(state.search).get("season")
    return { season: requested ?? fallback, explicit: requested !== null, setSeason: vi.fn(), fallbackNote: null }
  },
  usePageQuery: () => ({ params: new URLSearchParams(state.search), update: vi.fn() }),
}))
vi.mock("swr", () => ({ default: (key: string | null) => {
  if (key) state.reads.push(key)
  return { data: key ? state.data[key] : undefined, error: key === state.errorKey ? new Error("Unavailable") : undefined, mutate: vi.fn(), isValidating: false }
} }))

const side = (fatigueScore: string) => ({ fatigueScore, travelLegMiles: 0, isBackToBack: false, isThreeInFour: false, hasTimeZoneDisplacement: false })
const final: SeasonReportRow = {
  gameId: 1, date: "2026-10-20", status: "final", homeTeamId: 1, awayTeamId: 2, homeScore: 100, awayScore: 90, neutralSite: false, home: side("0"), away: side("5"),
}
const reportKey = (season: string) => `/api/season-report?season=${season}`
const report = (season = "2026-27", rows = [final]) => ({ ...buildSeasonReport(season, rows), teams: [] })
const render = () => renderToStaticMarkup(createElement(LeagueScreen))

beforeEach(() => {
  state.search = ""
  state.reads = []
  state.errorKey = ""
  state.data = { "/api/season-report-publication": { seasons: ["2024-25", "2026-27"] }, [reportKey("2026-27")]: report() }
})

describe("League's season so far, as the Season Report published it", () => {
  it("opens on the first current result and prints the rate with its count", () => {
    const html = render()
    expect(html).toContain('value="2026-27" selected=""')
    expect(html).toContain("100 of 100 (1 of 1)")
    expect(html).toContain("Too few games to read yet.")
    expect(html).not.toContain("95% interval")
  })

  it("tells a missing rested-home sample from a real zero-win sample", () => {
    state.data[reportKey("2026-27")] = report("2026-27", [{ ...final, away: side("0") }])
    expect(render()).toContain("No home team has had more rest yet.")
    state.data[reportKey("2026-27")] = report("2026-27", [{ ...final, homeScore: 90, awayScore: 100 }])
    expect(render()).toContain("0 of 100 (0 of 1)")
  })

  it("keeps an unpublished current season named in the address on hold, and falls back only without one", () => {
    state.data["/api/season-report-publication"] = { seasons: ["2024-25"] }
    state.search = "season=2026-27"
    let html = render()
    expect(html).toContain("2026-27 results are not published yet.")
    expect(html).toContain('href="/league?season=2024-25#so-far"')
    expect(state.reads).not.toContain(reportKey("2026-27"))
    state.search = ""
    state.data[reportKey("2024-25")] = report("2024-25", [{ ...final, date: "2024-10-25" }])
    html = render()
    expect(html).toContain('value="2024-25" selected=""')
    expect(html).toContain("2026-27 results are awaiting publication")
  })

  it("offers a way back from a failed publication check without calling the season unpublished", () => {
    state.errorKey = "/api/season-report-publication"
    state.search = "season=2026-27"
    const html = render()
    expect(html).toContain("Check again")
    expect(html).not.toContain("not published yet")
    expect(html).not.toContain("data-fc-rate")
    expect(state.reads).not.toContain(reportKey("2026-27"))
  })

  it("waits for publication before choosing a season when the address names none", () => {
    delete state.data["/api/season-report-publication"]
    const html = render()
    expect(html).toContain("Loading the league")
    expect(state.reads.filter((k) => k.startsWith("/api/schedule-disparity") || k.startsWith("/api/season-report?"))).toEqual([])
  })

  it("does not ask for a ranking of a season that cannot be ranked", () => {
    state.search = "season=2019-20"
    state.data["/api/season-report-publication"] = { seasons: ["2019-20", "2026-27"] }
    const html = render()
    expect(html).toContain("2019-20 can&#x27;t be ranked.")
    expect(html).toContain("Orlando bubble")
    expect(state.reads.some((k) => k.startsWith("/api/schedule-disparity"))).toBe(false)
  })
})
