import { describe, expect, it } from "vitest";
import { readSlateUrl, slateUrl } from "@/lib/game-slate-url";

const read = (search: string) => readSlateUrl(search, "2025-26", "2026-09-07");

describe("Games URL selection", () => {
  it("uses explicit historical selection before the offseason default", () => {
    expect(read("?season=2024-25&date=2024-12-25")).toEqual({ season: "2024-25", date: "2024-12-25" });
    expect(read("?date=2023-12-25")).toEqual({ season: "2023-24", date: "2023-12-25" });
  });
  it("preserves the explicit season for the bubble's October games", () => {
    expect(read("?season=2019-20&date=2020-10-01")).toEqual({ season: "2019-20", date: "2020-10-01" });
  });
  it.each(["2024-02-30", "invalid", "2024-2-01", "9999-12-31"])("rejects invalid or unsupported date %s", date => {
    expect(read(`?date=${date}`).date).toBeNull();
  });
  it("rejects a date from an unrelated year", () => {
    expect(read("?season=2024-25&date=2020-12-25")).toEqual({ season: "2024-25", date: null });
  });
  it("preserves density, unrelated parameters and anchors", () => {
    expect(slateUrl("https://example.com/?view=deep&x=1#matchups", "2024-25", "2024-12-24").href)
      .toBe("https://example.com/?view=deep&x=1&date=2024-12-24#matchups");
  });

  it("writes the date alone, keeps season only when the date cannot imply it, and leaves tonight bare", () => {
    expect(slateUrl("https://example.com/?season=2024-25&date=2024-12-25", "2024-25", "2024-12-24").href)
      .toBe("https://example.com/?date=2024-12-24");
    // The 2020 bubble ran 2019-20 into October, where a date alone reads as the next season.
    expect(slateUrl("https://example.com/", "2019-20", "2020-08-14").search).toBe("?date=2020-08-14");
    expect(slateUrl("https://example.com/", "2019-20", "2020-10-11").search).toBe("?season=2019-20&date=2020-10-11");
    expect(slateUrl("https://example.com/?game=5", "2026-27", "2026-10-20", "2026-10-20").href).toBe("https://example.com/?game=5");
    expect(slateUrl("https://example.com/?date=2026-10-19&game=5", "2026-27", "2026-10-20", "2026-10-20").href).toBe("https://example.com/");
  });
});
