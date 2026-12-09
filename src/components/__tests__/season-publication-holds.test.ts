import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShootingScreen } from "@/components/studies/shooting-screen";
import type { PlayerRestPayload } from "@/lib/player-rest";

const state = vi.hoisted(() => ({
  search: "", ready: false, failure: false,
  data: {} as Record<string, unknown>, reads: [] as string[],
}));
vi.mock("@/hooks/useSeasonUrl", () => ({
  usePageQuery: () => ({ params: new URLSearchParams(state.search), update: vi.fn() }),
}));
vi.mock("swr", () => ({ default: (key: string | null) => {
  if (key) state.reads.push(key);
  return { data: key ? state.data[key] : undefined, isLoading: false };
} }));

const playerPayload: PlayerRestPayload = {
  generated: "2026-11-01", names: ["Test Player"], teams: ["BOS"],
  seasons: [
    [0, 2025, 0, 25, 70, 1000, 50, 200, 48, 300, 52, 1000, 192, 312, 2000, 384, 624],
    [0, 2026, 0, 26, 5, 98765, 65, 100, 60, 100, 70],
  ],
  shrunk: [[0, 99.99, 1.5, 88.88]],
};
function renderPlayer() { return renderToStaticMarkup(createElement(ShootingScreen)); }
const text = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'").replace(/&quot;/g, '"');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-19T12:00:00Z"));
  state.search = "";
  state.ready = false;
  state.failure = false;
  state.reads = [];
  state.data = { "/api/player-rest": playerPayload };
});

afterEach(() => vi.useRealTimers());

describe("observed player publications on Shooting by rest", () => {
  it("lists historical careers without the current season's rows, and says the season is not in them", () => {
    state.data["/api/player-rest"] = { ...playerPayload, overlayYears: [2026],
      publications: { "2026-27": { season: "2026-27", through: "2026-10-22", observedGames: 16, expectedGames: 16, missingGameIds: [] } },
      seasons: [playerPayload.seasons[0], [0, 2026, 0, 26, 1, 1, 150, 0, 0, 0, 0, 3, 0, 0, 9, 0, 0]] };
    state.search = "vol=all";
    const html = renderPlayer();
    expect(html).toContain('data-testid="player-row"');
    expect(html).not.toContain("98,765");
    expect(text(html)).toContain("2026-27 is not in these career figures yet. After 16 games");
    expect(text(html)).toContain("2026-27 so far: 16 games through 2026-10-22, 1 player.");
  });

  it("opens an unmatched current player's single observed season, with no career line", () => {
    state.data["/api/player-rest"] = { ...playerPayload, names: ["Test Player", "Current Player"], playerIds: ["nba:1", "espn:9"],
      seasonOnlyPlayers: [1], overlayYears: [2026], seasons: [playerPayload.seasons[0], [1, 2026, 0, 26, 1, 1, 150, 0, 0, 0, 0, 3, 0, 0, 9, 0, 0]] };
    state.search = "player=espn%3A9";
    const html = text(renderPlayer());
    expect(html).toContain("Current Player has no season with enough shots in both groups.");
    expect(html).toContain("there is no career line yet");
    state.search = "vol=all";
    expect(text(renderPlayer())).not.toContain("Current Player");
  });

  it("opens a joined current player's whole record, keeping the career historical", () => {
    state.data["/api/player-rest"] = { ...playerPayload, playerIds: ["nba:1"], overlayYears: [2026],
      seasons: [playerPayload.seasons[0], [0, 2026, 0, 26, 1, 1, 150, 0, 0, 0, 0, 3, 0, 0, 9, 0, 0]] };
    state.search = "player=nba%3A1";
    const html = renderPlayer();
    expect(html.match(/<tr( class="fc-thin")?><th scope="row">/g)).toHaveLength(2);
    expect(text(html)).toContain("2026-27 is not in them yet.");
    expect(text(html)).toContain("2026-27BOS, 1 game, so far");
  });

  it("says when a refresh failed and still shows the last verified careers", () => {
    state.data["/api/player-rest"] = { ...playerPayload, refresh: { status: "failed", checkedAt: null, publishedAt: null } };
    state.search = "vol=all";
    const html = renderPlayer();
    expect(html).toContain("Some season data could not be refreshed. Showing the last verified figures.");
    expect(html).toContain('data-testid="player-row"');
  });
});
