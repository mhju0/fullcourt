import { describe, expect, it } from "vitest";
import {
  buildSeasonReport,
  THREE_PLUS_THRESHOLD,
  winRateBand,
  winRateInterval,
  type SeasonReportRow,
  type SeasonReportSide,
} from "@/lib/season-report";
import { gapRangeByKey } from "@/lib/rest-advantage-evidence";

/** A fatigue side with everything neutral except the score, so a test states only what it means. */
function side(score: number, extra: Partial<SeasonReportSide> = {}): SeasonReportSide {
  return {
    fatigueScore: String(score),
    travelLegMiles: 0,
    isBackToBack: false,
    isThreeInFour: false,
    hasTimeZoneDisplacement: false,
    ...extra,
  };
}

/** Home team 1 beats away team 2 by 10, home the fresher side, unless overridden. */
function game(overrides: Partial<SeasonReportRow> & { gameId: number }): SeasonReportRow {
  return {
    date: "2025-10-21",
    status: "final",
    homeTeamId: 1,
    awayTeamId: 2,
    homeScore: 100,
    awayScore: 90,
    neutralSite: false,
    home: side(1),
    away: side(4),
    ...overrides,
  };
}

describe("winRateBand", () => {
  it("retains the Wilson half-width for older consumers", () => {
    expect(winRateInterval(52, 100)).toEqual({ lower: 42.3, upper: 61.5 });
    expect(winRateBand(52, 100)).toBe(9.6);
  });

  it("is null with no games rather than NaN", () => {
    expect(winRateBand(0, 0)).toBeNull();
  });
});

describe("winRateInterval", () => {
  it("does not invent a rate or interval for an empty sample", () => {
    expect(winRateInterval(0, 0)).toBeNull();
  });
  it.each([
    [0, 1, 0, 79.3], [1, 1, 20.7, 100],
    [0, 10, 0, 27.8], [10, 10, 72.2, 100],
    [1, 2, 9.5, 90.5],
  ])("keeps nondegenerate bounds for %i wins in %i games", (wins, games, lower, upper) => {
    expect(winRateInterval(wins, games)).toEqual({ lower, upper });
  });
});

describe("buildSeasonReport — the sign rule", () => {
  it("treats the lower fatigue score as the rested side and signs the margin from its view", () => {
    // home 1.0 vs away 4.0 → differential +3.0 → home is rested, and home won by 10.
    const report = buildSeasonReport("2025-26", [game({ gameId: 1 })]);

    expect(report.overall.games).toBe(1);
    expect(report.overall.restedTeamWins).toBe(1);
  });

  it("keeps a neutral-site game out of the rested rate and the home rate (D-92)", () => {
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1 }),
      game({ gameId: 2, date: "2025-10-22", neutralSite: true }),
    ]);

    expect(report.overall.games).toBe(1);
    expect(report.homeRate.games).toBe(1);
  });

  it("counts a rested loss as a loss", () => {
    // home 1.0 vs away 4.0 → home is rested, and home lost by 10.
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1, homeScore: 90, awayScore: 100 }),
    ]);

    expect(report.overall.games).toBe(1);
    expect(report.overall.restedTeamWins).toBe(0);
  });

  it("does not count a game at all when the rested side is the visitor", () => {
    // away 1.0 vs home 4.0 → the visitor is the fresher side, which the site no longer calls.
    // It is excluded from the totals rather than counted as a loss: the model made no
    // prediction here, so scoring itself on the outcome either way would be dishonest.
    // `isCalledSide` is the single source of that boundary, shared with /analysis.
    const restedVisitorWon = buildSeasonReport("2025-26", [
      game({ gameId: 1, home: side(4), away: side(1), homeScore: 90, awayScore: 100 }),
    ]);
    const restedVisitorLost = buildSeasonReport("2025-26", [
      game({ gameId: 1, home: side(4), away: side(1) }),
    ]);

    for (const report of [restedVisitorWon, restedVisitorLost]) {
      expect(report.overall.games).toBe(0);
      expect(report.overall.restedTeamWins).toBe(0);
      // Still a completed game — it counts as played, and its schedule burden still counts.
      expect(report.completedGames).toBe(1);
    }
  });
});

