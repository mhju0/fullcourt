/**
 * Project fatigue and open predictions across a season's **unplayed** games.
 *
 * ── Why this is a separate script from `backfill_fatigue.ts` ────────────────────────────────
 *
 * `backfill_fatigue.ts` must never be pointed at a season that has not started. It scores every
 * game against `fetchRecentGamesForTeam`'s default basis — prior games that are `final` — so on
 * an unseen season every team has no prior game, every score comes back 0, and `buildRestAdvantage`
 * reads those zeros as a *measured dead heat*. That is not hypothetical: it was done to 2026-27 on
 * 2026-08-18 and printed "EVEN 0.0" across all 1,200 fixtures before the rows were deleted.
 *
 * This script asks the other question, and asks it explicitly: **if this schedule is played as
 * published, what does the fatigue look like?** It passes the `"scheduled"` basis, so prior games
 * are taken from the schedule rather than from results.
 *
 * ── What is and is not projected ────────────────────────────────────────────────────────────
 *
 * Every input the model takes is schedule-derived — rest days, travel legs, back-to-back,
 * 3-in-4, 4-in-6, density windows, altitude, time-zone displacement, road-trip length — **except
 * two, which are results**:
 *
 *   prior-game overtime  → 0     (no OT penalty)
 *   prior-game margin    → null  (no blowout discount)
 *
 * So a projected number differs from the eventual measured one only where the previous game went
 * to overtime or was a blowout. Everything else is already final the day the schedule is published.
 *
 * Nothing marks a row as projected in the database, and nothing should: a fatigue row belongs to a
 * game, and a game that is not `final` has not been played. `games.status` already carries the
 * distinction at every read site, and a second copy of that fact could only ever disagree with it.
 *
 * ── Safety ──────────────────────────────────────────────────────────────────────────────────
 *
 * Only `status = 'scheduled'` games are selected, so a played game's measured fatigue can never be
 * overwritten by a projection. By default only games missing either fatigue row are processed, which
 * makes re-running cheap and idempotent — that is what lets it run after a mid-season re-seed
 * (NBA Cup fixtures resolving in December) without recomputing the season.
 *
 * As each game comes within 14 days, `run-daily.ts` recomputes it nightly on the same
 * `"scheduled"` basis, so each finished prior game adds its real overtime and margin as it lands.
 * It used the `"played"` basis until 2026-10-11, which dropped every unplayed prior game and
 * overwrote these rows with zeros before opening night.
 *
 * Runs inside `daily_update.py` with no season argument — after the score sync, before
 * `run-daily.ts` — which is what keeps a mid-season addition from going unscored: the NBA publishes only 80 of each team's 82 games at
 * release, and the rest arrive once Cup group play resolves in December. Those rows appear via
 * `ingest_cup_fixtures.ts` and would otherwise carry no rest advantage until someone remembered to run this. The
 * gap-only default makes the nightly cost one indexed query returning nothing.
 *
 * Usage:
 *   pnpm exec tsx scripts/project_fatigue.ts                      # current season, gaps only
 *   pnpm exec tsx scripts/project_fatigue.ts 2026-27              # games missing either fatigue row
 *   pnpm exec tsx scripts/project_fatigue.ts 2026-27 --force      # recompute every scheduled game
 *   pnpm exec tsx scripts/project_fatigue.ts 2026-27 --dry-run    # report only, write nothing
 *   pnpm exec tsx scripts/project_fatigue.ts 2026-27 --from 2026-12-04 --to 2027-01-10
 *                                                                 # recompute scheduled games in a date range
 *
 * A date range recomputes every scheduled game in it, like `--force` but bounded. Use it after a
 * fixture batch lands mid-season (NBA Cup, `ingest_cup_fixtures.ts`): an added game changes the prior
 * schedule of games already projected, which the gap-only default never revisits.
 */

