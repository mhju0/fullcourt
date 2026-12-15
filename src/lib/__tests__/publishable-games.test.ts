import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * `publishableGames` is the one seam that applies the season-regime rule (ADR-0004) to every
 * reader that publishes a game row. Before it existed the two predicates were hand-written at
 * each call site and four readers had quietly omitted one — `getGameById` among them, which
 * served a 2019-20 Orlando bubble game carrying a rest advantage, reachable in two clicks from
 * the Games browser.
 *
 * A query test would need a database. This reads the source instead, which is the same posture
 * `playoff-seasons.test.ts` takes toward `ml/build_series_dataset.py`: the failure mode is a
 * reader forgetting the rule, and that is visible in the text.
 */
const SOURCE = readFileSync(
  join(process.cwd(), "src", "lib", "db", "queries.ts"),
  "utf8"
);

/** Source of a top-level function, from its declaration to the closing brace in column 0. */
function bodyOf(name: string): string {
  const start = SOURCE.indexOf(`function ${name}(`);
  expect(start, `${name} not found in queries.ts`).toBeGreaterThan(-1);
  const end = SOURCE.indexOf("\n}\n", start);
  return SOURCE.slice(start, end === -1 ? undefined : end);
}

/** Every reader whose rows reach a page or an API response as games. */
const PUBLISHING_READERS = [
  "getGamesByDate",
  "getGameById",
  "getTeamRecentFinalResults",
  "getRegularSeasonGameDatesWithCounts",
  "readFinalGamesFacts",
  "getCompletedGamesStamp",
  "getCompletedGamesWithFatigue",
  "getCompletedGamesWithFatigueCoverage",
  "searchRegularSeasonGames",
  "getUpcomingGamesWithRA",
  "getRegularSeasonScheduleForDisparity",
  "getSeasonReportRows",
  "getSeasonGamesStamp",
  "getPublishedSeasonReportSeasons",
] as const;

/**
 * Readers that count physical schedule load rather than publishable rows. They must stay
 * unfiltered to agree with `fatigue-recent-games.ts`, which is also unfiltered — filtering one
 * side would render two contradictory density figures on the same card. The Season strip's days
 * (`getStripRows`) are the same physical schedule drawn day by day.
 */
const DENSITY_READERS = ["getTeamGameCountsInDaysBefore", "computeScheduleDensityMap", "getStripRows"] as const;

