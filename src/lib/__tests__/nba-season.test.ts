import { describe, expect, it } from "vitest";
import {
  browsableSeasons,
  currentDisplaySeason,
  defaultNbaSeason,
  formatEasternDateKey,
  formatLocalDateKey,
  isNbaOffSeason,
  NBA_SEASONS,
  nextSeasonLabel,
  pickDefaultGamesDate,
  slateDateKey,
  formatEasternTipTime,
  formatEasternTimestamp,
} from "../nba-season";
import type { GameDateCount } from "@/types";

describe("formatEasternTimestamp", () => {
  it("prints publication times to the minute in Eastern daylight and standard time", () => {
    expect(formatEasternTimestamp("2026-10-29T16:54:50.509Z")).toBe("Oct 29, 2026, 12:54 PM ET");
    expect(formatEasternTimestamp("2026-01-15T03:17:59.999Z")).toBe("Jan 14, 2026, 10:17 PM ET");
  });

  it("preserves a date-only publication label without inventing a time or moving its day", () => {
    expect(formatEasternTimestamp("2026-10-20")).toBe("Oct 20, 2026");
  });

  it("keeps absent or invalid refresh evidence absent", () => {
    expect(formatEasternTimestamp(null)).toBeNull();
    expect(formatEasternTimestamp("not-a-date")).toBeNull();
  });
});

function dates(values: string[]): GameDateCount[] {
  return values.map((date) => ({ date, gameCount: 1, clearHomeRested: 0, measuredGames: 1 }));
}

describe("pickDefaultGamesDate", () => {
  it("picks today when today has games", () => {
    expect(
      pickDefaultGamesDate(
        "2026-03-30",
        dates(["2026-03-28", "2026-03-30", "2026-04-01"])
      )
    ).toBe("2026-03-30");
  });

  it("picks the last regular-season date after the season ends in May", () => {
    expect(
      pickDefaultGamesDate(
        "2026-05-24",
        dates(["2025-10-22", "2026-03-30", "2026-04-12"])
      )
    ).toBe("2026-04-12");
  });

  it("picks the last regular-season date after the season ends in June", () => {
    expect(
      pickDefaultGamesDate(
        "2026-06-30",
        dates(["2025-10-22", "2026-03-30", "2026-04-12"])
      )
    ).toBe("2026-04-12");
  });

  it("picks the first upcoming October date at the start of a new season", () => {
    expect(
      pickDefaultGamesDate(
        "2026-10-01",
        dates(["2026-10-21", "2026-10-23", "2026-11-01"])
      )
    ).toBe("2026-10-21");
  });

  it("picks the next October date when today has no games in October", () => {
    expect(
      pickDefaultGamesDate(
        "2026-10-15",
        dates(["2026-10-12", "2026-10-18", "2026-10-21"])
      )
    ).toBe("2026-10-18");
  });

  it("picks the first October date when October games exist only before today", () => {
    expect(
      pickDefaultGamesDate(
        "2026-10-31",
        dates(["2026-10-21", "2026-10-23", "2026-11-01"])
      )
    ).toBe("2026-10-21");
  });

  it("picks the first available date before the current season starts", () => {
    expect(
      pickDefaultGamesDate(
        "2026-09-30",
        dates(["2026-10-21", "2026-10-23", "2026-11-01"])
      )
    ).toBe("2026-10-21");
  });

  it("returns null when no date data exists", () => {
    expect(pickDefaultGamesDate("2026-05-24", [])).toBeNull();
  });
});

describe("formatLocalDateKey", () => {
  it("formats with local date parts instead of UTC serialization", () => {
    expect(formatLocalDateKey(new Date(2026, 2, 30, 0, 30))).toBe("2026-03-30");
  });
});

