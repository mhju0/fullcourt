import { describe, expect, it } from "vitest";
import {
  calendarView,
  seasonCalendarDays,
  canShiftDay,
  daysInMonth,
  initSlate,
  monthCalendar,
  monthTabs,
  slateMonth,
  slateReducer,
  weekDays,
  type SlateState,
  type SlateStatus,
} from "@/lib/game-slate-machine";
import type { GameDateCount, GameResponse } from "@/types";

const day = (date: string, gameCount = 5): GameDateCount => ({ date, gameCount, clearHomeRested: 0, measuredGames: gameCount });

// Dec 2024 -> Jan 2025, so month- and year-crossing are both covered.
const DAYS: GameDateCount[] = [
  day("2024-10-22", 2),
  day("2024-12-25", 11),
  day("2024-12-31", 4),
  day("2025-01-01", 3),
  day("2025-01-15", 7),
];

const game = (id: number): GameResponse =>
  ({ id, date: "2024-12-25", season: "2024-25" }) as GameResponse;

function base(overrides: Partial<SlateState> = {}): SlateState {
  return {
    ...initSlate({ season: "2024-25", fallbackMonth: 10, todayKey: "2024-12-25" }),
    ...overrides,
  };
}

/** A state that has finished loading days and settled on 2024-12-25. */
function ready(overrides: Partial<SlateState> = {}): SlateState {
  return base({
    status: "slateReady",
    days: DAYS,
    daysStatus: "ready",
    selectedDate: "2024-12-25",
    games: [game(1)],
    ...overrides,
  });
}

describe("slateMonth — the month is derived, never stored", () => {
  it("follows the selected date", () => {
    expect(slateMonth(ready())).toBe(12);
    expect(slateMonth(ready({ selectedDate: "2025-01-15" }))).toBe(1);
  });

  it("falls back only while nothing is selected", () => {
    expect(slateMonth(base())).toBe(10);
  });

  // The regression that motivated the whole design: the old code stored `month`
  // beside `selectedDateKey` and reconciled them with a setState during render.
  // Here, shifting across a boundary moves the month with no extra event.
  it("crosses a month boundary on a day shift with no separate sync", () => {
    const afterShift = slateReducer(ready({ selectedDate: "2024-12-31" }), {
      type: "DAY_SHIFTED",
      delta: 1,
    });
    expect(afterShift.selectedDate).toBe("2025-01-01");
    expect(slateMonth(afterShift)).toBe(1);
  });

  it("crosses a year boundary backwards", () => {
    const back = slateReducer(ready({ selectedDate: "2025-01-01" }), {
      type: "DAY_SHIFTED",
      delta: -1,
    });
    expect(back.selectedDate).toBe("2024-12-31");
    expect(slateMonth(back)).toBe(12);
  });
});

describe("MONTH_SELECTED — resolves from memory, so nothing can revert it", () => {
  it("jumps to the month's first day with games and loads it", () => {
    const next = slateReducer(ready(), { type: "MONTH_SELECTED", month: 1 });
    expect(next.selectedDate).toBe("2025-01-01");
    expect(next.status).toBe("loadingSlate");
    // Never re-enters loadingDays: the day list is already in hand, which is what
    // removed the need for the old pendingSelectionResetRef handshake.
    expect(next.days).toBe(ready().days);
  });

  it("ignores a month the season never played", () => {
    const state = ready();
    expect(slateReducer(state, { type: "MONTH_SELECTED", month: 9 })).toBe(state);
  });

  it("ignores a click on the month already showing", () => {
    const state = ready();
    expect(slateReducer(state, { type: "MONTH_SELECTED", month: 12 })).toBe(state);
  });
});

