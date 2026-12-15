import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "../officiating/report/route";
import { loadOfficiatingPublication } from "@/lib/officiating-publication-server";

vi.mock("@/lib/officiating-publication-server", () => ({ loadOfficiatingPublication: vi.fn() }));

const mockLoad = vi.mocked(loadOfficiatingPublication);
type Loaded = Awaited<ReturnType<typeof loadOfficiatingPublication>>;

const PUBLICATION = "a".repeat(64);
const SOURCE = "b".repeat(64);
const GAME = "0022600001";
const SEASON = "2026-27";
const detail = { id: GAME, sha256: SOURCE, crew: ["Official A"], source: "https://official.nba.com/l2m/x", events: [] };
const loaded = (season = SEASON) => ({
  seasons: [],
  publication: { status: "published" },
  snapshot: { season: { season, games: [{ id: GAME, sha256: SOURCE }] }, details: { [`${GAME}-${SOURCE.slice(0, 16)}`]: detail } },
}) as unknown as Loaded;
const query = { publication: PUBLICATION, season: SEASON, game: GAME, source: SOURCE };
const req = (params: Record<string, string>) =>
  new NextRequest(`http://localhost/api/officiating/report?${new URLSearchParams(params)}`);

describe("GET /api/officiating/report", () => {
  beforeEach(() => { mockLoad.mockReset(); mockLoad.mockResolvedValue(loaded()); });

  it("serves one game's report from the pinned publication as immutable", async () => {
    const res = await GET(req(query));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(detail);
    expect(res.headers.get("cache-control")).toBe("public, max-age=86400, immutable");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(mockLoad).toHaveBeenCalledExactlyOnceWith(PUBLICATION);
  });

  it.each([
    ["a missing publication", { ...query, publication: "" }],
    ["a publication that is not a hash", { ...query, publication: "../manifest" }],
    ["an upper-case hash", { ...query, publication: "A".repeat(64) }],
    ["a season out of shape", { ...query, season: "2026" }],
    ["a game id that is not a regular-season id", { ...query, game: "0042600001" }],
    ["a source that is not a hash", { ...query, source: "b".repeat(63) }],
  ])("refuses %s before reading anything", async (_label, params) => {
    const res = await GET(req(params));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid report" });
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it("answers 404, uncached, when the publication does not hold that report", async () => {
    const missing: [string, Loaded, Record<string, string>][] = [
      ["no snapshot", { ...loaded(), snapshot: null } as Loaded, query],
      ["another game", loaded(), { ...query, game: "0022600002" }],
      ["another source hash", loaded(), { ...query, source: "c".repeat(64) }],
      ["a snapshot for another season", loaded("2025-26"), query],
    ];
    for (const [label, value, params] of missing) {
      mockLoad.mockResolvedValue(value);
      const res = await GET(req(params));
      expect(res.status, label).toBe(404);
      expect(await res.json(), label).toEqual({ error: "Report unavailable" });
      expect(res.headers.get("cache-control"), label).toBeNull();
    }
  });
});