describe("buildSeasonReport — what counts", () => {
  it("publishes the home baseline before any game qualifies as rested at home", () => {
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1, home: side(4), away: side(1) }),
    ]);

    expect(report.homeRate).toEqual({ games: 1, homeWins: 1, winPct: 100 });
    expect(report.overall.games).toBe(0);
  });

  it("derives completion from recorded statuses rather than the season label", () => {
    const complete = buildSeasonReport("2025-26", [game({ gameId: 1 })]);
    const ongoing = buildSeasonReport("1998-99", [
      game({ gameId: 1 }),
      game({ gameId: 2, status: "scheduled", homeScore: null, awayScore: null }),
    ]);

    expect(complete.seasonComplete).toBe(true);
    expect(ongoing.seasonComplete).toBe(false);
  });

  it("excludes games inside the neutral band from every rate", () => {
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1, home: side(1), away: side(1.4) }), // 0.4 → neutral
    ]);

    expect(report.completedGames).toBe(1);
    expect(report.overall.games).toBe(0);
    expect(report.overall.band).toBeNull();
  });

  it("excludes games missing a score or a fatigue side, but still counts them as scheduled", () => {
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1, homeScore: null, awayScore: null }),
      game({ gameId: 2, home: null }),
    ]);

    expect(report.scheduledGames).toBe(2);
    expect(report.completedGames).toBe(0);
    expect(report.overall.games).toBe(0);
  });

  it("excludes a live game even with both scores and both fatigue sides already populated", () => {
    // A game at 24-19 in the first quarter: status "live", both scores written by the cron,
    // both pre-game fatigue rows already exist, and the rest gap is decidable. Only `status`
    // stops it from being scored as a HIT or MISS.
    //
    // Paired with a finished game so the season reports on the `"played"` basis — which is the
    // situation this rule governs. A live game alone means the season has no completed game at
    // all, and that is the schedule basis, covered in its own block below.
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1, home: side(1), away: side(4), homeScore: 110, awayScore: 100 }),
      game({ gameId: 2, status: "live", homeScore: 24, awayScore: 19, home: side(1), away: side(4) }),
    ]);

    expect(report.basis).toBe("played");
    expect(report.scheduledGames).toBe(2);
    expect(report.completedGames).toBe(1);
    // The finished game is counted once; the live one adds nothing to any of these.
    expect(report.overall.games).toBe(1);
    expect(report.overall.restedTeamWins).toBe(1);
    expect(report.loudestCalls).toHaveLength(1);
    expect(report.weeks).toHaveLength(1);
    expect(report.weeks[0].games).toBe(1);
  });

  it("splits the 3+ tier (medium and large gaps) out of the overall rate", () => {
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1, home: side(1), away: side(4) }), // 3.00 → both tiers
      game({ gameId: 2, home: side(1), away: side(2) }), // 1.00 → overall only
      game({ gameId: 3, home: side(1), away: side(3) }), // 2.00 → overall only (the old tier's floor)
      game({ gameId: 4, home: side(1), away: side(3.99) }), // 2.99 → overall only
      // 4.1 − 1.1 is 2.9999999999999996 as a float; the gap is rounded first (D-87), so it is 3.00.
      game({ gameId: 5, home: side(1.1), away: side(4.1) }),
      game({ gameId: 6, home: side(1), away: side(7) }), // 6.00 → both tiers
    ]);

    expect(report.overall.games).toBe(6);
    expect(report.threePlus.games).toBe(3);
  });

  it("reads the tier's floor from the medium gap size, the board's MEDIUM REST EDGE line", () => {
    expect(THREE_PLUS_THRESHOLD).toBe(3);
    expect(THREE_PLUS_THRESHOLD).toBe(gapRangeByKey("medium").min);
  });

  it("renders an empty season without throwing", () => {
    const report = buildSeasonReport("1998-99", []);

    expect(report.season).toBe("1998-99");
    expect(report.scheduledGames).toBe(0);
    expect(report.overall.games).toBe(0);
    expect(report.overall.winPct).toBe(0);
    expect(report.overall.band).toBeNull();
  });
});

describe("buildSeasonReport — early-season coverage", () => {
  it("publishes the first eligible observation and distinguishes missing fatigue coverage", () => {
    const report = buildSeasonReport("2026-27", [
      game({ gameId: 1 }), game({ gameId: 2, home: null }),
      game({ gameId: 3, status: "scheduled", homeScore: null, awayScore: null }),
      game({ gameId: 4, status: "live" }),
      game({ gameId: 5, homeScore: null }),
    ]);
    expect(report).toMatchObject({ availableFinalGames: 2, missingFatigueGames: 1, completedGames: 1 });
    expect(report.overall).toMatchObject({ games: 1, winPct: 100, interval: { lower: 20.7, upper: 100 } });
  });
});

import { buildHistoricalBacktest, type HistoricalGameEvidenceRow } from "@/lib/rest-advantage-evidence";

