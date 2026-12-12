import { z } from "zod";
import { browsableSeasonParam, CACHE, jsonRoute } from "@/lib/api-route";
import { getRegularSeasonGameDatesWithCounts } from "@/lib/db/queries";

// Two tabs can request the same season while the single database connection is busy.
// Share only unfinished reads. A stalled request must not block later attempts indefinitely.
const pending = new Map<string, {
  started: number;
  read: ReturnType<typeof getRegularSeasonGameDatesWithCounts>;
}>();

function readCalendar(season: string, month?: number) {
  const key = `${season}/${month ?? "all"}`;
  const existing = pending.get(key);
  const started = performance.now();
  if (existing && started - existing.started < 5_000) return existing.read;

  const read = getRegularSeasonGameDatesWithCounts(season, month).finally(() => {
    if (pending.get(key)?.read === read) pending.delete(key);
  });
  pending.set(key, { started, read });
  return read;
}

/**
 * The date index behind the Games board's calendar, cached since 2026-08-14.
 *
 * It was the one read route left with no policy that carries no live score. The 2026-08-07 pass
 * exempted the live routes on purpose — an edge-cached score would fight the Realtime
 * subscription in `useLiveGames.ts` that corrects it — but this route answers only *which dates
 * have games, how many, and how many carry a clear rest gap with the rested team at home*. No
 * subscription touches those, and only a pipeline run can move them: the counts read stored
 * fatigue scores, not live scores. It was exempted for a reason that never applied to it.
 *
 * `useGameSlate` fetches it once per season on mount, so every arrival at `/games` — the product
 * front door — paid a database round trip for an answer that changes at most once a day.
 *
 * `inSeason` rather than `historical` because the route accepts any season, including the one in
 * progress, where a postponement can genuinely move the list. Five minutes of staleness on a
 * calendar is invisible; an hour of it, on the day a game moves, would not be.
 */
export const GET = jsonRoute(
  "api/games/dates",
  z.object({
    // Browsable, not `seasonParam`: this is the calendar behind the Games board, so it has to
    // answer for a season whose schedule is published but whose games have not been played.
    season: browsableSeasonParam,
    month: z.coerce.number().int().min(1).max(12).optional(),
  }),
  ({ season, month }) => readCalendar(season, month),
  CACHE.inSeason
);