describe("publishableGames", () => {
  it.each(PUBLISHING_READERS)("%s applies the rule", (name) => {
    expect(bodyOf(name)).toContain("publishableGames(");
  });

  it.each(DENSITY_READERS)("%s deliberately does not", (name) => {
    expect(bodyOf(name)).not.toContain("publishableGames(");
  });

  it("names each deliberate exception, so an omission cannot pass as one", () => {
    const docblock = SOURCE.slice(
      SOURCE.indexOf("* The two predicates every reader"),
      SOURCE.indexOf("function publishableGames")
    );
    for (const name of [...DENSITY_READERS, "getShotQualityGrid", "getGameTeamRecords"]) {
      expect(docblock).toContain(name);
    }
  });

  it("keeps basketball records separate from publishable fatigue rows", () => {
    expect(bodyOf("getGameTeamRecords")).not.toContain("publishableGames(");
    expect(bodyOf("getGameTeamRecords")).toContain("gameTeamRecordsQuery(targets)");
    expect(bodyOf("toGameResponses")).toContain("getGameTeamRecords(rows)");
  });

  it("keeps the public date/count cheap and separate from the cache digest", () => {
    expect(bodyOf("getDataAsOf")).toContain("readFinalGamesFacts()");
    expect(bodyOf("readFinalGamesFacts")).not.toContain("fatigueScores");
    expect(bodyOf("readFinalGamesFacts")).not.toContain("checksum");
    expect(bodyOf("getCompletedGamesStamp")).toContain("readGameInputDigest(publishableGames(");
    expect(bodyOf("getSeasonGamesStamp")).toContain("readGameInputDigest(eq(games.season, season), true)");
  });

  it("fingerprints tagged completed inputs with counts and conservative revision coverage", () => {
    const fingerprint = bodyOf("readCompletedInputFingerprint");
    for (const column of ["games.id", "games.date", "games.season", "games.homeTeamId", "games.awayTeamId",
      "games.status", "games.homeScore", "games.awayScore", "games.neutralSite", "fatigueScores.gameId",
      "fatigueScores.teamId", "fatigueScores.id", "fatigueScores.computedAt", "fatigueScores.score"]) {
      expect(fingerprint).toContain(column);
    }
    expect(fingerprint).toContain("row('game'::text");
    expect(fingerprint).toContain("row('fatigue'::text");
    expect(fingerprint).toContain("gameInputs.unionAll(fatigueInputs)");
    expect(fingerprint).toContain("count(*) filter");
    expect(fingerprint).toContain("hashtextextended(${inputs.input}, 0)");
    expect(fingerprint).toContain("hashtextextended(${inputs.input}, 1)");
    expect(fingerprint).not.toContain("selectDistinctOn");
  });

  it("uses ordered input digests rather than a cancelling score sum", () => {
    const digest = bodyOf("readGameInputDigest");
    for (const column of ["games.id", "games.date", "games.season", "games.homeTeamId", "games.awayTeamId",
      "games.status", "games.homeScore", "games.awayScore", "games.neutralSite", "latest.score", "latest.revisionId", "latest.computedAt"]) {
      expect(digest).toContain(column);
    }
    expect(digest).toContain("::text, 'missing')");
    expect(digest).toContain("order by ${paired.gameId}");
    expect(digest).not.toContain("to_jsonb(f)");
    expect(bodyOf("latestFatigueSubquery")).toContain("desc(fatigueScores.id)");
    expect(bodyOf("latestFatigueLateral")).toContain("desc(fatigueScores.id)");
  });

  it("selects the explicit playoff data revision without falling back to older versions", () => {
    expect(bodyOf("latestPlayoffPredictionSubquery")).toContain("eq(playoffSeriesPredictions.modelVersion, PLAYOFF_MODEL_VERSION)");
  });

  // The season was written into the SQL as '2026-27' while `needsCupScheduleContext` decided
  // which seasons reach it: next season's targets would have read last season's schedule.
  it("reads Cup schedule context for the targets' own seasons, not a written-in one", () => {
    const body = bodyOf("getCupSchedulePending");
    expect(body).toContain("where g.season in (${seasons})");
    expect(body).toContain("targets.map(target => target.season)");
    expect(body).not.toMatch(/'20\d{2}-\d{2}'/);
  });

  it("withholds Cup-pending comparisons from Schedule Edge the way Games does", () => {
    const body = bodyOf("getRegularSeasonScheduleForDisparity");
    expect(body).toContain("getCupSchedulePending(rows");
    expect(body).toContain("needsCupScheduleContext(");
    // Schedule Edge compares stored rows only; passing published Games rows here would mark every side pending.
    expect(body).not.toContain("publishedCupFatigue(");
    expect(body).toContain("withheld || r.homeFatigueScore === null ? null");
    expect(body).toContain("withheld || r.awayFatigueScore === null ? null");
  });

  it("is the only place the predicates are written", () => {
    // A second hand-written copy is exactly how the four readers drifted. One occurrence,
    // inside the helper, makes repeating that impossible rather than merely discouraged.
    const gameType = SOURCE.match(/eq\(games\.gameType, "regular"\)/g) ?? [];
    expect(gameType).toHaveLength(1);
    expect(bodyOf("publishableGames")).toContain('eq(games.gameType, "regular")');

    const regime = SOURCE.match(/\bgameIsNormallyPlayed\b/g) ?? [];
    // Its own declaration, and the single use inside `publishableGames`.
    expect(regime).toHaveLength(2);
  });
});
