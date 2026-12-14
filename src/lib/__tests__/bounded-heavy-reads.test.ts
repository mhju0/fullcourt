import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getCompletedGamesStamp,
  getPublishedSeasonReportSeasons,
  getRegularSeasonScheduleForDisparity,
  getSeasonReportRows,
  getUpcomingGamesWithRA,
  searchRegularSeasonGames,
} from "@/lib/db/queries";

// serverless-pool.pg.ts proves the cap on PostgreSQL. This pins which reads carry it.
const bounded = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/bounded-read", () => ({
  boundedRead: (db: unknown, read: (tx: unknown) => unknown) => { bounded(); return read(db); },
}));

const query = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", async () => {
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const { Pool } = await import("pg");
  const pool = new Pool();
  pool.query = query;
  return { db: drizzle(pool) };
});

beforeEach(() => { bounded.mockReset(); query.mockReset(); query.mockResolvedValue({ rows: [] }); });

/** The statement whose text matches is the one that ran inside the bounded read. */
function boundedStatement(pattern: RegExp) {
  const index = query.mock.calls.findIndex(([statement]) => pattern.test(statement.text));
  expect(index, `no statement matched ${pattern}`).toBeGreaterThanOrEqual(0);
  return query.mock.calls[index][0].text as string;
}

describe("reads with multi-second worst cases in production run under the statement cap", () => {
  it("the completed-games freshness fingerprint", async () => {
    expect(await getCompletedGamesStamp()).toBe("completed-v3:0:0:0:0");
    expect(bounded).toHaveBeenCalledOnce();
    expect(boundedStatement(/completed_stamp_inputs/)).toContain("bit_xor");
  });

  it("the historical game search", async () => {
    expect(await searchRegularSeasonGames({})).toEqual([]);
    expect(bounded).toHaveBeenCalledOnce();
    boundedStatement(/"home_team"/);
  });

  it("the upcoming rest-advantage board", async () => {
    expect(await getUpcomingGamesWithRA("2026-27", 0)).toEqual([]);
    expect(bounded).toHaveBeenCalledOnce();
    boundedStatement(/latest_open_pred_upcoming/);
  });

  it("the Schedule Edge season read", async () => {
    await getRegularSeasonScheduleForDisparity("2026-27");
    expect(bounded).toHaveBeenCalledOnce();
    boundedStatement(/home_fatigue_disparity/);
  });

  it("the list of seasons with a published Season Report", async () => {
    expect(await getPublishedSeasonReportSeasons()).toEqual([]);
    expect(bounded).toHaveBeenCalledOnce();
    boundedStatement(/home_fatigue_report_publication/);
  });

  it("the Season Report rows", async () => {
    await getSeasonReportRows("2026-27");
    expect(bounded).toHaveBeenCalledOnce();
    boundedStatement(/home_team_season_report/);
  });
});
