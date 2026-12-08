import { describe, expect, it } from "vitest";
import { countGamesByDate } from "@/lib/slate-date-counts";
import { classifyRestAdvantage } from "@/lib/rest-advantage-evidence";
import { restEdgeSize } from "@/lib/rest-edge";

// classifyRestAdvantage(home score, away score): the gap is away − home, positive = home more rested.
const ra = (home: number, away: number) => classifyRestAdvantage(home, away);

describe("the date index's clear-gap count", () => {
  it("counts every game, and only the board's marked games as clear with the rested team at home", () => {
    const counts = countGamesByDate([
      { date: "2027-01-14", restAdvantage: ra(2, 5), neutralCity: null }, // home, gap 3: marked
      { date: "2027-01-14", restAdvantage: ra(1, 7), neutralCity: null }, // home, gap 6: marked
      { date: "2027-01-14", restAdvantage: ra(2, 4.99), neutralCity: null }, // home, gap 2.99: small
      { date: "2027-01-14", restAdvantage: ra(8, 2), neutralCity: null }, // rested visitor: never a call
      { date: "2027-01-14", restAdvantage: ra(1, 7), neutralCity: "Mexico City" }, // neutral site: no home court
      { date: "2027-01-14", restAdvantage: null, neutralCity: null }, // no scores: nothing shown
      { date: "2027-01-12", restAdvantage: ra(0, 3.5), neutralCity: null },
    ]);
    expect(counts).toEqual([
      { date: "2027-01-12", gameCount: 1, clearHomeRested: 1, measuredGames: 1, projected: false },
      { date: "2027-01-14", gameCount: 6, clearHomeRested: 2, measuredGames: 5, projected: false },
    ]);
  });

  it("agrees with restEdgeSize game by game", () => {
    const games = [ra(2, 5), ra(2, 4.99), ra(5, 2), ra(0, 9)].map((restAdvantage, i) => ({
      date: `2027-01-1${i}`, restAdvantage, neutralCity: null,
    }));
    expect(countGamesByDate(games).map((d) => d.clearHomeRested)).toEqual(
      games.map((g) => (restEdgeSize(g.restAdvantage, g.neutralCity) ? 1 : 0))
    );
  });

  it("tells a date with no measured game apart from one with no clear gap", () => {
    const [held] = countGamesByDate([{ date: "2027-01-14", restAdvantage: null, neutralCity: null }]);
    const [quiet] = countGamesByDate([{ date: "2027-01-15", restAdvantage: ra(3, 3.2), neutralCity: null }]);
    expect(held).toMatchObject({ clearHomeRested: 0, measuredGames: 0 });
    expect(quiet).toMatchObject({ clearHomeRested: 0, measuredGames: 1 });
  });

  it("marks dates after the season's first unplayed date as projected, that date itself as measured", () => {
    const games = ["2027-01-13", "2027-01-14", "2027-01-15"].map((date) => ({ date, restAdvantage: ra(2, 5), neutralCity: null }));
    expect(countGamesByDate(games, "2027-01-14").map((d) => d.projected)).toEqual([false, false, true]);
    expect(countGamesByDate(games, null).map((d) => d.projected)).toEqual([false, false, false]);
  });

  it("returns nothing for no games", () => {
    expect(countGamesByDate([])).toEqual([]);
  });
});
