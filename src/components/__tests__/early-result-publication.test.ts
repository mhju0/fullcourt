import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OfficiatingStudy } from "@/components/studies/officiating-study";
import { HistoryScreen } from "@/components/history/history-screen";
import { buildSeasonReport, type SeasonReportRow } from "@/lib/season-report";
import type { ReviewSeasonSummary } from "@/lib/officiating";

const state = vi.hoisted(() => ({
  search: "", data: {} as Record<string, unknown>, reads: [] as string[],
  errorKey: "",
}));
vi.mock("@/lib/nba-season", async (original) => ({
  ...await original<typeof import("@/lib/nba-season")>(),
  defaultNbaSeason: () => "2026-27",
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/useSeasonUrl", () => ({
  useSeasonUrl: () => ({ season: new URLSearchParams(state.search).get("season") ?? "2026-27", explicit: state.search.includes("season="), setSeason: vi.fn() }),
  usePageQuery: () => ({ params: new URLSearchParams(state.search), update: vi.fn() }),
}));
vi.mock("swr", () => ({ default: (key: string | null) => {
  if (key) state.reads.push(key);
  return { data: key ? state.data[key] : undefined, error: key === state.errorKey ? new Error("Unavailable") : undefined,
    mutate: vi.fn(), isLoading: false };
} }));

const side = (fatigueScore: string) => ({ fatigueScore, travelLegMiles: 0,
  isBackToBack: false, isThreeInFour: false, hasTimeZoneDisplacement: false });
const final: SeasonReportRow = { gameId: 1, date: "2026-10-20", status: "final", homeTeamId: 1,
  awayTeamId: 2, homeScore: 100, awayScore: 90, neutralSite: false, home: side("0"), away: side("5") };
const reportKey = (season: string) => `/api/season-report?season=${season}&schema=home-court-v1`;
const report = (rows = [final]) => ({ ...buildSeasonReport("2026-27", rows), teams: [] });
const summary = (season: string, extra: Partial<ReviewSeasonSummary> = {}): ReviewSeasonSummary => ({
  season, through: "2026-10-20", refreshedAt: "2026-10-21T12:00:00Z", indexSource: "https://official.nba.com/", indexSha256: "a",
  missed: 1, wrong: 0, gameCount: 1, categories: {}, ...extra,
});

beforeEach(() => {
  state.search = "";
  state.reads = [];
  state.errorKey = "";
  state.data = { "/api/season-report-publication": { seasons: ["2024-25", "2026-27"] }, [reportKey("2026-27")]: report() };
});

function officiating(seasons: ReviewSeasonSummary[]) {
  return renderToStaticMarkup(createElement(OfficiatingStudy, {
    seasons, currentSeason: "2026-27", requested: "", game: "", team: "", category: "",
    page: "", errorsOnly: false, checkedAt: null, refreshFailed: false,
  }));
}

describe("early officiating publication", () => {
  it("shows one current review immediately with the review population and refresh time", () => {
    const html = officiating([summary("2025-26", { missed: 12, gameCount: 10 }), summary("2026-27")]);
    expect(html).toContain('value="2026-27" selected=""');
    expect(html).toContain("Season to date");
    expect(html.replace(/<[^>]+>/g, "")).toContain("the league reviewed 1 game and found 1 missed call and 0 wrong whistles");
    expect(html.replaceAll("\u00a0", " ")).toContain("Oct 21, 2026, 8:00 AM ET");
    expect(html).toContain("only the close endings the NBA chose to review");
    expect(html).toContain("1.20");
    expect(state.reads).toContain("/api/officiating/2026-27");
  });
  it("reports no errors without claiming zero missed-call share", () => {
    const html = officiating([summary("2026-27", { missed: 0 })]);
    expect(html).toContain("0 missed calls and 0 wrong whistles");
    expect(html).not.toContain('data-fc-n="0"');
    expect(html).toContain("Not measured");
  });
  it("requests the same publication as the summary counts", () => {
    officiating([summary("2026-27", { publicationHash: "abc123" })]);
    expect(state.reads).toContain("/api/officiating/2026-27?publication=abc123");
  });
  it("marks a measured current-season column as season to date and prints the game count", () => {
    const html = officiating([summary("2025-26", { missed: 30, gameCount: 60 }), summary("2026-27", { gameCount: 3, missed: 11 })]);
    expect(html.match(/class="fc-review-thin"/g)).toHaveLength(1);
    expect(html).toContain("3 games reviewed");
  });
  it("offers a season chooser when the archive is unpublished, without fetching an unpublished season", () => {
    const html = officiating([]);
    expect(html).toContain("No close-game reviews are out yet this season");
    expect(html).toContain("Choose a season and team");
    expect(state.reads).not.toContain("/api/officiating/2026-27");
  });
});