/** The same game, in the shape the /analysis reducer consumes. */
function toEvidenceRow(row: SeasonReportRow, season: string): HistoricalGameEvidenceRow {
  return {
    date: row.date,
    season,
    homeScore: row.homeScore,
    awayScore: row.awayScore,
    // Only called for rows both reducers accept, so the sides are present.
    homeFatigueScore: row.home!.fatigueScore,
    awayFatigueScore: row.away!.fatigueScore,
    neutralSite: row.neutralSite,
  };
}

describe("buildSeasonReport vs buildHistoricalBacktest", () => {
  it("reports the identical rest win rate for a season, so the two pages cannot drift", () => {
    // A spread of gaps and outcomes: neutral, sub-2, over-2, both sides rested, both results.
    const rows: SeasonReportRow[] = [
      game({ gameId: 1, home: side(1), away: side(5) }),                          // 4.0 home, HIT
      game({ gameId: 2, home: side(5), away: side(1) }),                          // 4.0 away, MISS
      game({ gameId: 3, home: side(1), away: side(1.2) }),                        // neutral
      game({ gameId: 4, home: side(2), away: side(3) }),                          // 1.0 home, HIT
      game({ gameId: 5, home: side(3), away: side(2), homeScore: 88, awayScore: 99 }), // 1.0 away, HIT
      game({ gameId: 6, home: side(1), away: side(9), homeScore: 90, awayScore: 100 }), // 8.0 home, MISS
    ];

    const report = buildSeasonReport("2024-25", rows);
    const backtest = buildHistoricalBacktest(rows.map((r) => toEvidenceRow(r, "2024-25")));
    const season = backtest.seasonWinRates.find((s) => s.season === "2024-25");

    expect(season).toBeDefined();
    expect(report.overall.games).toBe(season!.games);
    expect(report.overall.restedTeamWins).toBe(season!.restedTeamWins);
    expect(report.overall.winPct).toBe(season!.winPct);
  });

  it("matches the backtest's own RA >= 3 bucket", () => {
    const rows: SeasonReportRow[] = [
      game({ gameId: 1, home: side(1), away: side(5) }),
      game({ gameId: 2, home: side(2), away: side(3) }),
      game({ gameId: 3, home: side(1), away: side(9), homeScore: 90, awayScore: 100 }),
      game({ gameId: 4, home: side(1), away: side(3.5) }),
    ];

    const report = buildSeasonReport("2024-25", rows);
    const bucket = buildHistoricalBacktest(
      rows.map((r) => toEvidenceRow(r, "2024-25"))
    ).thresholds.find((t) => t.threshold === THREE_PLUS_THRESHOLD);

    expect(bucket).toBeDefined();
    expect(report.threePlus.games).toBe(bucket!.games);
    expect(report.threePlus.restedTeamWins).toBe(bucket!.restedTeamWins);
    expect(report.threePlus.winPct).toBe(bucket!.winPct);
  });
});

