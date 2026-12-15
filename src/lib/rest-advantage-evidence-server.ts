import {
  getCompletedGamesStamp,
  getCompletedGamesWithFatigue,
  getCompletedGamesWithFatigueCoverage,
  getIncompleteRegularSeasonSeasons,
  getIncompleteRegularSeasonSeasonsStamp,
} from "@/lib/db/queries";
import {
  buildHistoricalBacktest,
  type HistoricalGameEvidenceRow,
} from "@/lib/rest-advantage-evidence";
import { createStampedCache, ORIGIN_CACHE_MAX_AGE } from "@/lib/stamped-cache";
import type { AnalysisResponse } from "@/types";

/**
 * The backtest is expensive and rarely different: it reads every final
 * regular-season game with fatigue on both sides — tens of thousands of rows,
 * no LIMIT — and reduces them in JS. Its interface hid that, so callers treated
 * it as a getter and asked for it once per surface.
 *
 * The rows are held once, behind the stamp that covers them, and every threshold is
 * built from that one read. Holding per-threshold answers instead meant each
 * new `seasonMinRA` from the query string re-ran the read (review, 2026-10-21). The pending
 * season set has its own stamp, so a season closing rebuilds the answer without re-reading
 * the games.
 */
const readCompletedRows = createStampedCache<"all", HistoricalGameEvidenceRow[]>({
  readStamp: getCompletedGamesStamp,
  maxAgeMs: ORIGIN_CACHE_MAX_AGE.inSeason,
  load: () => getCompletedGamesWithFatigue(),
  maxEntries: 1,
});

const readIncompleteSeasons = createStampedCache<"all", Set<string>>({
  readStamp: getIncompleteRegularSeasonSeasonsStamp,
  maxAgeMs: ORIGIN_CACHE_MAX_AGE.inSeason,
  load: () => getIncompleteRegularSeasonSeasons(),
  maxEntries: 1,
});

/** Built answers per held read; bounded because the threshold arrives from a query string. */
const MAX_CACHED_THRESHOLDS = 16;
const builtBacktests = new WeakMap<
  HistoricalGameEvidenceRow[],
  WeakMap<Set<string>, Map<number, AnalysisResponse>>
>();

export async function getHistoricalBacktest(seasonMinRA: number): Promise<AnalysisResponse> {
  const rows = await readCompletedRows("all");
  // Sequential: one connection in production (pool.ts).
  const incompleteSeasons = await readIncompleteSeasons("all");
  let byPending = builtBacktests.get(rows);
  if (!byPending) builtBacktests.set(rows, (byPending = new WeakMap()));
  let byThreshold = byPending.get(incompleteSeasons);
  if (!byThreshold) byPending.set(incompleteSeasons, (byThreshold = new Map()));
  const hit = byThreshold.get(seasonMinRA);
  if (hit) return hit;
  if (byThreshold.size >= MAX_CACHED_THRESHOLDS) byThreshold.clear();
  const built = buildHistoricalBacktest(rows, seasonMinRA, incompleteSeasons);
  byThreshold.set(seasonMinRA, built);
  return built;
}

/** Coverage includes neutral sites, which the home-court venue baseline excludes. */
export async function getHistoricalEvidenceCoverage() {
  return getCompletedGamesWithFatigueCoverage();
}