describe("early home-court observations on Does rest matter?", () => {
  const base = { games: 2490, homeWins: 1386, homeWinPct: 55.7, roadWinPct: 44.3 };
  const analysis = (seasonWinRates: unknown[]) => ({
    latestEvidenceDate: "2026-10-23", totalGames: 400, overallWins: 244, overallWinRate: 61,
    thresholds: [], eras: [], venueBaseline: base,
    gapRanges: [{ key: "small", min: 0.5, max: 3, games: 300, restedTeamWins: 180, winPct: 60 },
      { key: "medium", min: 3, max: 5, games: 70, restedTeamWins: 44, winPct: 62.9 },
      { key: "large", min: 5, max: null, games: 30, restedTeamWins: 20, winPct: 66.7 }],
    homeAwayBreakdown: { homeTeamMoreRested: { games: 400, restedTeamWins: 244, winPct: 61 }, awayTeamMoreRested: { games: 100, restedTeamWins: 42, winPct: 42 } },
    seasonWinRates,
  });
  const complete = (season: string, homeBaselinePct: number, winPct: number) => ({ season, homeGames: 1230,
    homeWins: Math.round(12.3 * homeBaselinePct), homeBaselinePct, games: 200, restedTeamWins: 2 * winPct,
    winPct, isComplete: true, latestEvidenceDate: "2026-04-12" });

  it("shows a one-game season so far as its own count, hollow, never as a finished season", () => {
    state.data["/api/analysis"] = analysis([complete("2024-25", 55, 60), complete("2025-26", 56, 62),
      { season: "2026-27", homeGames: 1, homeWins: 0, homeBaselinePct: 0, games: 1, restedTeamWins: 0, winPct: 0,
        isComplete: false, latestEvidenceDate: "2026-10-20" }]);
    const html = renderToStaticMarkup(createElement(HistoryScreen));
    expect(html.replace(/<[^>]+>/g, "")).toContain("2026-27 so far");
    expect(html).toContain("0 of 100 (0 of 1)");
    expect(html.match(/class="fc-st fc-now"/g)).toHaveLength(1);
    // The highs and lows are finished seasons only.
    expect(html.replace(/<[^>]+>/g, "")).toContain("56 of 100 in 2025-26, the most of any finished season, and 55 in 2024-25, the fewest");
  });

  it("keeps a season with no rested home games as not measured, never 0", () => {
    state.data["/api/analysis"] = analysis([complete("2024-25", 55, 60), complete("2025-26", 56, 62),
      { season: "2026-27", homeGames: 28, homeWins: 13, homeBaselinePct: 46.4, games: 0, restedTeamWins: 0, winPct: 0,
        isComplete: false, latestEvidenceDate: "2026-10-23" }]);
    const html = renderToStaticMarkup(createElement(HistoryScreen));
    expect(html).toContain("46 of 100 (13 of 28)");
    expect(html).toMatch(/<tr><th scope="row"><span class="fc-nb">2026-27<\/span><span class="fc-s">so far<\/span><\/th><td><span class="fc-v" data-fc-rate="" data-fc-n="28">46.4%<\/span>.*?<td><span data-fc-missing="">/);
  });

  it("reads an older response without home figures as not measured rather than zero", () => {
    state.data["/api/analysis"] = analysis([{ season: "2024-25", games: 200, restedTeamWins: 120, winPct: 60, homeBaselinePct: 55 }]);
    const html = renderToStaticMarkup(createElement(HistoryScreen));
    expect(html).toContain("No season has a home figure yet.");
    expect(html).not.toMatch(/[^0-9]0 of 100/);
  });
});
