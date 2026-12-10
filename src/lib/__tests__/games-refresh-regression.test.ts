import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { initSlate, slateReducer } from "@/lib/game-slate-machine";
import { buildGameStoryline } from "@/lib/game-storyline";
import { SlateChecked } from "@/components/nights/how-dialog";
import { UpcomingGaps, upcomingMark, upcomingShown } from "@/components/nights/upcoming-gaps";
import type { GameResponse, UpcomingGameWithRA } from "@/types";

const { upcoming } = vi.hoisted(() => ({ upcoming: [] as UpcomingGameWithRA[] }));
vi.mock("swr", () => ({ default: () => ({ data: upcoming }) }));
const game = { id: 1, date: "2026-10-20", season: "2026-27" } as GameResponse;
const ready = () => ({ ...initSlate({ season: "2026-27", fallbackMonth: 10, todayKey: game.date }), selectedDate: game.date, status: "slateReady" as const, games: [game] });

describe("Games authoritative refresh regressions", () => {
  it("keeps the existing slate after a background refresh failure", () => {
    const state = ready();
    const result = slateReducer(state, { type: "SLATE_REJECTED", date: game.date, message: "offline", background: true } as Parameters<typeof slateReducer>[1]);
    expect(result.games).toBe(state.games);
    expect(result.status).toBe("slateReady");
    expect(result.refreshStatus).toBe("error");
  });
  it("retains the last response receipt time and table while refreshing or failing", () => {
    const loaded = slateReducer(ready(), { type: "SLATE_RESOLVED", date: game.date, generation: 0, checkedAt: 123, games: [game] });
    const refreshing = slateReducer(loaded, { type: "SLATE_REFRESH_STARTED", date: game.date, generation: 0 });
    expect(refreshing.games).toBe(loaded.games);
    expect(refreshing.status).toBe("slateReady");
    expect(refreshing.checkedAt).toBe(123);
    const failed = slateReducer(refreshing, { type: "SLATE_REJECTED", date: game.date, generation: 0, background: true, message: "offline" });
    expect(failed.checkedAt).toBe(123);
    expect(failed.games).toBe(loaded.games);
  });
  it("rejects the first A request after A → B → A navigation", () => {
    const first = ready();
    const second = slateReducer(first, { type: "DATE_SELECTED", date: "2026-10-21" });
    const third = slateReducer(second, { type: "DATE_SELECTED", date: game.date });
    const result = slateReducer(third, { type: "SLATE_RESOLVED", date: game.date, generation: 0, games: [game] } as Parameters<typeof slateReducer>[1]);
    expect(result).toBe(third);
  });
});

describe("Big gaps coming up: clock filtering", () => {
  const now = Date.parse("2026-10-20T20:00:00Z");
  const candidate = (id: number, tipOffUtc: string | null, date = "2026-10-21") => ({ gameId: id, date, season: "2026-27", tipOffUtc, homeTeam: { id, abbreviation: `H${id}`, name: "Home", city: `Home${id}` }, awayTeam: { id: id + 10, abbreviation: `A${id}`, name: "Away", city: `Away${id}` }, homeFatigueScore: 0, awayFatigueScore: id, restAdvantageDifferential: 10 - id, predictedAdvantageAbbreviation: `H${id}`, neutralCity: null as string | null, projectedFatigue: true });
  it("removes a tipped candidate and fills its slot from the remaining ranked games", () => {
    const games = [candidate(1, "2026-10-20T20:00:00Z", "2026-10-20"), candidate(2, "2026-10-21T20:00:00Z"), candidate(3, "2026-10-21T21:00:00Z"), candidate(4, "2026-10-21T22:00:00Z")];
    expect(upcomingShown(games, now, null).map((g) => g.gameId)).toEqual([2, 3, 4]);
  });
  it("keeps unknown tip times and removes invalid or elapsed instants", () => {
    expect(upcomingShown([candidate(5, null)], now, null).map((g) => g.gameId)).toEqual([5]);
    expect(upcomingShown([candidate(5, "invalid"), candidate(6, "2026-10-20T19:59:59Z")], now, null)).toEqual([]);
  });
  it("leaves out the night already on screen and any gap under 5", () => {
    expect(upcomingShown([candidate(2, null, "2026-10-20"), candidate(7, null)], now, "2026-10-20")).toEqual([]);
  });
  it("marks only the board's large edge, so a neutral site or a rested visitor never shows", () => {
    const neutral = { ...candidate(2, null), neutralCity: "Mexico City" };
    const visitor = { ...candidate(3, null), predictedAdvantageAbbreviation: "A3" };
    expect(upcomingShown([neutral, visitor, candidate(4, null)], now, null).map((g) => g.gameId)).toEqual([4]);
    expect(upcomingMark(candidate(4, null))).toBe("large");
    expect(upcomingMark(neutral)).toBeNull();
  });
  it("draws each one as a called, large, home gap", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(now));
    upcoming.splice(0, upcoming.length, candidate(2, null));
    const html = renderToStaticMarkup(createElement(UpcomingGaps, { excludeDate: null }));
    // Full names in their own columns, joined by "at".
    expect(html).toContain('<span class="fc-tname">Away2 Away</span></span> <span class="fc-rat">at</span>');
    expect(html).toContain('<span class="fc-tname">Home2 Home</span>');
    expect(html).toContain('data-fc-mark="called" data-fc-venue="home" data-fc-gap="large"');
    vi.useRealTimers();
  });
});

