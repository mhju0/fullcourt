import { PublicApiError } from "@/lib/api-errors";
import {
  getRegularSeasonScheduleForDisparity,
  getSeasonGamesStamp,
  getTeamDirectory,
} from "@/lib/db/queries";
import { isHeldGame } from "@/lib/game-status";
import { teamStrips } from "@/lib/league-strip";
import { computeScheduleDisparity, seasonRankability } from "@/lib/schedule-disparity";
import { createStampedCache, seasonCacheMaxAgeMs } from "@/lib/stamped-cache";
import { teamLabeller } from "@/lib/team-labels";
import type { ScheduleDisparityResponse, ScheduleDisparityTeam } from "@/types";

/**
 * Assemble a season's Schedule Disparity payload: fetch its regular-season games, compute the
 * figures, and label each team.
 *
 * Read-only — this module writes nothing and no other query reads anything it produces.
 *
 * Held until the stamp moves or max age expires, like the Season Report: this reads
 * every game in a season with no LIMIT and reduces them in JS. `getSeasonGamesStamp` is the
 * right stamp: it tracks published regular coverage and an all-season physical-context digest.
 * A changed Cup fixture therefore invalidates derived rest/density without becoming a ranked
 * regular-season target. The stamp is season-scoped rather than the backtest's: this module reads scheduled games, not
 * only final ones, and reporting on a schedule before it is played is the whole point.
 *
 * Unbounded because the key set is closed — the route validates against
 * `rankableSeasons(browsableSeasons())`, so a reader cannot invent a season.
 */
export const getScheduleDisparity = createStampedCache<string, ScheduleDisparityResponse>({
  readStamp: getSeasonGamesStamp,
  maxAgeMs: seasonCacheMaxAgeMs,
  load: buildScheduleDisparity,
});

async function buildScheduleDisparity(
  season: string
): Promise<ScheduleDisparityResponse> {
  // Sequential: one connection in production (pool.ts).
  const games = await getRegularSeasonScheduleForDisparity(season);
  const directory = await getTeamDirectory();

  // Refuse rather than mislead. This module's whole output is a ranking of teams against each
  // other, so a season where they played unequal numbers of games produces a table that looks
  // like a finding and is an artefact of exposure. The message carries the counts because a
  // reader who asked for a season and got nothing is owed the reason.
  //
  // Thrown as a `PublicApiError` because that is the only shape `api-errors.ts` lets reach the
  // browser — a plain `Error` here is indistinguishable from a Drizzle failure and is replaced
  // by the generic message in production, which silently unwrote the reason above. 422 rather
  // than 400: the request was understood and the season is valid, and there is no ranking to give.
  const rankability = seasonRankability(games);
  if (!rankability.rankable && games.some(game => !game.contextOnly)) {
    throw new PublicApiError(
      `${season} cannot be ranked: teams played between ${rankability.fewestGames} and ` +
        `${rankability.mostGames} games. Schedule edge compares teams within a season, so an ` +
        `unequal number of games moves a team's total without the schedule having favoured anyone.`,
      422
    );
  }

  const result = computeScheduleDisparity(season, games);
  const label = teamLabeller(directory);
  // League's season rows: the published games each team plays, in date order, marked as Team marks them.
  const strips = teamStrips(games.filter((g) => !g.contextOnly && !isHeldGame(g.status)));

  // Mapped field by field rather than spread: the module's result is deliberately wider than
  // the response, and a spread would quietly ship every future metric it gains.
  const teams: ScheduleDisparityTeam[] = result.teams.map((t) => {
    const { abbreviation, name } = label(t.teamId);
    return {
      teamId: t.teamId,
      abbreviation,
      name,
      netRestEdge: t.netRestEdge,
      favorableGames: t.favorableGames,
      unfavorableGames: t.unfavorableGames,
      netEdgeGames: t.netEdgeGames,
      scheduleValueWins: t.scheduleValueWins,
      bigFavorableGames: t.bigFavorableGames,
      bigUnfavorableGames: t.bigUnfavorableGames,
      backToBackEdge: t.backToBackEdge,
      threeInFourEdge: t.threeInFourEdge,
      strip: strips.get(t.teamId)?.strip ?? "",
      stripNext: strips.get(t.teamId)?.next ?? -1,
    };
  });

  return {
    season: result.season,
    provisional: result.provisional,
    missingFixtureGames: result.missingFixtureGames,
    // The season's own data date, read off the same games every figure above came from — not
    // the date this response was built, which is what used to sit here under the same `AS OF`
    // label the /analysis data stamp wears. Nothing about freshness is lost by the change:
    // the held response is keyed on `getSeasonGamesStamp(season)`, so a held value is proof
    // the inputs have not moved, which is the guarantee the build date was standing in for.
    latestFinalDate: result.latestFinalDate,
    scheduledGames: result.scheduledGames,
    teams,
    league: {
      delta: result.league.delta,
      gamesWithAnyEdge: result.league.gamesWithAnyEdge,
      gamesWithThreePlusEdge: result.league.gamesWithThreePlusEdge,
      countedGames: result.league.countedGames,
      measuredGames: result.league.measuredGames,
      projectedGames: result.league.projectedGames,
    },
  };
}
