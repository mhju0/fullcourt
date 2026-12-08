import { isProjectedFatigue } from "@/lib/fatigue-provenance";
import { restEdgeSize } from "@/lib/rest-edge";
import type { GameDateCount, RestAdvantage } from "@/types";

export interface DatedBoardGame {
  date: string;
  /** The rest advantage the board shows for the game, or null when it shows none. */
  restAdvantage: RestAdvantage | null;
  /** The city of a neutral-site game, or null. */
  neutralCity: string | null;
}

/**
 * The date index's counts per date: every game the board publishes, how many of them have a rest
 * advantage the board shows, and how many have a clear rest gap with the rested team at home, the
 * games the board marks (`restEdgeSize`: `isCalledSide` and a gap of 3 or more). A date after the
 * season's first unplayed date (`firstUnplayedDate`) has projected counts, which the date picker
 * labels so. Oldest date first.
 */
export function countGamesByDate(games: readonly DatedBoardGame[], firstUnplayedDate: string | null = null): GameDateCount[] {
  const byDate = new Map<string, GameDateCount>();
  for (const game of games) {
    const entry = byDate.get(game.date) ?? {
      date: game.date, gameCount: 0, clearHomeRested: 0, measuredGames: 0,
      projected: isProjectedFatigue(game.date, firstUnplayedDate),
    };
    entry.gameCount += 1;
    if (game.restAdvantage !== null) entry.measuredGames += 1;
    if (restEdgeSize(game.restAdvantage, game.neutralCity) !== null) entry.clearHomeRested += 1;
    byDate.set(game.date, entry);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
