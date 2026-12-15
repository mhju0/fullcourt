import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "../season-report/route";
import { CACHE } from "@/lib/api-route";
import { NBA_SEASONS } from "@/lib/nba-season";
import { getSeasonReport } from "@/lib/season-report-server";

vi.mock("@/lib/season-report-server", () => ({ getSeasonReport: vi.fn() }));

// browsableSeasons() reads the real ET clock. Pin it, as schedule-disparity.test.ts does, so
// this file tests the route's contract and not the calendar.
vi.mock("@/lib/nba-season", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/nba-season")>();
  const upcoming = actual.nextSeasonLabel(actual.NBA_SEASONS[actual.NBA_SEASONS.length - 1]);
  return { ...actual, browsableSeasons: () => [...actual.NBA_SEASONS, upcoming] };
});

const mockGet = vi.mocked(getSeasonReport);
const LATEST_SEASON = NBA_SEASONS[NBA_SEASONS.length - 1];
const report = { season: LATEST_SEASON } as Awaited<ReturnType<typeof getSeasonReport>>;
const req = (search = "") => new NextRequest(`http://localhost/api/season-report${search}`);

describe("GET /api/season-report", () => {
  beforeEach(() => { mockGet.mockReset(); mockGet.mockResolvedValue(report); });

  it("defaults to the newest season with data and caches as in-season", async () => {
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(CACHE.inSeason);
    expect(await res.json()).toEqual({ data: report, error: null });
    expect(mockGet).toHaveBeenCalledExactlyOnceWith(LATEST_SEASON);
  });

  it("treats an empty season like an absent one and passes a named season through", async () => {
    await GET(req("?season="));
    await GET(req(`?season=${NBA_SEASONS[0]}`));
    expect(mockGet.mock.calls).toEqual([[LATEST_SEASON], [NBA_SEASONS[0]]]);
  });

  it("refuses a season nobody can browse before any read", async () => {
    for (const season of ["banana", "1899-00", "2099-00", "2024-25'--"]) {
      const res = await GET(req(`?season=${encodeURIComponent(season)}`));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ data: null, error: "Invalid season" });
    }
    expect(mockGet).not.toHaveBeenCalled();
  });

  it("answers a failed read in production with an uncached 500 that carries no internal detail", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mockGet.mockRejectedValue(new Error("connect ECONNREFUSED db.internal:6543"));
    const res = await GET(req());
    expect(res.status).toBe(500);
    expect(res.headers.get("cache-control")).toBeNull();
    const body = await res.json();
    expect(body.data).toBeNull();
    expect(body.error).not.toMatch(/ECONNREFUSED|db\.internal/);
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
    vi.unstubAllEnvs();
  });
});
