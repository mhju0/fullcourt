import { z } from "zod";
import { CACHE, jsonRoute } from "@/lib/api-route";
import { readDailyDataset } from "@/lib/daily-publication-server";
import { GAME_KEY, parseGameWorkload, type GameWorkloadResponse } from "@/lib/game-workload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * One game's "Who's been playing" panel, read from the daily `workload` publication.
 *
 * The publication is produced in GitHub Actions from ESPN box scores; this route only reads the
 * published blob through the shared, hash-verified reader (a data-cached fetch revalidated every five
 * minutes), so a request makes no upstream call of its own and no database query.
 */
export const GET = jsonRoute(
  "api/game-workload",
  z.object({ game: z.string().regex(GAME_KEY, "Invalid game id") }),
  async ({ game }): Promise<GameWorkloadResponse> => {
    const result = await readDailyDataset("workload");
    const payload = result.data === null ? null : parseGameWorkload(result.data);
    return { game: payload?.games[game] ?? null, generatedAt: payload?.generatedAt ?? null };
  },
  CACHE.inSeason
);
