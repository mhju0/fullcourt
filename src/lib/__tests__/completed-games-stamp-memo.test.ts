import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  COMPLETED_STAMP_MEMO_MS,
  getCompletedGamesStamp,
  resetCompletedGamesStampMemo,
} from "@/lib/db/queries";

/**
 * The completed-games fingerprint was the largest database cost in the 2026-12-14 audit
 * because every stamped read ran it. D-195 lets one run serve a server instance for 60
 * seconds. These count the statements that reach the pool.
 */
vi.mock("@/lib/db/bounded-read", () => ({
  boundedRead: (db: unknown, read: (tx: unknown) => unknown) => read(db),
}));

const query = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", async () => {
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const { Pool } = await import("pg");
  const pool = new Pool();
  pool.query = query;
  return { db: drizzle(pool) };
});

function fingerprint(games: string) {
  return { rows: [[games, "0", "0", "0"]] };
}

beforeEach(() => {
  vi.useFakeTimers();
  resetCompletedGamesStampMemo();
  query.mockReset();
  query.mockResolvedValue(fingerprint("1"));
});
afterEach(() => { vi.useRealTimers(); });

describe("getCompletedGamesStamp memo", () => {
  it("lasts 60 seconds", () => {
    expect(COMPLETED_STAMP_MEMO_MS).toBe(60_000);
  });

  it("runs no query for a second call inside 60 seconds", async () => {
    const first = await getCompletedGamesStamp();
    vi.advanceTimersByTime(COMPLETED_STAMP_MEMO_MS - 1);
    query.mockResolvedValue(fingerprint("2"));
    expect(await getCompletedGamesStamp()).toBe(first);
    expect(first).toBe("completed-v3:1:0:0:0");
    expect(query).toHaveBeenCalledOnce();
  });

  it("shares one query between concurrent callers", async () => {
    let release!: (value: unknown) => void;
    query.mockReturnValue(new Promise((resolve) => { release = resolve; }));
    const calls = [getCompletedGamesStamp(), getCompletedGamesStamp(), getCompletedGamesStamp()];
    await vi.advanceTimersByTimeAsync(0);
    release(fingerprint("1"));
    expect(await Promise.all(calls)).toEqual(Array(3).fill("completed-v3:1:0:0:0"));
    expect(query).toHaveBeenCalledOnce();
  });

  it("runs again once 60 seconds have passed", async () => {
    await getCompletedGamesStamp();
    vi.advanceTimersByTime(COMPLETED_STAMP_MEMO_MS);
    query.mockResolvedValue(fingerprint("2"));
    expect(await getCompletedGamesStamp()).toBe("completed-v3:2:0:0:0");
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("does not cache a rejected run", async () => {
    query.mockRejectedValueOnce(new Error("statement timeout"));
    await expect(getCompletedGamesStamp()).rejects.toThrow();
    expect(await getCompletedGamesStamp()).toBe("completed-v3:1:0:0:0");
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("reads the database again after a reset", async () => {
    await getCompletedGamesStamp();
    resetCompletedGamesStampMemo();
    await getCompletedGamesStamp();
    expect(query).toHaveBeenCalledTimes(2);
  });
});