describe("formatEasternDateKey", () => {
  it("keeps an evening ET tip on its ET day even though UTC has rolled over (EDT)", () => {
    // 8 PM EDT on Apr 12 = 00:00 UTC Apr 13 — the exact shape of the season-finale bug.
    expect(formatEasternDateKey(new Date("2026-04-13T00:00:00Z"))).toBe("2026-04-12");
  });

  it("handles EST (UTC-5) in midwinter", () => {
    // 10 PM EST Jan 14 = 03:00 UTC Jan 15.
    expect(formatEasternDateKey(new Date("2026-01-15T03:00:00Z"))).toBe("2026-01-14");
  });

  it("matches the UTC date for afternoon ET times", () => {
    expect(formatEasternDateKey(new Date("2026-04-12T18:00:00Z"))).toBe("2026-04-12");
  });

  it("is independent of the process timezone (Seoul, UTC, anywhere)", () => {
    // 2026-07-11 13:00 KST = 04:00 UTC = 00:00 EDT — ET day is Jul 11 regardless of host TZ.
    expect(formatEasternDateKey(new Date("2026-07-11T04:00:00Z"))).toBe("2026-07-11");
    expect(formatEasternDateKey(new Date("2026-07-11T03:59:00Z"))).toBe("2026-07-10");
  });
});

describe("currentDisplaySeason", () => {
  it("returns the in-progress season mid-season", () => {
    expect(currentDisplaySeason("2026-01-15")).toBe("2025-26");
  });

  it("returns the most recently completed season during the July offseason", () => {
    expect(currentDisplaySeason("2026-07-10")).toBe("2025-26");
  });

  it("flips to the new season on Oct 1", () => {
    expect(currentDisplaySeason("2026-10-01")).toBe("2026-27");
  });

  it("still returns the old season on Sep 30, the day before rollover", () => {
    expect(currentDisplaySeason("2026-09-30")).toBe("2025-26");
  });

  it("still returns the current season on Apr 30, its last day", () => {
    expect(currentDisplaySeason("2026-04-30")).toBe("2025-26");
  });

  it("returns the just-completed season on May 1, the first offseason day", () => {
    expect(currentDisplaySeason("2026-05-01")).toBe("2025-26");
  });
});

describe("isNbaOffSeason", () => {
  it("is false mid-season", () => {
    expect(isNbaOffSeason("2026-01-15")).toBe(false);
  });

  it("is true in the July offseason", () => {
    expect(isNbaOffSeason("2026-07-10")).toBe(true);
  });

  it("is false on Oct 1, the season's first day", () => {
    expect(isNbaOffSeason("2026-10-01")).toBe(false);
  });

  it("is true on Sep 30, the day before the season starts", () => {
    expect(isNbaOffSeason("2026-09-30")).toBe(true);
  });

  it("is false on Apr 30, the season's last day", () => {
    expect(isNbaOffSeason("2026-04-30")).toBe(false);
  });

  it("is true on May 1, the first offseason day", () => {
    expect(isNbaOffSeason("2026-05-01")).toBe(true);
  });
});

describe("browsableSeasons", () => {
  const latestWithData = NBA_SEASONS[NBA_SEASONS.length - 1];
  const upcoming = nextSeasonLabel(latestWithData);

  it.each(["-08-15", "-09-01", "-09-30"])(
    "offers the upcoming season during the Aug–Sep window (%s)",
    (suffix) => {
      const seasons = browsableSeasons(`2026${suffix}`);

      expect(seasons).toContain(upcoming);
      expect(seasons.length).toBe(NBA_SEASONS.length + 1);
    }
  );

  it.each(["2026-07-31", "2026-10-01", "2026-12-25", "2027-01-15", "2027-04-30"])(
    "does not offer it outside that window (%s)",
    (todayKey) => {
      expect(browsableSeasons(todayKey)).toEqual(NBA_SEASONS);
    }
  );

  it("never drops or reorders the seasons that have data", () => {
    const seasons = browsableSeasons("2026-08-15");

    expect(seasons.slice(0, NBA_SEASONS.length)).toEqual([...NBA_SEASONS]);
  });

  it("leaves the backtest count untouched — the reason this list is separate", () => {
    // Widening NBA_SEASONS in August would list a season with no completed games.
    const before = NBA_SEASONS.length;
    browsableSeasons("2026-08-15");

    expect(NBA_SEASONS.length).toBe(before);
    expect(NBA_SEASONS).not.toContain(upcoming);
  });

  it("appends exactly one season, not an open-ended run of future ones", () => {
    const seasons = browsableSeasons("2026-08-15");

    expect(seasons).not.toContain(nextSeasonLabel(upcoming));
  });
});