describe("SLATE_RESOLVED / SLATE_REJECTED — stale responses are dropped", () => {
  it("applies a response for the selected date", () => {
    const next = slateReducer(base({ status: "loadingSlate", selectedDate: "2024-12-25" }), {
      type: "SLATE_RESOLVED",
      date: "2024-12-25",
      games: [game(1), game(2)],
    });
    expect(next.status).toBe("slateReady");
    expect(next.games).toHaveLength(2);
  });

  it("distinguishes a resolved-but-empty day from an error", () => {
    const next = slateReducer(base({ status: "loadingSlate", selectedDate: "2024-12-26" }), {
      type: "SLATE_RESOLVED",
      date: "2024-12-26",
      games: [],
    });
    expect(next.status).toBe("slateEmpty");
  });

  // The old code guarded only with AbortController; a response that landed after
  // the user moved on could still be applied.
  it("drops a response for a date the user already left", () => {
    const state = base({ status: "loadingSlate", selectedDate: "2025-01-15" });
    const stale = slateReducer(state, {
      type: "SLATE_RESOLVED",
      date: "2024-12-25",
      games: [game(9)],
    });
    expect(stale).toBe(state);
  });

  it("drops a stale rejection too", () => {
    const state = base({ status: "loadingSlate", selectedDate: "2025-01-15" });
    expect(
      slateReducer(state, { type: "SLATE_REJECTED", date: "2024-12-25", message: "boom" })
    ).toBe(state);
  });
});

describe("DAYS_RESOLVED / DAYS_REJECTED", () => {
  it("picks today when today has games", () => {
    const next = slateReducer(base(), { type: "DAYS_RESOLVED", season: "2024-25", generation: 0, days: DAYS });
    expect(next.selectedDate).toBe("2024-12-25");
    expect(next.status).toBe("loadingSlate");
    expect(slateMonth(next)).toBe(12);
  });

  it("picks today even when it has no games", () => {
    const next = slateReducer(base({ todayKey: "2024-12-28" }), {
      type: "DAYS_RESOLVED", season: "2024-25", generation: 0,
      days: DAYS,
    });
    expect(next.selectedDate).toBe("2024-12-28");
  });

  it("reports a season with no games rather than selecting nothing silently", () => {
    const next = slateReducer(base(), { type: "DAYS_RESOLVED", season: "2024-25", generation: 0, days: [] });
    expect(next.status).toBe("noDays");
    expect(next.selectedDate).toBeNull();
  });

  it("keeps a date the user already chose instead of reverting to the default", () => {
    // The EDGES AHEAD strip's deep jump: DATE_SELECTED lands before the season's day
    // list resolves. The day list must not steamroll the user's position.
    const state = base({ status: "loadingSlate", selectedDate: "2024-12-31" });
    const next = slateReducer(state, { type: "DAYS_RESOLVED", season: "2024-25", generation: 0, days: DAYS });
    expect(next.selectedDate).toBe("2024-12-31");
    expect(next.status).toBe("loadingSlate");
    expect(next.days).toBe(DAYS);
  });

  it("preserves an explicitly selected no-game day", () => {
    const state = base({ status: "loadingSlate", selectedDate: "2024-12-24" });
    const next = slateReducer(state, { type: "DAYS_RESOLVED", season: "2024-25", generation: 0, days: DAYS });
    expect(next.selectedDate).toBe("2024-12-24");
  });

  it("surfaces the failure message and clears the day list", () => {
    const next = slateReducer(base({ days: DAYS }), {
      type: "DAYS_REJECTED", season: "2024-25", generation: 0,
      message: "Failed to load dates",
    });
    expect(next.status).toBe("daysError");
    expect(next.message).toBe("Failed to load dates");
    expect(next.days).toHaveLength(0);
  });
});

describe("SEASON_SELECTED", () => {
  it("invalidates the day list and the position", () => {
    const next = slateReducer(ready(), { type: "SEASON_SELECTED", season: "2023-24" });
    expect(next.status).toBe("loadingDays");
    expect(next.season).toBe("2023-24");
    expect(next.days).toHaveLength(0);
    expect(next.selectedDate).toBeNull();
    expect(next.games).toHaveLength(0);
  });

  it("ignores a re-select of the current season", () => {
    const state = ready();
    expect(slateReducer(state, { type: "SEASON_SELECTED", season: "2024-25" })).toBe(state);
  });
});

describe("no-op events return the same state by identity", () => {
  it("shifts nothing when no date is selected", () => {
    const state = base();
    expect(slateReducer(state, { type: "DAY_SHIFTED", delta: 1 })).toBe(state);
  });

  it("ignores re-selecting the current date", () => {
    const state = ready();
    expect(slateReducer(state, { type: "DATE_SELECTED", date: "2024-12-25" })).toBe(state);
  });
});