import { and, asc, eq, gte, lte, or, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as Schema from "@/lib/db/schema";
import { fatigueScores, games } from "@/lib/db/schema";
import { refreshProspectiveGames } from "@/lib/daily-refresh";
import { createDailyRefreshPort } from "@/lib/daily-refresh-port";
import { loadEnvLocal } from "@/lib/load-env-local";
import { defaultNbaSeason } from "@/lib/nba-season";

type AppDb = NodePgDatabase<typeof Schema>;

async function main(): Promise<void> {
  loadEnvLocal();

  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const option = (name: string) => {
    const index = args.indexOf(name);
    return index < 0 ? null : args[index + 1] ?? "";
  };
  const from = option("--from");
  const to = option("--to");
  if ((from === null) !== (to === null) || [from, to].some(d => d !== null && !/^\d{4}-\d{2}-\d{2}$/.test(d)) || (from && to && from > to)) {
    throw new Error("--from and --to take YYYY-MM-DD dates and must be used together");
  }
  const force = args.includes("--force") || from !== null;
  // No argument means the season whose games are ahead — the same one the board opens on. That
  // is what lets the nightly run call this with no season and still target the right one.
  const season = args.find((a) => /^\d{4}-\d{2}$/.test(a)) ?? defaultNbaSeason();
  if (from !== null && !args.some(a => /^\d{4}-\d{2}$/.test(a))) throw new Error("--from/--to need an explicit season");

  const { db } = await import("@/lib/db");
  const appDb = db as AppDb;

  const homeFatigue = alias(fatigueScores, "home_fatigue_projection");
  const awayFatigue = alias(fatigueScores, "away_fatigue_projection");

  // `status = 'scheduled'` is the guard that makes this script unable to damage a played game.
  const conditions = [eq(games.season, season), eq(games.status, "scheduled")];
  if (!force) conditions.push(or(isNull(homeFatigue.id), isNull(awayFatigue.id))!);
  if (from !== null && to !== null) conditions.push(gte(games.date, from), lte(games.date, to));

  const targets = await appDb
    .select({
      id: games.id,
      date: games.date,
      homeTeamId: games.homeTeamId,
      awayTeamId: games.awayTeamId,
      status: games.status,
      tipOffUtc: games.tipOffUtc,
      neutralSite: games.neutralSite,
      neutralVenueCity: games.neutralVenueCity,
    })
    .from(games)
    .leftJoin(
      homeFatigue,
      and(eq(homeFatigue.gameId, games.id), eq(homeFatigue.teamId, games.homeTeamId))
    )
    .leftJoin(awayFatigue, and(eq(awayFatigue.gameId, games.id), eq(awayFatigue.teamId, games.awayTeamId)))
    .where(and(...conditions))
    .orderBy(asc(games.date), asc(games.id));

  if (targets.length === 0) {
    console.log(
      `[project-fatigue] ${season}: nothing to project` +
        (force ? " (no scheduled games)." : " — every scheduled game already has both fatigue rows.")
    );
    return;
  }

  console.log(
    `[project-fatigue] ${season}: projecting ${targets.length} scheduled game(s)` +
      `${from !== null ? ` (recomputing ${from} → ${to})` : force ? " (--force: recomputing all)" : ""}` +
      `, ${targets[0].date} → ${targets[targets.length - 1].date}`
  );

  if (dryRun) {
    console.log("[project-fatigue] --dry-run: no rows written");
    return;
  }

  const summary = await refreshProspectiveGames({
    gameIds: targets.map(game => game.id),
    onlyIfMissing: !force,
    port: createDailyRefreshPort(appDb),
  });

  for (const failure of summary.failedGames) {
    console.warn(
      `[project-fatigue] preserved game ${failure.gameId} after failure: ${failure.reason}`
    );
  }

  const [counts] = await appDb
    .select({
      scored: sql<number>`count(distinct ${fatigueScores.gameId})::int`,
    })
    .from(fatigueScores)
    .innerJoin(games, eq(games.id, fatigueScores.gameId))
    .where(eq(games.season, season));

  console.log(
    `[project-fatigue] ${season}: games projected=${summary.gamesRefreshed}, ` +
      `fatigue rows=${summary.fatigueRowsWritten}, predictions=${summary.predictionRowsWritten}, ` +
      `failures=${summary.failedGames.length}, skipped=${summary.skippedGames.length}, deferred=${summary.deferredGames.length}\n` +
      `[project-fatigue] ${season} now has fatigue on ${counts?.scored ?? 0} game(s).`
  );
  if (summary.failedGames.length > 0 || summary.deferredGames.length > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
