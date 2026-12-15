import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * What a game that has not been played yet is scored against.
 *
 * The nightly job rewrites the next two weeks of fatigue rows. Until 2026-10-11 it counted only
 * `final` games as prior games, so a team's game last night (still in progress when the job ran)
 * and every game between today and the row's own date were dropped: a back-to-back read as
 * rested until the evening it was played, and before opening night whole dates read as zero.
 * The page's 3-in-4, 4-in-6 and 30-day counts had the same filter and went blank the same way.
 *
 * Each of these needs a database to exercise, so the rule is pinned in the source, the same
 * posture `publishable-games.test.ts` takes.
 */
const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), "utf8");

describe("the fatigue refresh port", () => {
  const source = read("src", "lib", "daily-refresh-port.ts");

  it("counts scheduled games as prior games", () => {
    expect(source).toContain("p.status in ('final', 'scheduled', 'live')");
    expect(source).toContain(".map(neutralizeIfUnplayed)");
  });

  it("never falls back to the finals-only default", () => {
    expect(source).not.toMatch(/fetchRecentGamesForTeam\(\s*appDb,\s*teamId,\s*gameDate\s*\)/);
  });

  it.each([
    ["the nightly script", ["scripts", "run-daily.ts"]],
    ["the score route", ["src", "app", "api", "cron", "update", "route.ts"]],
    ["the season projection", ["scripts", "project_fatigue.ts"]],
  ])("is the only way %s loads prior games", (_name, parts) => {
    const caller = read(...parts);
    expect(caller).toContain("createDailyRefreshPort(");
    expect(caller).not.toContain("fetchRecentGamesForTeam(");
  });
});

describe("the schedule-density readers", () => {
  const queries = read("src", "lib", "db", "queries.ts");

  function bodyOf(name: string): string {
    const start = queries.indexOf(`function ${name}(`);
    expect(start, `${name} not found in queries.ts`).toBeGreaterThan(-1);
    return queries.slice(start, queries.indexOf("\n}\n", start));
  }

  it.each(["getTeamGameCountsInDaysBefore", "computeScheduleDensityMap"])(
    "%s counts prior games whether or not they have been played",
    (name) => {
      expect(bodyOf(name)).not.toContain('eq(games.status, "final")');
    }
  );

  // Each used to send its own statement for a window inside the Season strip's 30 days:
  // 7 statements per slate, 4 once they count the strip's rows (audit 2026-12-15, P2).
  it.each(["getTeamGameCountsInDaysBefore", "computeScheduleDensityMap"])(
    "%s counts rows already read and sends no statement of its own",
    (name) => {
      expect(bodyOf(name)).not.toMatch(/\bdb\b|\bawait\b/);
      expect(bodyOf(name)).toContain("windowStart(");
    }
  );

  it("reads the strip rows once per slate and refuses a window longer than them", () => {
    const slate = bodyOf("toGameResponses");
    expect(slate.match(/getStripRows\(/g)).toHaveLength(1);
    expect(slate.indexOf("getStripRows(")).toBeLessThan(slate.indexOf("computeScheduleDensityMap("));
    expect(bodyOf("windowStart")).toContain("daysBack > STRIP_LOOKBACK_DAYS");
    expect(bodyOf("getStripRows")).toContain("stripLookbackStart(date)");
    expect(bodyOf("getStripRows")).toContain("inArray(games.status, [...WORKLOAD_STATUSES])");
  });

  // The counts are right only while the strip read keeps every physical game of these teams:
  // a publishing filter, a season bound or a row limit there would silently lower them.
  it("keeps the strip read free of anything that would drop a physical game", () => {
    const strip = bodyOf("getStripRows");
    expect(strip).toContain("or(inArray(games.homeTeamId, unique), inArray(games.awayTeamId, unique))");
    expect(strip).toContain("lte(games.date, date)");
    expect(strip).not.toMatch(/publishableGames\(|games\.gameType|games\.season|\.limit\(|leftJoin|eq\(games\.status/);
  });
});