describe("monthTabs", () => {
  it("counts days per month and marks months the season never played", () => {
    const tabs = monthTabs(ready());
    const byValue = Object.fromEntries(tabs.map((t) => [t.value, t]));
    expect(byValue[12].dayCount).toBe(31);
    expect(byValue[1].dayCount).toBe(15);
    expect(byValue[10].dayCount).toBe(10);
    // Internal empty dates remain selectable.
    expect(byValue[11].dayCount).toBe(30);
  });

  // 2020-21 ran to 16 May and 2019-20 to 11 October 2020. Both were unreachable through this
  // component until 2026-07-30: the tab list stopped at April, so the days existed in the
  // response and had nowhere to be clicked.
  it("adds a tab for months the season overran into, in season order", () => {
    const tabs = monthTabs(
      ready({ days: [day("2021-04-30"), day("2021-05-16", 8), day("2020-12-22")] })
    );
    const overrun = tabs.find((t) => t.value === 5);
    expect(overrun?.label).toBe("May");
    expect(overrun?.dayCount).toBe(16);
    // Last, not filed before January the way a numeric sort would put it.
    expect(tabs.at(-1)?.value).toBe(5);
    expect(tabs.map((t) => t.value).indexOf(5)).toBeGreaterThan(
      tabs.map((t) => t.value).indexOf(1)
    );
  });

  it("shows no month outside Oct-Apr when the season stayed inside it", () => {
    expect(monthTabs(ready()).map((t) => t.value)).toEqual([10, 11, 12, 1]);
  });

  it("marks exactly one tab selected", () => {
    expect(monthTabs(ready()).filter((t) => t.isSelected)).toHaveLength(1);
  });
});

describe("daysInMonth", () => {
  it("returns only the derived month's days", () => {
    const days = daysInMonth(ready());
    expect(days).toHaveLength(31);
    expect(days[0]).toEqual(day("2024-12-01", 0));
    expect(days[24]).toEqual(day("2024-12-25", 11));
  });
});

describe("calendarView is total — the region can never render nothing", () => {
  const ALL: SlateStatus[] = [
    "loadingDays",
    "daysError",
    "noDays",
    "loadingSlate",
    "slateError",
    "slateEmpty",
    "slateReady",
  ];

  // This is the shape of the bug the old code carried: a failed dates fetch left
  // errorGames null and selectedDateKey null, so every branch was false and the
  // section rendered an empty body under its own header. It needed an
  // `errorGames ?? errorDates` patch. Here, every status maps to a rendering.
  it("uses the calendar lifecycle independently of every matchup status", () => {
    for (const status of ALL) {
      expect(calendarView(ready({ status }))).toEqual({ kind: "days" });
      expect(calendarView(ready({ status, daysStatus: "loading" }))).toEqual({ kind: "loading" });
      expect(calendarView(ready({ status, daysStatus: "error", daysMessage: "Dates unavailable" })))
        .toEqual({ kind: "error", message: "Dates unavailable" });
    }
  });

  it("always carries a message when it reports an error", () => {
    const view = calendarView(base({ status: "daysError", daysStatus: "error", daysMessage: null }));
    expect(view.kind).toBe("error");
    if (view.kind === "error") expect(view.message.length).toBeGreaterThan(0);
  });

  it("reports empty for a loaded month that holds no days", () => {
    // Reachable by shifting off the end of a month's games, e.g. into November.
    expect(calendarView(ready({ selectedDate: "2025-02-05" })).kind).toBe("empty");
  });
});


describe("LOCATION_RESTORED", () => {
  it("keeps loaded games when only density or unrelated URL state changed", () => {
    const state = ready();
    expect(slateReducer(state, { type: "LOCATION_RESTORED", season: state.season, date: state.selectedDate })).toBe(state);
  });

  it("restores another season and preserves an empty date through its calendar response", () => {
    const state = slateReducer(ready(), { type: "LOCATION_RESTORED", season: "2023-24", date: "2023-12-24" });
    const next = slateReducer(state, { type: "DAYS_RESOLVED", season: state.season, generation: state.daysGeneration, days: [] });
    expect(next.season).toBe("2023-24");
    expect(next.selectedDate).toBe("2023-12-24");
    expect(next.status).toBe("loadingSlate");
  });
});