describe("buildSeasonReport — rest edge conversion", () => {
  it("scores each team against its own tired record, not the league's", () => {
    const rows: SeasonReportRow[] = [
      // Team 1 rested and wins twice.
      game({ gameId: 1, homeTeamId: 1, awayTeamId: 2, home: side(1), away: side(4) }),
      game({ gameId: 2, homeTeamId: 1, awayTeamId: 3, home: side(1), away: side(4) }),
      // Team 1 tired and loses twice (it is away, and away loses 90-100).
      game({ gameId: 3, homeTeamId: 2, awayTeamId: 1, home: side(1), away: side(4) }),
      game({ gameId: 4, homeTeamId: 3, awayTeamId: 1, home: side(1), away: side(4) }),
    ];

    const team1 = buildSeasonReport("2025-26", rows).teams.find((t) => t.teamId === 1);

    expect(team1).toMatchObject({
      restedGames: 2,
      restedWins: 2,
      restedWinPct: 100,
      tiredGames: 2,
      tiredWins: 0,
      tiredWinPct: 0,
      swing: 100,
    });
  });

  it("rounds the PHI-style home/rest gap once from 12/21 and 13/16", () => {
    const rows = [
      ...Array.from({ length: 21 }, (_, i) => game({
        gameId: i + 1, homeTeamId: 1, awayTeamId: 2,
        homeScore: i < 12 ? 100 : 90, awayScore: i < 12 ? 90 : 100,
      })),
      ...Array.from({ length: 16 }, (_, i) => game({
        gameId: i + 22, homeTeamId: 2, awayTeamId: 1,
        homeScore: i < 13 ? 90 : 100, awayScore: i < 13 ? 100 : 90,
      })),
    ];
    const report = buildSeasonReport("2025-26", rows);
    expect(report.teams.find(t => t.teamId === 1)).toMatchObject({
      restedWins: 12, restedGames: 21, restedWinPct: 57.1,
      tiredWins: 13, tiredGames: 16, tiredWinPct: 81.3, swing: -24.1,
    });
    // The same 37 called games supply each league arm: home 15/37, road 22/37.
    expect(report.overall.games).toBe(37);
    expect(report.overall.restedTeamWins).toBe(15);
    expect(report.swingBaseline).toBe(-18.9);
  });

  it("pools league wins and games instead of averaging team gaps or rounded rates", () => {
    const rows = [
      game({ gameId: 1, homeTeamId: 1, awayTeamId: 2 }),
      ...Array.from({ length: 6 }, (_, i) => game({
        gameId: i + 2, homeTeamId: 2, awayTeamId: 1,
        homeScore: i < 3 ? 100 : 90, awayScore: i < 3 ? 90 : 100,
      })),
      game({ gameId: 8, homeTeamId: 3, awayTeamId: 4, home: side(4), away: side(1) }),
      game({ gameId: 9, neutralSite: true }),
    ];
    const report = buildSeasonReport("2025-26", rows);
    expect(report.overall).toMatchObject({ games: 7, restedTeamWins: 4, winPct: 57.1 });
    expect(report.swingBaseline).toBe(14.3);
    expect(report.teams.find(t => t.teamId === 1)?.swing).toBe(50);
    expect(report.teams.find(t => t.teamId === 2)?.swing).toBe(50);
  });

  it("leaves swing null when a team has no games on one side of the split", () => {
    const rows: SeasonReportRow[] = [
      game({ gameId: 1, homeTeamId: 1, awayTeamId: 2, home: side(1), away: side(4) }),
    ];

    const teams = buildSeasonReport("2025-26", rows).teams;

    expect(teams.find((t) => t.teamId === 1)).toMatchObject({ tiredGames: 0, swing: null });
    expect(teams.find((t) => t.teamId === 2)).toMatchObject({ restedGames: 0, swing: null });
  });

  it("sorts by swing descending, nulls last, tie-broken on teamId", () => {
    const rows: SeasonReportRow[] = [
      // Home is the fresher side and home always wins here, so whoever is home is
      // rested-and-won and whoever is away is tired-and-lost. Teams 3 and 4 each get
      // one of each → swing +100 both.
      game({ gameId: 1, homeTeamId: 3, awayTeamId: 4, home: side(1), away: side(4) }),
      game({ gameId: 2, homeTeamId: 4, awayTeamId: 3, home: side(1), away: side(4) }),
      // Home is the fresher side again, but here home LOSES, so whoever is home is
      // rested-and-lost and whoever is away is tired-and-won. Teams 5 and 6 each get one of
      // each → swing −100 both.
      //
      // Built this way rather than by making the visitor the fresher side, which is how it
      // used to read: those games are no longer called at all, so they would leave both teams
      // with an empty arm and a null swing instead of the negative one this test needs.
      game({
        gameId: 3,
        homeTeamId: 6,
        awayTeamId: 5,
        home: side(1),
        away: side(4),
        homeScore: 90,
        awayScore: 100,
      }),
      game({
        gameId: 4,
        homeTeamId: 5,
        awayTeamId: 6,
        home: side(1),
        away: side(4),
        homeScore: 90,
        awayScore: 100,
      }),
    ];

    const teams = buildSeasonReport("2025-26", rows).teams;

    // +100 pair first in teamId order, then the −100 pair in teamId order.
    expect(teams.map((t) => t.teamId)).toEqual([3, 4, 5, 6]);
    expect(teams.map((t) => t.swing)).toEqual([100, 100, -100, -100]);
  });

  it("puts every null swing after every scored one, whatever the teamIds", () => {
    const rows: SeasonReportRow[] = [
      // Team 1 is the fresher side here and wins → rested 1-0.
      game({ gameId: 1, homeTeamId: 1, awayTeamId: 9, home: side(1), away: side(4) }),
      // Team 1 is the tireder side here and loses → tired 0-1. Team 2 only ever rests.
      game({ gameId: 2, homeTeamId: 2, awayTeamId: 1, home: side(1), away: side(4) }),
    ];

    const teams = buildSeasonReport("2025-26", rows).teams;

    // Team 1 has both arms (+100); teams 2 and 9 have one arm each, so they trail in teamId order.
    expect(teams.map((t) => t.teamId)).toEqual([1, 2, 9]);
    expect(teams.map((t) => t.swing)).toEqual([100, null, null]);
  });
});

