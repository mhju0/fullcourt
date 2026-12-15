import { format, parseISO, subDays } from "date-fns";
import { rowToRecentGame } from "./fatigue-recent-games";
import { seasonTravelLegs, travelLegKey, type TravelGameRow } from "./season-travel";
import type { StripDay, TeamStrip } from "@/types";

export type { StripDay, TeamStrip };

/**
 * A team's last days before a game, for the week strip (ADR 0017, amended by D-197): the 7 days
 * before tip-off, so the strip shows 8 columns with tonight and covers the same 7 days as the
 * board's games-in-7-days and travel figures.
 *
 * Every game the schedule holds counts, played or not, as the fatigue model counts them
 * (`WORKLOAD_STATUSES`). Each leg is the miles flown into that game under the model's own leg
 * rule (`seasonTravelLegs`): venue to venue, no flight home between games, nothing within one
 * building. Nothing here is a score or a call; the strip draws the days and the board's
 * `restAdvantage` stays the only verdict.
 */
export const STRIP_DAYS_BEFORE = 7;

/**
 * How far back the reader loads games so the first leg inside the strip starts from the right
 * arena. A team idle for this long starts from its own arena, as in the fatigue model.
 */
export const STRIP_LOOKBACK_DAYS = 30;

export type StripGameRow = TravelGameRow & { status: string };

/** The first date inside the strip for a game on `gameDate` (YYYY-MM-DD). */
export function stripStartDate(gameDate: string): string {
  return format(subDays(parseISO(gameDate), STRIP_DAYS_BEFORE), "yyyy-MM-dd");
}

/** The first date the reader must load for a game on `gameDate`. */
export function stripLookbackStart(gameDate: string): string {
  return format(subDays(parseISO(gameDate), STRIP_LOOKBACK_DAYS), "yyyy-MM-dd");
}

/**
 * One team's strip for one game.
 *
 * `rows` are the physical games from `stripLookbackStart(gameDate)` through `gameDate`, for this
 * team at least, tonight's game included; held games (postponed, cancelled) must already be left
 * out. Rows for other teams are ignored.
 */
export function teamStrip(
  rows: readonly StripGameRow[],
  teamId: number,
  gameId: number,
  gameDate: string
): TeamStrip {
  const own = rows
    .filter((row) => (row.homeTeamId === teamId || row.awayTeamId === teamId) && String(row.date) <= gameDate)
    .map((row) => ({ ...row, date: String(row.date) }));
  const legs = seasonTravelLegs(own);
  const start = stripStartDate(gameDate);

  const days = own
    .filter((row) => row.gameId !== gameId && row.date >= start && row.date < gameDate)
    .sort((a, b) => a.date.localeCompare(b.date) || a.gameId - b.gameId)
    .map((row): StripDay => ({
      date: row.date,
      opponent: row.homeTeamId === teamId ? row.awayAbbr : row.homeAbbr,
      home: rowToRecentGame(row, teamId).isHome,
      neutralCity: row.neutralSite ? row.neutralVenueCity ?? null : null,
      miles: Math.round(legs.get(travelLegKey(row.gameId, teamId)) ?? 0),
      played: row.status === "final",
      overtime: row.status === "final" && row.overtimePeriods > 0,
    }));

  const tonight = legs.get(travelLegKey(gameId, teamId));
  return { days, tonightMiles: tonight === undefined ? null : Math.round(tonight) };
}