describe("RETRY_REQUESTED — a failed load can be asked for again", () => {
  it("returns a failed day list to loading and asks for a new fetch", () => {
    const failed = base({ status: "daysError", daysStatus: "error", daysMessage: "boom", message: "boom" });
    const next = slateReducer(failed, { type: "RETRY_REQUESTED" });
    expect(next.status).toBe("loadingDays");
    expect(next.message).toBeNull();
    expect(next.daysGeneration).toBe(failed.daysGeneration + 1);
    expect(next.attempt).toBe(failed.attempt);
  });

  it("returns a failed slate to loading on the same date", () => {
    const failed = ready({ status: "slateError", games: [], message: "boom" });
    const next = slateReducer(failed, { type: "RETRY_REQUESTED" });
    expect(next.status).toBe("loadingSlate");
    expect(next.selectedDate).toBe("2024-12-25");
    expect(next.message).toBeNull();
    expect(next.attempt).toBe(failed.attempt + 1);
  });

  it("is ignored when nothing failed, so a stray click cannot refetch a good slate", () => {
    const state = ready();
    expect(slateReducer(state, { type: "RETRY_REQUESTED" })).toBe(state);
  });
});

describe("the phone week strip and month grid", () => {
  it("lists the Sunday-to-Saturday week around the selected date, with 0 for days without games", () => {
    // 2024-12-25 is a Wednesday.
    expect(weekDays(ready())).toEqual([
      { date: "2024-12-22", gameCount: 0, clearHomeRested: 0, measuredGames: 0 },
      { date: "2024-12-23", gameCount: 0, clearHomeRested: 0, measuredGames: 0 },
      { date: "2024-12-24", gameCount: 0, clearHomeRested: 0, measuredGames: 0 },
      { date: "2024-12-25", gameCount: 11, clearHomeRested: 0, measuredGames: 11 },
      { date: "2024-12-26", gameCount: 0, clearHomeRested: 0, measuredGames: 0 },
      { date: "2024-12-27", gameCount: 0, clearHomeRested: 0, measuredGames: 0 },
      { date: "2024-12-28", gameCount: 0, clearHomeRested: 0, measuredGames: 0 },
    ]);
  });

  it("crosses a year boundary inside one week", () => {
    const week = weekDays(ready({ selectedDate: "2024-12-31" }));
    expect(week.map((d) => d.date)).toEqual([
      "2024-12-29", "2024-12-30", "2024-12-31", "2025-01-01", "2025-01-02", "2025-01-03", "2025-01-04",
    ]);
    expect(week[2].gameCount).toBe(4);
    expect(week[3].gameCount).toBe(3);
  });

  it("has no week before a date is selected", () => {
    expect(weekDays(base())).toEqual([]);
    expect(monthCalendar(base())).toEqual({ leadingBlanks: 0, days: [] });
  });

  it("lays the month out Sunday-first with every calendar day", () => {
    // December 2024 starts on a Sunday; January 2025 on a Wednesday.
    const december = monthCalendar(ready());
    expect(december.leadingBlanks).toBe(0);
    expect(december.days).toHaveLength(31);
    expect(december.days[24]).toEqual({ date: "2024-12-25", gameCount: 11, clearHomeRested: 0, measuredGames: 11 });
    expect(december.days[0]).toEqual({ date: "2024-12-01", gameCount: 0, clearHomeRested: 0, measuredGames: 0 });

    const january = monthCalendar(ready({ selectedDate: "2025-01-15" }));
    expect(january.leadingBlanks).toBe(3);
    expect(january.days).toHaveLength(15);
  });

  it("a day step from Saturday moves the strip to the next Sunday-to-Saturday week", () => {
    // 2024-12-28 is a Saturday; the phone arrows step one day, and the strip follows the date.
    const next = slateReducer(ready({ selectedDate: "2024-12-28" }), { type: "DAY_SHIFTED", delta: 1 });
    expect(next.selectedDate).toBe("2024-12-29");
    expect(weekDays(next).map((d) => d.date)).toEqual([
      "2024-12-29", "2024-12-30", "2024-12-31", "2025-01-01", "2025-01-02", "2025-01-03", "2025-01-04",
    ]);
    const back = slateReducer(next, { type: "DAY_SHIFTED", delta: -1 });
    expect(weekDays(back)[6].date).toBe("2024-12-28");
  });
});


