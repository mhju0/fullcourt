import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ShotValueScreen } from "@/components/shot-value/shot-value-screen"
import type { ShotQualityCell, ShotQualityResponse } from "@/types"

const state = vi.hoisted(() => ({ search: "", data: {} as Record<string, unknown>, errors: {} as Record<string, Error>, reads: [] as string[] }))
vi.mock("@/hooks/useSeasonUrl", () => ({ usePageQuery: () => ({ params: new URLSearchParams(state.search), update: vi.fn() }) }))
vi.mock("swr", () => ({ default: (key: string | null) => {
  if (key) state.reads.push(key)
  return { data: key ? state.data[key] : undefined, error: key ? state.errors[key] : undefined, isLoading: false, isValidating: false, mutate: vi.fn() }
} }))

const m = (e: number) => ({ pMake: e, expectedEfg: e, xpps: e * 2 })
const cell = (cellX: number, cellY: number, fga: number, zoneBasic: string | null, base: number | null, gbm: number | null): ShotQualityCell => ({
  cellX, cellY, zoneBasic, zoneRange: null, zoneArea: null, fga, fgm: 0, fg3a: 0, fg3m: 0, baseline: base === null ? null : m(base), gbm: gbm === null ? null : m(gbm),
})
const cells = [cell(0, 0, 100, "Restricted Area", 0.62, 0.66), cell(12, 8, 80, "Mid-Range", 0.38, 0.36), cell(0, 25, 120, "Above the Break 3", 0.53, 0.52)]
function response(season: string, c: ShotQualityCell[], source: "database" | "nba-web-snapshot" = "database"): ShotQualityResponse {
  return { season, latestPublishedSeason: "2026-27", previousPublishedSeason: "2025-26", activeModel: "gbm-v1", cells: c,
    meta: { cellCount: c.length, totalFga: c.reduce((a, x) => a + x.fga, 0), publication: source === "database" ? undefined : {
      source, checkedAt: "2026-11-01T12:00:00Z", updateStatus: "current", generatedAt: "2026-11-01T12:00:00Z",
      firstGameDate: "2026-10-20", lastGameDate: "2026-10-31", gameCount: 120, droppedShotCount: 12,
    } } } as ShotQualityResponse
}
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ")
const render = () => renderToStaticMarkup(createElement(ShotValueScreen))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-11-02T12:00:00Z"))
  Object.assign(state, { search: "", data: {}, errors: {}, reads: [] })
})
afterEach(() => vi.useRealTimers())

describe("Shot value", () => {
  it("opens on the latest season with one request, and says model values are not ready yet", () => {
    state.data["/api/shot-quality"] = response("2026-27", cells.map((c) => ({ ...c, zoneBasic: null, baseline: null, gbm: null })), "nba-web-snapshot")
    const html = render()
    expect(state.reads).toEqual(["/api/shot-quality"])
    expect(html).toContain('<option value="2026-27" selected="">')
    expect(text(html)).toContain("Shot locations for 2026-27 are in, but what each spot is worth is not ready yet.")
    expect(html).toContain("ct-cell sv-g")
    expect(html).toContain("data-fc-missing")
    expect(text(html)).toContain("NBA.com play-by-play, 120 games")
    expect(html).not.toContain("data-fc-rate")
  })

  it("reads an old Shot quality link and gives every rate its count", () => {
    state.search = "season=2024-25&mode=diff"
    state.data["/api/shot-quality?season=2024-25"] = response("2024-25", cells)
    const html = render()
    expect(state.reads).toEqual(["/api/shot-quality?season=2024-25"])
    expect(html).toContain('aria-pressed="true">Difference</button>')
    expect(text(html)).toContain("The two models differ most at the rim, by 4.0 percentage points on average.")
    expect(html).toMatch(/data-fc-rate="" data-fc-n="100">\+4\.0 pp/)
    expect(text(html)).toContain("A difference alone does not say which model is better.")
  })

  it("shows two seasons on one scale when one is picked to compare", () => {
    state.search = "a=2024-25&b=2005-06"
    state.data["/api/shot-quality?season=2024-25"] = response("2024-25", cells)
    state.data["/api/shot-quality?season=2005-06"] = response("2005-06", cells.map((c) => ({ ...c, fga: c.fga * 2 })))
    const html = render()
    expect(state.reads).toEqual(["/api/shot-quality?season=2024-25", "/api/shot-quality?season=2005-06"])
    expect(html).toContain('data-side="b"')
    expect(text(html)).toContain("40% of attempts in 2024-25 were threes, against 40% in 2005-06.")
    expect(text(html)).toContain("Both seasons use the same color scale")
  })

  it("says when a season has no map, and offers the latest", () => {
    state.search = "a=2026-27"
    state.data["/api/shot-quality?season=2026-27"] = { ...response("2026-27", []), latestPublishedSeason: "2025-26" }
    const unpublished = text(render())
    expect(unpublished).toContain("The 2026-27 shot map has not been published yet.")
    expect(unpublished).toContain("View the latest season, 2025-26")
    state.search = "a=2027-28"
    state.reads = []
    render()
    expect(state.reads).toEqual(["/api/shot-quality"])
    state.search = "season=1899-00"
    state.data["/api/shot-quality"] = response("2026-27", cells)
    expect(text(render())).toContain("1899-00 is not on this map. Showing the latest season.")
  })

  it("says the comparison is incomplete when the location model misses squares", () => {
    state.search = "a=2014-15&model=diff"
    state.data["/api/shot-quality?season=2014-15"] = response("2014-15", cells.map((c, i) => (i === 1 ? { ...c, gbm: null } : c)))
    const html = text(render())
    expect(html).toContain("Model comparison incomplete")
    expect(html).toContain("The two models cannot be fully compared for 2014-15.")
  })

  it("shows the failure with a way to try again", () => {
    state.errors["/api/shot-quality"] = new Error("Database unavailable")
    const html = render()
    expect(html).toContain('role="alert"')
    expect(text(html)).toContain("Database unavailable")
    expect(text(html)).toContain("Try again")
  })
})