describe("buildSeasonReport — schedule tax", () => {
  it("counts schedule facts on every completed game, including neutral ones", () => {
    const rows: SeasonReportRow[] = [
      game({
        gameId: 1,
        homeTeamId: 1,
        awayTeamId: 2,
        // Neutral, so this game contributes to no rate at all.
        home: side(1, { travelLegMiles: 500.4, isBackToBack: true }),
        away: side(1.2, { travelLegMiles: 1200.6, isThreeInFour: true, hasTimeZoneDisplacement: true }),
      }),
    ];

    const teams = buildSeasonReport("2025-26", rows).teams;

    expect(teams.find((t) => t.teamId === 1)).toMatchObject({
      restedGames: 0,
      tiredGames: 0,
      travelMiles: 500,
      backToBacks: 1,
      threeInFours: 0,
      jetLagGames: 0,
    });
    expect(teams.find((t) => t.teamId === 2)).toMatchObject({
      travelMiles: 1201,
      backToBacks: 0,
      threeInFours: 1,
      jetLagGames: 1,
    });
  });

  it("ignores games without a final score, so future travel is not counted as flown", () => {
    // Once a season is underway its figures describe what happened, so a fixture still ahead
    // contributes no miles. The 999 below must not appear anywhere in the total.
    const rows: SeasonReportRow[] = [
      game({ gameId: 1, homeTeamId: 1, home: side(1, { travelLegMiles: 100 }) }),
      game({
        gameId: 2,
        homeTeamId: 1,
        status: "scheduled",
        homeScore: null,
        awayScore: null,
        home: side(1, { travelLegMiles: 999 }),
      }),
    ];

    const report = buildSeasonReport("2025-26", rows);
    expect(report.basis).toBe("played");
    expect(report.teams.find((t) => t.teamId === 1)!.travelMiles).toBe(100);
  });
});

import { allSeasonHomeRateExcluding, allSeasonNormExcluding } from "@/lib/season-report";

describe("buildSeasonReport — loudest calls", () => {
  it("ranks by rest advantage rather than margin, and signs the margin from the rested side", () => {
    const rows: SeasonReportRow[] = [
      // Small gap, huge margin. Must NOT outrank the game below.
      game({ gameId: 1, home: side(1), away: side(2), homeScore: 140, awayScore: 90 }),
      // Big gap, small margin, and the rested side lost.
      game({ gameId: 2, home: side(1), away: side(9), homeScore: 98, awayScore: 100 }),
    ];

    const calls = buildSeasonReport("2025-26", rows).loudestCalls;

    expect(calls.map((c) => c.gameId)).toEqual([2, 1]);
    expect(calls[0]).toMatchObject({
      restAdvantage: 8,
      advantageTeam: "home",
      restedTeamWon: false,
      restedMargin: -2,
    });
    expect(calls[1]).toMatchObject({ restedTeamWon: true, restedMargin: 50 });
  });

  it("keeps at most ten, tie-broken on date then gameId", () => {
    const rows: SeasonReportRow[] = Array.from({ length: 12 }, (_, i) =>
      game({ gameId: 100 - i, date: "2025-11-02", home: side(1), away: side(4) })
    );

    const calls = buildSeasonReport("2025-26", rows).loudestCalls;

    expect(calls).toHaveLength(10);
    // Every gap is identical, so the tie-break decides: ascending gameId.
    expect(calls.map((c) => c.gameId)).toEqual([89, 90, 91, 92, 93, 94, 95, 96, 97, 98]);
  });

  it("excludes neutral games — a call the model never made is not a loud one", () => {
    const rows: SeasonReportRow[] = [game({ gameId: 1, home: side(1), away: side(1.2) })];

    expect(buildSeasonReport("2025-26", rows).loudestCalls).toEqual([]);
  });
});