describe("calendar readiness during an explicit URL load", () => {
  it("keeps dates loading when the selected slate resolves first", () => {
    const restored = slateReducer(base(), {
      type: "LOCATION_RESTORED", season: "2024-25", date: "2024-12-25",
    });
    const loaded = slateReducer(restored, {
      type: "SLATE_RESOLVED", date: "2024-12-25", games: [game(1)], generation: restored.generation,
    });
    expect(loaded.status).toBe("slateReady");
    expect(calendarView(loaded)).toEqual({ kind: "loading" });
    expect(weekDays(loaded)).toEqual([]);
    expect(monthCalendar(loaded).days).toEqual([]);
  });

  it("keeps dates loading when the explicitly selected day has no games", () => {
    const restored = slateReducer(base(), {
      type: "LOCATION_RESTORED", season: "2024-25", date: "2024-12-24",
    });
    const loaded = slateReducer(restored, {
      type: "SLATE_RESOLVED", date: "2024-12-24", games: [], generation: restored.generation,
    });
    expect(loaded.status).toBe("slateEmpty");
    expect(calendarView(loaded)).toEqual({ kind: "loading" });
  });
});


describe("independent calendar request lifecycle", () => {
  const restore = (state: SlateState, season = "2024-25", date: string | null = "2024-12-25") =>
    slateReducer(state, { type: "LOCATION_RESTORED", season, date });
  const dates = (state: SlateState, values = DAYS) => slateReducer(state, {
    type: "DAYS_RESOLVED", season: state.season, generation: state.daysGeneration, days: values,
  });
  const failDates = (state: SlateState) => slateReducer(state, {
    type: "DAYS_REJECTED", season: state.season, generation: state.daysGeneration, message: "Dates unavailable",
  });
  const loadedSlate = (state: SlateState, games = [game(1)]) => slateReducer(state, {
    type: "SLATE_RESOLVED", date: state.selectedDate!, generation: state.generation, games, checkedAt: 100,
  });

  it("accepts late dates without changing the loaded slate or its refresh identity", () => {
    const loaded = loadedSlate(restore(base()));
    const next = dates(loaded);
    expect(calendarView(next).kind).toBe("days");
    expect(next.selectedDate).toBe(loaded.selectedDate);
    expect(next.games).toBe(loaded.games);
    expect(next.generation).toBe(loaded.generation);
    expect(next.checkedAt).toBe(100);
    expect(weekDays(next).find(day => day.date === "2024-12-25")?.gameCount).toBe(1);
  });

  it("keeps a same-season pending calendar through Back/Forward date changes", () => {
    const first = restore(base());
    const next = restore(first, first.season, "2024-12-24");
    expect(next.daysGeneration).toBe(first.daysGeneration);
    expect(calendarView(next).kind).toBe("loading");
    expect(dates(next).selectedDate).toBe("2024-12-24");
    expect(dates(next).daysStatus).toBe("ready");
  });

  it("preserves a resolved empty calendar when restoring another no-game date", () => {
    const empty = dates(loadedSlate(restore(base()), []), []);
    const restored = restore(empty, empty.season, "2024-12-24");
    expect(restored.daysStatus).toBe("ready");
    expect(calendarView(restored).kind).toBe("empty");
    expect(weekDays(restored)).toHaveLength(7);
    expect(weekDays(restored).every(day => day.gameCount === 0)).toBe(true);
  });

  it("restores the season default using its resolved calendar without a new dates request", () => {
    const selected = ready({ selectedDate: "2025-01-15", generation: 3 });
    const restored = restore(selected, selected.season, null);
    expect(restored.selectedDate).toBe("2024-12-25");
    expect(restored.daysGeneration).toBe(selected.daysGeneration);
    expect(restored.daysStatus).toBe("ready");
    expect(restored.status).toBe("loadingSlate");
  });

  it("preserves games and date when calendar fails, then retries only the dates", () => {
    const loaded = loadedSlate(restore(base()));
    const failed = failDates(loaded);
    expect(failed.status).toBe("slateReady");
    expect(failed.selectedDate).toBe(loaded.selectedDate);
    expect(failed.games).toBe(loaded.games);
    expect(calendarView(failed)).toEqual({ kind: "error", message: "Dates unavailable" });
    expect(weekDays(failed)).toEqual([]);
    const retry = slateReducer(failed, { type: "RETRY_REQUESTED" });
    expect(calendarView(retry).kind).toBe("loading");
    expect(retry.daysGeneration).toBe(failed.daysGeneration + 1);
    expect(retry.generation).toBe(failed.generation);
    expect(retry.attempt).toBe(failed.attempt);
    expect(retry.games).toBe(loaded.games);
    expect(retry.checkedAt).toBe(100);
    expect(dates(retry).status).toBe("slateReady");
  });

  it("does not hide calendar failure when the slate or a background refresh resolves later", () => {
    const failed = failDates(restore(base()));
    const loaded = loadedSlate(failed);
    const refreshing = slateReducer(loaded, { type: "SLATE_REFRESH_STARTED", date: loaded.selectedDate!, generation: loaded.generation });
    expect(refreshing.refreshStatus).toBe("refreshing");
    const refreshed = loadedSlate(refreshing);
    expect(refreshed.status).toBe("slateReady");
    expect(calendarView(refreshed).kind).toBe("error");
  });

  it("retries a failed slate without refetching or hiding a ready calendar", () => {
    const failed = slateReducer(ready(), { type: "SLATE_REJECTED", date: "2024-12-25", generation: 0, message: "Slate unavailable" });
    const retry = slateReducer(failed, { type: "RETRY_REQUESTED" });
    expect(retry.status).toBe("loadingSlate");
    expect(retry.generation).toBe(failed.generation + 1);
    expect(retry.daysGeneration).toBe(failed.daysGeneration);
    expect(calendarView(retry).kind).toBe("days");
  });

  it("ignores late calendar success and failure after switching seasons A → B → A", () => {
    const first = restore(base());
    const other = restore(first, "2023-24", "2023-12-25");
    const current = restore(other);
    expect(current.daysGeneration).toBeGreaterThan(first.daysGeneration);
    for (const old of [first, other]) {
      expect(slateReducer(current, { type: "DAYS_RESOLVED", season: old.season, generation: old.daysGeneration, days: DAYS })).toBe(current);
      expect(slateReducer(current, { type: "DAYS_REJECTED", season: old.season, generation: old.daysGeneration, message: "Old failure" })).toBe(current);
    }
    expect(calendarView(current).kind).toBe("loading");
    expect(calendarView(dates(current)).kind).toBe("days");
  });

  it("ignores the previous dates attempt after retry, even in the same season", () => {
    const first = restore(base());
    const retry = slateReducer(failDates(first), { type: "RETRY_REQUESTED" });
    expect(slateReducer(retry, { type: "DAYS_RESOLVED", season: first.season, generation: first.daysGeneration, days: [] })).toBe(retry);
    expect(slateReducer(retry, { type: "DAYS_REJECTED", season: first.season, generation: first.daysGeneration, message: "Old failure" })).toBe(retry);
  });

  it("retries both failed resources without conflating their identities", () => {
    const failed = slateReducer(failDates(restore(base())), { type: "SLATE_REJECTED", date: "2024-12-25", message: "Slate unavailable" });
    const retry = slateReducer(failed, { type: "RETRY_REQUESTED" });
    expect(retry.status).toBe("loadingSlate");
    expect(retry.daysStatus).toBe("loading");
    expect(retry.generation).toBe(failed.generation + 1);
    expect(retry.daysGeneration).toBe(failed.daysGeneration + 1);
    expect(calendarView(dates(loadedSlate(retry))).kind).toBe("days");
  });
});


