import { describe, expect, it } from "vitest";
import { haversineDistance } from "@/lib/haversine";
import { seasonTravelLegs, travelLegKey } from "@/lib/season-travel";
import { STRIP_DAYS_BEFORE, stripLookbackStart, stripStartDate, teamStrip, type StripGameRow } from "@/lib/strip-days";

const TEAMS = {
  LAL: { id: 1, lat: "34.0430", lon: "-118.2673", altitude: false },
  BOS: { id: 2, lat: "42.3662", lon: "-71.0621", altitude: false },
  DEN: { id: 3, lat: "39.7487", lon: "-105.0077", altitude: true },
} as const;
type Abbr = keyof typeof TEAMS;

let nextId = 100;
function game(date: string, home: Abbr, away: Abbr, extra: Partial<StripGameRow> = {}): StripGameRow {
  const h = TEAMS[home];
  const a = TEAMS[away];
  return {
    gameId: nextId++, date, status: "final",
    homeTeamId: h.id, awayTeamId: a.id, homeAbbr: home, awayAbbr: away,
    homeLat: h.lat, homeLon: h.lon, homeAltitude: h.altitude,
    awayLat: a.lat, awayLon: a.lon, awayAltitude: a.altitude,
    overtimePeriods: 0, neutralSite: false, neutralVenueCity: null,
    ...extra,
  };
}
const miles = (from: Abbr, to: Abbr) =>
  Math.round(haversineDistance(Number(TEAMS[from].lat), Number(TEAMS[from].lon), Number(TEAMS[to].lat), Number(TEAMS[to].lon)));

describe("the Season strip's days", () => {
  it("covers the 7 days before tip-off and loads 30 for the first leg", () => {
    expect(STRIP_DAYS_BEFORE).toBe(7);
    expect(stripStartDate("2027-01-14")).toBe("2027-01-07");
    expect(stripLookbackStart("2027-01-14")).toBe("2026-12-15");
  });

  it("lists each game in the window with where it was, the miles into it and whether it was played", () => {
    const before = game("2027-01-06", "LAL", "DEN");
    const first = game("2027-01-07", "BOS", "LAL");
    const sameArena = game("2027-01-08", "BOS", "LAL", { overtimePeriods: 2 });
    const ahead = game("2027-01-12", "DEN", "LAL", { status: "scheduled" });
    const tonight = game("2027-01-14", "LAL", "BOS", { status: "scheduled" });
    const strip = teamStrip([tonight, ahead, sameArena, first, before], TEAMS.LAL.id, tonight.gameId, "2027-01-14");

    expect(strip.days).toEqual([
      { date: "2027-01-07", opponent: "BOS", home: false, neutralCity: null, miles: miles("LAL", "BOS"), played: true, overtime: false },
      { date: "2027-01-08", opponent: "BOS", home: false, neutralCity: null, miles: 0, played: true, overtime: true },
      { date: "2027-01-12", opponent: "DEN", home: false, neutralCity: null, miles: miles("BOS", "DEN"), played: false, overtime: false },
    ]);
    expect(strip.tonightMiles).toBe(miles("DEN", "LAL"));
  });

  it("uses the fatigue model's leg rule, the season travel legs, for every mile", () => {
    const rows = [game("2026-12-28", "DEN", "BOS"), game("2027-01-08", "LAL", "BOS"), game("2027-01-10", "BOS", "DEN")];
    const legs = seasonTravelLegs(rows);
    const strip = teamStrip(rows, TEAMS.BOS.id, rows[2].gameId, "2027-01-10");
    expect(strip.days.map((d) => d.miles)).toEqual([Math.round(legs.get(travelLegKey(rows[1].gameId, TEAMS.BOS.id))!)]);
    expect(strip.tonightMiles).toBe(Math.round(legs.get(travelLegKey(rows[2].gameId, TEAMS.BOS.id))!));
  });

  it("never marks overtime on a game that is not final", () => {
    const live = game("2027-01-10", "LAL", "BOS", { status: "live", overtimePeriods: 1 });
    const tonight = game("2027-01-12", "LAL", "DEN");
    expect(teamStrip([live, tonight], TEAMS.LAL.id, tonight.gameId, "2027-01-12").days[0].overtime).toBe(false);
  });

  it("marks a neutral-site game as away from home and names its city", () => {
    const neutral = game("2027-01-10", "LAL", "BOS", { neutralSite: true, neutralVenueCity: "Mexico City" });
    const tonight = game("2027-01-12", "LAL", "DEN");
    const strip = teamStrip([neutral, tonight], TEAMS.LAL.id, tonight.gameId, "2027-01-12");
    expect(strip.days[0]).toMatchObject({ opponent: "BOS", home: false, neutralCity: "Mexico City" });
  });

  it("ignores other teams' games, games after tip-off, and leaves tonight's leg unknown without tonight's row", () => {
    const other = game("2027-01-10", "BOS", "DEN");
    const later = game("2027-01-15", "LAL", "BOS");
    const strip = teamStrip([other, later], TEAMS.LAL.id, 999, "2027-01-12");
    expect(strip).toEqual({ days: [], tonightMiles: null });
  });
});