describe("buildSeasonReport — fatigue calendar", () => {
  it("buckets into seven-day weeks counted from the season's first game", () => {
    const rows: SeasonReportRow[] = [
      game({ gameId: 1, date: "2025-10-21", home: side(2), away: side(4) }), // week 1
      game({ gameId: 2, date: "2025-10-27", home: side(3), away: side(3) }), // week 1 (day 6)
      game({ gameId: 3, date: "2025-10-28", home: side(6), away: side(8) }), // week 2 (day 7)
    ];

    const weeks = buildSeasonReport("2025-26", rows).weeks;

    expect(weeks).toEqual([
      { week: 1, startDate: "2025-10-21", games: 2, avgFatigue: 3 },
      { week: 2, startDate: "2025-10-28", games: 1, avgFatigue: 7 },
    ]);
  });

  it("averages across both sides of every completed game, decidable or not", () => {
    const rows: SeasonReportRow[] = [
      game({ gameId: 1, date: "2025-10-21", home: side(1), away: side(1.2) }), // neutral
    ];

    expect(buildSeasonReport("2025-26", rows).weeks).toEqual([
      { week: 1, startDate: "2025-10-21", games: 1, avgFatigue: 1.1 },
    ]);
  });

  it("publishes ordered daily means for eligible finals, leaving unmeasured dates absent", () => {
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1, date: "2025-10-21", home: side(0), away: side(0) }),
      game({ gameId: 2, date: "2025-10-23", home: side(2), away: side(4) }),
      game({ gameId: 3, date: "2025-10-23", home: side(5), away: side(7), neutralSite: true }),
      game({ gameId: 4, date: "2025-10-24", home: null }),
      game({ gameId: 5, date: "2025-10-25", status: "live" }),
      game({ gameId: 6, date: "2025-10-26", awayScore: null }),
      game({ gameId: 7, date: "2025-10-27", status: "scheduled" }),
    ]);

    expect(report.days).toEqual([
      { date: "2025-10-21", games: 1, avgFatigue: 0, backToBacks: 0 },
      { date: "2025-10-23", games: 2, avgFatigue: 4.5, backToBacks: 0 },
    ]);
    expect(report.weeks).toEqual([{ week: 1, startDate: "2025-10-21", games: 3, avgFatigue: 3 }]);
  });

  it("has no weeks at all for a season with nothing completed", () => {
    const report = buildSeasonReport("2025-26", []);
    expect(report.weeks).toEqual([]);
    expect(report.days).toEqual([]);
  });
});

describe("allSeasonNormExcluding", () => {
  it("drops the displayed season so it is not compared against itself", () => {
    const norm = allSeasonNormExcluding(
      [
        { season: "2024-25", games: 100, restedTeamWins: 60 },
        { season: "2025-26", games: 100, restedTeamWins: 40 },
      ],
      "2025-26"
    );

    expect(norm).toBe(60);
  });

  it("pools games rather than averaging season rates", () => {
    // 90 of 200 = 45%. Averaging the two rates would give 50%.
    const norm = allSeasonNormExcluding(
      [
        { season: "2023-24", games: 100, restedTeamWins: 80 },
        { season: "2024-25", games: 100, restedTeamWins: 10 },
      ],
      "2025-26"
    );

    expect(norm).toBe(45);
  });

  it("is null when the displayed season is the only one", () => {
    expect(
      allSeasonNormExcluding([{ season: "2025-26", games: 100, restedTeamWins: 50 }], "2025-26")
    ).toBeNull();
  });
});

describe("allSeasonHomeRateExcluding", () => {
  it("pools the same seasons' home games, so the norm has a baseline from its own years", () => {
    // 2024-25 is the only other season: 70 home wins of 120 = 58.3%.
    const rate = allSeasonHomeRateExcluding(
      [
        { season: "2024-25", homeGames: 120, homeWins: 70 },
        { season: "2025-26", homeGames: 100, homeWins: 90 },
      ],
      "2025-26"
    );

    expect(rate).toBe(58.3);
  });

  it("is null when the displayed season is the only one", () => {
    expect(
      allSeasonHomeRateExcluding([{ season: "2025-26", homeGames: 100, homeWins: 60 }], "2025-26")
    ).toBeNull();
  });
});