describe("bounded season calendar", () => {
  it("starts at the exact opener and ends at the finale", () => {
    const state = ready({ days: [day("2026-10-20", 2), day("2027-04-11", 15)] });
    const dates = seasonCalendarDays(state);
    expect(dates[0]).toEqual(day("2026-10-20", 2));
    expect(dates.at(-1)).toEqual(day("2027-04-11", 15));
    expect(dates).toHaveLength(174);
    for (const [date, delta] of [["2026-10-20", -1], ["2027-04-11", 1]] as const) {
      const edge = { ...state, selectedDate: date };
      expect(canShiftDay(edge, delta)).toBe(false);
      expect(slateReducer(edge, { type: "DAY_SHIFTED", delta })).toBe(edge);
    }
  });

  it("keeps opening-week Tuesday aligned after two disabled cells", () => {
    const state = ready({ selectedDate: "2026-10-20", days: [day("2026-10-20"), day("2027-04-11")] });
    expect(monthCalendar(state).leadingBlanks).toBe(2);
    expect(monthCalendar(state).days[0].date).toBe("2026-10-20");
    const week = weekDays(state);
    expect(week).toHaveLength(7);
    expect(week.slice(0, 2).every(day => day.disabled)).toBe(true);
    expect(week[2]).toEqual(day("2026-10-20"));
  });

  it("includes leap day and crosses month/year without DST arithmetic", () => {
    const state = ready({ days: [day("2023-12-31"), day("2024-03-01")] });
    expect(seasonCalendarDays(state)).toContainEqual(day("2024-02-29", 0));
    expect(seasonCalendarDays(state)).toContainEqual(day("2024-01-01", 0));
  });

  it("preserves exceptional months without filling the 2019-20 suspension", () => {
    const state = ready({ season: "2019-20", days: [day("2019-10-22"), day("2020-03-11"), day("2020-07-30"), day("2020-08-14")] });
    const dates = seasonCalendarDays(state).map(day => day.date);
    expect(dates).toContain("2020-07-30");
    expect(dates).not.toContain("2020-03-12");
    expect(dates).not.toContain("2020-07-29");
    expect(monthTabs(state).map(tab => tab.value)).toEqual([10, 11, 12, 1, 2, 3, 7, 8]);
    expect(slateReducer({ ...state, selectedDate: "2020-03-11" }, { type: "DAY_SHIFTED", delta: 1 }).selectedDate).toBe("2020-07-30");
  });
});