describe("defaultNbaSeason", () => {
  const latestWithData = NBA_SEASONS[NBA_SEASONS.length - 1];
  const upcoming = nextSeasonLabel(latestWithData);

  it.each(["2026-08-01", "2026-08-18", "2026-09-30"])(
    "opens on the upcoming season once its schedule is browsable (%s)",
    (todayKey) => {
      // The point of the change: on schedule-release day the board must not open on the
      // season that just ended, with the new calendar hidden behind the dropdown.
      expect(defaultNbaSeason(todayKey)).toBe(upcoming);
    }
  );

  it.each(["2026-07-31", "2026-10-01", "2027-01-15", "2027-04-30"])(
    "opens on the newest season with data outside that window (%s)",
    (todayKey) => {
      expect(defaultNbaSeason(todayKey)).toBe(latestWithData);
    }
  );

  it("never returns a season the selector cannot offer", () => {
    // The board's default and its dropdown read the same list; if they ever diverge the
    // select renders with a value none of its options carry and silently shows the wrong one.
    for (const todayKey of ["2026-07-31", "2026-08-18", "2026-10-01", "2027-02-01"]) {
      expect(browsableSeasons(todayKey)).toContain(defaultNbaSeason(todayKey));
    }
  });
});

describe("formatEasternTipTime", () => {
  it("formats a winter tip in EST", () => {
    // 2025-01-15 00:30 UTC = 2025-01-14 19:30 EST.
    expect(formatEasternTipTime("2025-01-15T00:30:00Z")).toBe("7:30 PM ET");
  });

  it("formats an autumn tip in EDT — the DST side of the same clock", () => {
    // 2024-10-23 23:00 UTC = 19:00 EDT.
    expect(formatEasternTipTime("2024-10-23T23:00:00Z")).toBe("7:00 PM ET");
  });

  it("returns null for null — a missing time renders as its absence, never a guess", () => {
    expect(formatEasternTipTime(null)).toBeNull();
  });

  it("returns null for an unparseable instant", () => {
    expect(formatEasternTipTime("not-a-date")).toBeNull();
  });
});

describe("slateDateKey", () => {
  it("keeps the game day until 6 AM ET, so late games stay on the board past midnight", () => {
    // 12:30 AM ET on Oct 21 (EDT): the 10 PM ET games of Oct 20 are still being played.
    expect(slateDateKey(new Date("2026-10-21T04:30:00Z"))).toBe("2026-10-20");
    expect(slateDateKey(new Date("2026-10-21T09:59:00Z"))).toBe("2026-10-20");
  });

  it("moves to the new day at 6 AM ET", () => {
    expect(slateDateKey(new Date("2026-10-21T10:00:00Z"))).toBe("2026-10-21");
  });

  it("holds the same hour after the clocks change", () => {
    // EST: 6 AM ET is 11:00 UTC.
    expect(slateDateKey(new Date("2026-12-02T10:59:00Z"))).toBe("2026-12-01");
    expect(slateDateKey(new Date("2026-12-02T11:00:00Z"))).toBe("2026-12-02");
  });

  it("holds until 6 AM on the ET clock on the morning the clocks fall back", () => {
    // 2026-11-01: 2 AM EDT becomes 1 AM EST, so midnight to 6 AM is seven hours long.
    expect(slateDateKey(new Date("2026-11-01T10:30:00Z"))).toBe("2026-10-31"); // 5:30 AM EST
    expect(slateDateKey(new Date("2026-11-01T11:00:00Z"))).toBe("2026-11-01"); // 6:00 AM EST
  });

  it("moves at 6 AM on the ET clock on the morning the clocks spring forward", () => {
    // 2027-03-14: 2 AM EST becomes 3 AM EDT, so midnight to 6 AM is five hours long.
    expect(slateDateKey(new Date("2027-03-14T09:59:00Z"))).toBe("2027-03-13"); // 5:59 AM EDT
    expect(slateDateKey(new Date("2027-03-14T10:00:00Z"))).toBe("2027-03-14"); // 6:00 AM EDT
  });
});