describe("buildSeasonReport — rest states and schedule value", () => {
  it("records a rest state for every completed game, including the ones the model declines", () => {
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1 }), // home rested — a call
      game({ gameId: 2, home: side(4), away: side(1) }), // visitor rested — not a call
      game({ gameId: 3, home: side(1), away: side(1.4) }), // neutral
    ]);

    const home = report.teams.find((t) => t.teamId === 1)!;
    const away = report.teams.find((t) => t.teamId === 2)!;

    // Only the first game reaches the two arms, but all three reach the states.
    expect(home.restedGames).toBe(1);
    expect(home.restStates).toEqual({
      restedHome: 1,
      neutralHome: 1,
      tiredHome: 1,
      restedRoad: 0,
      neutralRoad: 0,
      tiredRoad: 0,
    });
    expect(away.restStates).toEqual({
      restedHome: 0,
      neutralHome: 0,
      tiredHome: 0,
      restedRoad: 1,
      neutralRoad: 1,
      tiredRoad: 1,
    });
  });

  it("leaves an unplayed game out of the states entirely once a season is underway", () => {
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1 }),
      game({ gameId: 2, status: "scheduled", homeScore: null, awayScore: null }),
    ]);

    expect(report.basis).toBe("played");
    const home = report.teams.find((t) => t.teamId === 1)!;
    // One game's worth of states, not two.
    const total = Object.values(home.restStates).reduce((a, b) => a + b, 0);
    expect(total).toBe(1);
  });

  it("nets the edges held against the edges faced, and prices them under half a win", () => {
    const rows = [
      ...Array.from({ length: 12 }, (_, i) => game({ gameId: i + 1 })),
      ...Array.from({ length: 4 }, (_, i) =>
        game({ gameId: i + 20, homeTeamId: 2, awayTeamId: 1 })
      ),
    ];
    const report = buildSeasonReport("2025-26", rows);
    const home = report.teams.find((t) => t.teamId === 1)!;

    expect(home.scheduleValueWins).toBeGreaterThan(0);
    expect(Math.abs(home.scheduleValueWins)).toBeLessThan(0.5);
  });

  /**
   * The defect this section exists to stop repeating. Both teams below convert rest at exactly
   * the league rate — neither is better than the other at anything — and both still post a
   * twenty-point swing, because the rested arm is played at home and the tired arm on the road.
   * A swing column read against zero would call both of them elite.
   */
  it("sets the swing baseline to the venue offset a team with no skill still posts", () => {
    const rows = [
      ...Array.from({ length: 10 }, (_, i) =>
        game({
          gameId: i + 1,
          homeTeamId: 1,
          awayTeamId: 2,
          homeScore: i < 6 ? 100 : 90,
          awayScore: i < 6 ? 90 : 100,
        })
      ),
      ...Array.from({ length: 10 }, (_, i) =>
        game({
          gameId: i + 11,
          homeTeamId: 2,
          awayTeamId: 1,
          homeScore: i < 6 ? 100 : 90,
          awayScore: i < 6 ? 90 : 100,
        })
      ),
    ];
    const report = buildSeasonReport("2025-26", rows);

    // League: 20 called games, 12 won by the rested home side → 60% against 40% on the road.
    expect(report.overall.winPct).toBe(60);
    expect(report.swingBaseline).toBe(20);

    for (const team of report.teams) {
      expect(team.restedWinPct).toBe(60);
      expect(team.tiredWinPct).toBe(40);
      expect(team.swing).toBe(20);
      // The whole point: identical to the baseline, so the skill on display is zero.
      expect(team.swing).toBe(report.swingBaseline);
    }
  });

  it("has no swing baseline when no game carried a called rest edge", () => {
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1, home: side(1), away: side(1.4) }),
    ]);

    expect(report.swingBaseline).toBeNull();
  });
});

describe("buildSeasonReport — the schedule basis", () => {
  it("reports the published schedule when not one game has been played", () => {
    const rows: SeasonReportRow[] = [
      game({ gameId: 1, status: "scheduled", homeScore: null, awayScore: null, home: side(1), away: side(4) }),
      game({ gameId: 2, status: "scheduled", homeScore: null, awayScore: null, home: side(1), away: side(2) }),
    ];

    const report = buildSeasonReport("2026-27", rows);

    expect(report.basis).toBe("schedule");
    expect(report.completedGames).toBe(0);
    // The half the calendar already decides.
    expect(report.teams.length).toBeGreaterThan(0);
    const home = report.teams.find((t) => t.teamId === 1)!;
    expect(Object.values(home.restStates).reduce((a, b) => a + b, 0)).toBe(2);
  });

  it("still refuses to invent a record, because that half is a result", () => {
    const report = buildSeasonReport("2026-27", [
      game({ gameId: 1, status: "scheduled", homeScore: null, awayScore: null, home: side(1), away: side(4) }),
    ]);

    expect(report.overall.games).toBe(0);
    expect(report.overall.restedTeamWins).toBe(0);
    expect(report.threePlus.games).toBe(0);
    expect(report.swingBaseline).toBeNull();
    expect(report.loudestCalls).toEqual([]);
    // A projected tail on the weekly axis would read as measurement.
    expect(report.weeks).toEqual([]);
    expect(report.teams.every((t) => t.restedWinPct === null && t.swing === null)).toBe(true);
  });

  it("reverts to the played basis the moment one game is final", () => {
    // "So far" and "projected" are different claims, so the report never blends them: one final
    // game switches the whole page to describing that game alone.
    const scheduled = Array.from({ length: 5 }, (_, i) =>
      game({ gameId: i + 2, status: "scheduled", homeScore: null, awayScore: null })
    );

    const before = buildSeasonReport("2026-27", scheduled);
    expect(before.basis).toBe("schedule");
    expect(before.teams.find((t) => t.teamId === 1)!.restStates.restedHome).toBe(5);

    const after = buildSeasonReport("2026-27", [game({ gameId: 1 }), ...scheduled]);
    expect(after.basis).toBe("played");
    expect(after.teams.find((t) => t.teamId === 1)!.restStates.restedHome).toBe(1);
  });

});