describe("schedule-backed opener explanation", () => {
  const base = { season: "2026-27", awayTeam: { abbreviation: "BOS", name: "Celtics", city: "Boston" }, homeTeam: { abbreviation: "DET", name: "Pistons", city: "Detroit" }, awayFatigue: null, homeFatigue: null };
  it("explains both openers from metadata even when fatigue is missing", () => {
    expect(buildGameStoryline({ ...base, seasonOpeners: { away: true, home: true } } as unknown as GameResponse)).toContain("Season opener for both teams");
  });
  it("does not infer an opener from a genuine zero score or missing fatigue", () => {
    expect(buildGameStoryline({ ...base, homeFatigue: { score: 0 }, seasonOpeners: { away: false, home: false } } as unknown as GameResponse)).toBeNull();
  });
  it("names only the side opening its season", () => {
    const storyline = buildGameStoryline({ ...base, seasonOpeners: { away: true, home: false } } as unknown as GameResponse);
    expect(storyline).toContain("Season opener for the Celtics");
    expect(storyline).toContain("No fatigue data for the Celtics");
    expect(storyline).not.toContain("Pistons");
  });
});


describe("Tonight's quiet refresh notice", () => {
  const notice = { checkedAt: Date.UTC(2026, 9, 20, 20), refreshStatus: "idle" as const, refreshMessage: null, retryRefresh: () => {} };
  it("labels response receipt as a view check without announcing every success", () => {
    const html = renderToStaticMarkup(createElement(SlateChecked, { slate: notice }));
    expect(html).toMatch(/Checked <time dateTime="2026-10-20T20:00:00.000Z"/);
    expect(html).toContain(">4:00 PM ET</time>");
    expect(html).toContain('aria-label="Refresh view"');
    expect(html).not.toContain('role="status"');
  });
  it("keeps the manual refresh button focusable while ignoring repeated activation", () => {
    const html = renderToStaticMarkup(createElement(SlateChecked, { slate: { ...notice, refreshStatus: "refreshing" as const } }));
    expect(html).not.toMatch(/<button\b[^>]*\sdisabled(?:=|[ >])/);
    expect(html).toContain('aria-disabled="true"');
  });
  it("announces failure quietly with a retry while preserving the check time", () => {
    const html = renderToStaticMarkup(createElement(SlateChecked, { slate: { ...notice, refreshStatus: "error", refreshMessage: "offline" } }));
    expect(html).toContain('role="status"');
    expect(html).toContain("Showing the last fetched games");
    expect(html).toContain('aria-label="Try again"');
    expect(html).toMatch(/Checked <time dateTime="2026-10-20T20:00:00.000Z"/);
  });
});