describe("observed slate counts", () => {
  const observe = (state: SlateState, count = 1) => slateReducer(state, {
    type: "SLATE_RESOLVED", date: state.selectedDate!, generation: state.generation,
    games: Array.from({ length: count }, (_, i) => game(i)),
  });

  it("preserves an actual count after navigating away and a late stale calendar response", () => {
    const pending = base({ season: "2026-27", selectedDate: "2026-12-04", status: "loadingSlate" });
    const observed = observe(pending);
    const away = slateReducer(observed, { type: "DATE_SELECTED", date: "2026-12-05" });
    const indexed = slateReducer(away, { type: "DAYS_RESOLVED", season: away.season, generation: away.daysGeneration,
      days: [day("2026-10-20"), day("2027-04-11")] });
    expect(daysInMonth(indexed).find(day => day.date === "2026-12-04")?.gameCount).toBe(1);
    expect(indexed.selectedDate).toBe("2026-12-05");
    expect(indexed.observedCounts).toEqual({ "2026-12-04": 1 });
    const restored = slateReducer(indexed, { type: "LOCATION_RESTORED", season: indexed.season, date: "2026-12-04" });
    expect(restored.observedCounts).toBe(indexed.observedCounts);
  });

  it("updates counts on successful refresh including zero, but retains them on errors", () => {
    const observed = observe(ready());
    const failed = slateReducer(observed, { type: "SLATE_REJECTED", date: observed.selectedDate!, generation: observed.generation,
      background: true, message: "Refresh failed" });
    expect(failed.observedCounts["2024-12-25"]).toBe(1);
    const empty = observe(failed, 0);
    expect(daysInMonth(empty).find(day => day.date === "2024-12-25")?.gameCount).toBe(0);
  });

  it("resets across season switches and ignores obsolete A to B to A responses", () => {
    const observed = observe(ready());
    for (const event of [
      { type: "SEASON_SELECTED", season: "2023-24" },
      { type: "LOCATION_RESTORED", season: "2023-24", date: "2023-12-25" },
    ] as const) {
      const next = slateReducer(observed, event);
      expect(next.observedCounts).toEqual({});
      const back = slateReducer(next, { type: "LOCATION_RESTORED", season: "2024-25", date: observed.selectedDate });
      expect(slateReducer(back, { type: "SLATE_RESOLVED", date: observed.selectedDate!, generation: observed.generation, games: [game(1)] })).toBe(back);
      expect(back.observedCounts).toEqual({});
    }
  });

  it("never expands calendar bounds with a successful out-of-season empty URL", () => {
    const state = observe(ready({ selectedDate: "2024-09-01" }), 0);
    const days = seasonCalendarDays(state);
    expect(days[0].date).toBe("2024-10-22");
    expect(days.at(-1)?.date).toBe("2025-01-15");
    expect(days.some(day => day.date === "2024-09-01")).toBe(false);
  });
});