/**
 * The season's own "as of" stamp (2026-08-27, docs/UIUX_CHECKLIST.md §5). `/analysis` stamps
 * the global final-game population; this page answers for one selected season, so its date has
 * to come from that season or it is a claim about a different population.
 */
describe("buildSeasonReport — the as-of stamp", () => {
  it("names the most recent final game in the season", () => {
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1, date: "2025-10-21" }),
      game({ gameId: 2, date: "2026-04-12" }),
      game({ gameId: 3, date: "2026-01-05" }),
    ]);

    expect(report.latestFinalDate).toBe("2026-04-12");
  });

  it("does not depend on the order the rows arrive in", () => {
    // The query orders by date, but a stamp that silently relies on caller ordering goes wrong
    // the day someone reorders the read — and nothing else in the report would notice.
    const rows = [
      game({ gameId: 1, date: "2026-04-12" }),
      game({ gameId: 2, date: "2025-10-21" }),
    ];

    expect(buildSeasonReport("2025-26", rows).latestFinalDate).toBe("2026-04-12");
    expect(buildSeasonReport("2025-26", [...rows].reverse()).latestFinalDate).toBe("2026-04-12");
  });

  it("ignores a scheduled game dated after the last final one", () => {
    // The stamp says how current the DATA is. A published fixture two weeks out is not data.
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1, date: "2026-04-12" }),
      game({ gameId: 2, date: "2026-04-26", status: "scheduled", homeScore: null, awayScore: null }),
    ]);

    expect(report.latestFinalDate).toBe("2026-04-12");
  });

  it("counts a final game the aggregates skip for want of a fatigue side", () => {
    // Read before the fatigue filter on purpose: the stamp describes the data, not which games
    // survived into an average. A game played is a game played.
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1, date: "2026-04-10" }),
      game({ gameId: 2, date: "2026-04-12", home: null }),
    ]);

    expect(report.completedGames).toBe(1);
    expect(report.latestFinalDate).toBe("2026-04-12");
  });

  it("is null before the season's first final game", () => {
    // No stamp is rendered then — there is no "as of" before a result, and `AS OF —` spends a
    // line to say nothing.
    const report = buildSeasonReport("2026-27", [
      game({ gameId: 1, status: "scheduled", homeScore: null, awayScore: null }),
    ]);

    expect(report.basis).toBe("schedule");
    expect(report.latestFinalDate).toBeNull();
  });
});

it("treats cancellation as settled while a postponement stays unresolved, excluding both from schedule model totals", () => {
  const cancelled = buildSeasonReport("2026-27", [game({gameId:1,status:"cancelled",homeScore:null,awayScore:null})]);
  const postponed = buildSeasonReport("2026-27", [game({gameId:1,status:"postponed",homeScore:null,awayScore:null})]);
  expect(cancelled.seasonComplete).toBe(true);
  expect(postponed.seasonComplete).toBe(false);
  expect(cancelled.completedGames).toBe(0);
  expect(postponed.completedGames).toBe(0);
  expect(cancelled.teams).toEqual([]);
  expect(postponed.teams).toEqual([]);
});

describe("buildSeasonReport — crowded days", () => {
  it("counts the teams on the second night of a back-to-back, per played day", () => {
    const report = buildSeasonReport("2025-26", [
      game({ gameId: 1, date: "2025-10-21", home: side(1, { isBackToBack: true }), away: side(4, { isBackToBack: true }) }),
      game({ gameId: 2, date: "2025-10-21", homeTeamId: 3, awayTeamId: 4 }),
      game({ gameId: 3, date: "2025-10-23", homeTeamId: 3, awayTeamId: 4, away: side(4, { isBackToBack: true }) }),
      // Not played yet: not a crowded day so far.
      game({ gameId: 4, date: "2025-10-24", status: "scheduled", homeScore: null, awayScore: null, home: side(1, { isBackToBack: true }) }),
    ]);
    expect(report.days.map(({ date, games, backToBacks }) => ({ date, games, backToBacks }))).toEqual([
      { date: "2025-10-21", games: 2, backToBacks: 2 },
      { date: "2025-10-23", games: 1, backToBacks: 1 },
    ]);
  });
});
