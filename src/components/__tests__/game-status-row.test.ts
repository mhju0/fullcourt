import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { WhenText } from "@/components/nights/game-parts";
import type { GameResponse } from "@/types";

// The game's status line on Tonight and Game (ADR 0017), the successor of the old explorer's
// status row: the final score with its overtimes, held games with no stale score, and no
// in-game score while a game is on.
const TIP = "2026-11-01T23:30:00Z";
const game = (over: Partial<GameResponse>) => ({
  status: "scheduled", tipOffUtc: TIP, tipOffEt: "7:30 PM ET", homeScore: null, awayScore: null,
  homeTeam: { abbreviation: "BOS", city: "Boston", name: "Celtics" }, awayTeam: { abbreviation: "POR", city: "Portland", name: "Trail Blazers" },
  ...over,
}) as unknown as GameResponse;
const text = (g: GameResponse, now = Date.parse(TIP) + 60_000) =>
  renderToStaticMarkup(createElement(WhenText, { game: g, now })).replace(/<[^>]+>/g, "");

describe("game status line", () => {
  it.each([[undefined, ""], [0, ""], [1, " (OT)"], [2, " (2OT)"], [5, " (5OT)"]])("writes a final with %s overtimes", (overtimePeriods, words) => {
    expect(text(game({ status: "final", homeScore: 141, awayScore: 135, overtimePeriods: overtimePeriods as number | undefined }))).toBe(`Final: Portland 135, Boston 141${words}`);
  });

  it.each([["postponed", "Postponed"], ["cancelled", "Cancelled"]])("shows %s with no stale provider score", (status, label) => {
    const line = text(game({ status, homeScore: 99, awayScore: 98 }));
    expect(line).toBe(label);
    expect(line).not.toMatch(/99|98|Live/);
  });

  it("keeps an in-progress score unpublished", () => {
    const line = text(game({ status: "in_progress", homeScore: 99, awayScore: 98 }));
    expect(line).toContain("Live");
    expect(line).not.toContain("99");
  });
});
