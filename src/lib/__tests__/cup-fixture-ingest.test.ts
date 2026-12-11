import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  checkCupProvider, parseCupProviderEvent, planCupIngest, providerFinalIds, providerStartedIds, validateCupManifest,
  type CupFixture, type CupManifest, type CupProviderEvent, type CupStoredGame,
} from "../../../scripts/cup-fixture-contract";

const reviewed: CupManifest = JSON.parse(readFileSync(join(process.cwd(), "scripts", "cup-fixtures", "2026-27.json"), "utf8"));
const clone = (): CupManifest => structuredClone(reviewed);
const teams = Object.keys(reviewed.homeVenues).sort();
const event = (f: CupFixture, extra: Partial<CupProviderEvent> = {}): CupProviderEvent => ({
  espnId: f.espnId, dateEt: f.dateEt, tipUtc: f.tipUtc, home: f.home, away: f.away, status: "scheduled",
  gameType: f.gameType, neutralSite: f.neutralSite, venueId: f.espnVenueId, venueCity: f.neutralVenueCity, ...extra,
});
const stored = (f: CupFixture, extra: Partial<CupStoredGame> = {}): CupStoredGame => ({
  externalId: `espn-${f.espnId}`, season: "2026-27", date: f.dateEt, gameType: f.gameType, status: "scheduled",
  home: f.home, away: f.away, tipOffUtc: f.tipUtc, neutralSite: f.neutralSite, neutralVenueCity: f.neutralVenueCity, ...extra,
});
const championship: CupFixture = {
  stage: "championship", gameType: "cup_final", dateEt: "2026-12-11", tipUtc: "2026-12-12T01:00:00Z",
  away: "DAL", home: "ATL", nbaId: "0062600001", espnId: "401909456", espnVenueId: "2032",
  arena: "Hinkle Fieldhouse", neutralSite: true, neutralVenueCity: "Indianapolis",
};
/** A manifest small enough to plan against a handful of stored rows. */
function small(fixtures: CupFixture[], stored: CupStoredGame[] = []): CupManifest {
  const manifest = { ...clone(), fixtures };
  const storedIds = new Set(stored.map(g => g.externalId));
  const all = [...stored, ...fixtures.filter(f => !storedIds.has(`espn-${f.espnId}`))];
  manifest.expectedAfterIngest = {
    regularGames: all.filter(g => g.gameType === "regular").length,
    cupFinals: all.filter(g => g.gameType === "cup_final").length,
    teamsBelow82: teams,
  };
  return manifest;
}

describe("reviewed 2026-27 Cup manifest", () => {
  it("is well formed: 30 team-venue fixtures, the knockouts, one championship and every team at 82", () => {
    expect(validateCupManifest(reviewed)).toEqual([]);
    expect(reviewed.fixtures).toHaveLength(31);
    const stage = (name: string) => reviewed.fixtures.filter(f => f.stage === name).map(f => `${f.dateEt} ${f.away}@${f.home}`);
    expect(stage("quarterfinal")).toEqual(["2026-12-04 PHI@ATL", "2026-12-04 SAS@DAL", "2026-12-05 BOS@DET", "2026-12-05 MEM@POR"]);
    expect(stage("semifinal")).toEqual(["2026-12-08 BOS@ATL", "2026-12-08 SAS@MEM"]);
    expect(stage("quarterfinal-loser")).toEqual(["2026-12-10 DET@PHI", "2026-12-10 POR@DAL"]);
    expect(stage("championship")).toEqual(["2026-12-11 SAS@BOS"]);
    const regular = reviewed.fixtures.filter(f => f.gameType === "regular");
    expect(regular).toHaveLength(30);
    expect(regular.every(f => !f.neutralSite)).toBe(true);
    expect(reviewed.fixtures.find(f => f.gameType === "cup_final")).toMatchObject({
      neutralSite: true, neutralVenueCity: "Indianapolis", espnVenueId: "2032", tipUtc: "2026-12-12T01:00:00Z",
    });
    expect(reviewed.expectedAfterIngest).toEqual({ regularGames: 1230, cupFinals: 1, teamsBelow82: [] });
  });

  it("matches a provider feed that agrees and names every field that drifts", () => {
    expect(checkCupProvider(reviewed, reviewed.fixtures.map(f => event(f)))).toEqual([]);
    const [first, ...rest] = reviewed.fixtures;
    const drift = checkCupProvider(reviewed, [event(first, {
      tipUtc: "2026-12-05T00:30:00.000Z", home: "PHI", away: "ATL", status: "postponed", venueId: "1", neutralSite: true,
    }), ...rest.slice(1).map(f => event(f))]);
    expect(drift[0]).toMatch(/teams ATL@PHI, status postponed, neutral true, venue 1, tip 2026-12-05T00:30/);
    expect(drift[1]).toMatch(/not in the provider feed/);
  });
});

describe("manifest validation", () => {
  const refusal = (patch: Partial<CupFixture>, pattern: RegExp) => {
    const manifest = clone();
    manifest.fixtures[0] = { ...manifest.fixtures[0], ...patch };
    expect(validateCupManifest(manifest).join("\n")).toMatch(pattern);
  };

  it("refuses placeholder tips, ET date drift, unresolved teams and wrong ID families", () => {
    refusal({ tipUtc: "2026-12-05T05:00:00Z", dateEt: "2026-12-05" }, /midnight-ET placeholder/);
    refusal({ dateEt: "2026-12-05" }, /ET date 2026-12-05 does not match tip/);
    refusal({ home: "TBD" }, /teams are unresolved/);
    refusal({ nbaId: "0062601202" }, /not a 2026-27 regular ID/);
    refusal({ nbaId: "0022501202" }, /not a 2026-27 regular ID/);
    refusal({ tipUtc: "2026-12-05T00:00:00+00:00" }, /invalid UTC tip/);
  });

  it("refuses a regular-season fixture away from the home team's venue", () => {
    refusal({ espnVenueId: "516", arena: "American Airlines Center" }, /not ATL's home venue 1827 State Farm Arena/);
    refusal({ neutralSite: true, neutralVenueCity: "Atlanta" }, /must be at a team venue/);
  });

  it("refuses duplicate IDs and a team booked twice on one ET date", () => {
    const manifest = clone();
    manifest.fixtures.push({ ...manifest.fixtures[0], home: "NYK", away: "BOS", espnVenueId: "1830", arena: "Madison Square Garden" });
    const problems = validateCupManifest(manifest).join("\n");
    expect(problems).toMatch(/duplicate ESPN ID 401909450/);
    expect(problems).toMatch(/duplicate NBA ID 0022601202/);
    const doubled = clone();
    doubled.fixtures.push({ ...doubled.fixtures[1], espnId: "1", nbaId: "0022609999", away: "PHI" });
    expect(validateCupManifest(doubled).join("\n")).toMatch(/PHI is booked twice on 2026-12-04/);
  });

  it("accepts only the Hinkle championship and at most one", () => {
    expect(validateCupManifest(small([championship]))).toEqual([]);
    expect(validateCupManifest(small([{ ...championship, neutralVenueCity: "Las Vegas" }])).join()).toMatch(/Hinkle/);
    expect(validateCupManifest(small([{ ...championship, neutralSite: false }])).join()).toMatch(/must be neutral/);
    expect(validateCupManifest(small([{ ...championship, nbaId: "0022600001" }])).join()).toMatch(/not a 2026-27 cup_final ID/);
    expect(validateCupManifest(small([championship, { ...championship, espnId: "2", nbaId: "0062600002", home: "NYK", away: "BOS" }])).join())
      .toMatch(/more than one championship/);
  });

  it("lets only ESPN's midnight placeholder on the championship differ from the NBA tip", () => {
    const manifest = small([championship]);
    expect(checkCupProvider(manifest, [event(championship, { tipUtc: "2026-12-11T05:00:00.000Z" })])).toEqual([]);
    expect(checkCupProvider(manifest, [event(championship, { tipUtc: "2026-12-12T00:30:00.000Z" })]).join()).toMatch(/tip/);
    expect(checkCupProvider(manifest, [event(championship, { venueCity: "Indianapolis, IN" })]).join()).toMatch(/city/);
  });
});

describe("ingest plan", () => {
  const [qf, second] = reviewed.fixtures;

  it("inserts missing fixtures, skips identical stored rows and preserves their status", () => {
    const final = stored(qf, { status: "final" });
    const { plan, problems } = planCupIngest(small([qf, second], [final]), [final]);
    expect(problems).toEqual([]);
    expect(plan.alreadyStored.map(r => r.externalId)).toEqual(["espn-401909450"]);
    expect(plan.inserts.map(r => r.externalId)).toEqual(["espn-401909451"]);
    expect(plan.inserts[0]).toEqual({
      externalId: "espn-401909451", season: "2026-27", date: "2026-12-04", gameType: "regular", home: "DAL", away: "SAS",
      tipOffUtc: "2026-12-05T02:30:00.000Z", neutralSite: false, neutralVenueCity: null,
    });
  });

  it("refuses to overwrite a stored row that differs, a cross-ID fixture, a re-keyed NBA ID and a same-day booking", () => {
    const manifest = small([qf]);
    const differs = planCupIngest(manifest, [stored(qf, { tipOffUtc: "2026-12-05T00:30:00Z" })]).problems.join();
    expect(differs).toMatch(/stored row differs/);
    expect(planCupIngest(manifest, [stored(qf, { externalId: "espn-1" })]).problems.join()).toMatch(/fixture already stored as espn-1/);
    expect(planCupIngest(manifest, [stored(qf, { externalId: "0022601202" })]).problems.join()).toMatch(/already stored under its NBA ID/);
    expect(planCupIngest(manifest, [stored(qf, { externalId: "espn-2", home: "NYK", away: "PHI" })]).problems.join())
      .toMatch(/conflicts with stored espn-2 PHI@NYK on the same ET date/);
  });

  it("refuses an 83rd game, a 1,231st fixture and totals that differ from the manifest", () => {
    const full = Array.from({ length: 82 }, (_, i) => stored(qf, {
      externalId: `espn-x${i}`, date: `2026-11-${String((i % 28) + 1).padStart(2, "0")}`, away: i % 2 ? "NYK" : "BOS",
    }));
    expect(planCupIngest(small([qf], full), full).problems.join()).toMatch(/teams over 82 games: ATL=83/);
    const manifest = small([qf]);
    manifest.expectedAfterIngest.regularGames = 2;
    manifest.expectedAfterIngest.teamsBelow82 = ["ATL"];
    const problems = planCupIngest(manifest, []).problems.join("\n");
    expect(problems).toMatch(/expected 2 regular-season fixtures after ingest, plan gives 1/);
    expect(problems).toMatch(/expected teams below 82: ATL;/);
  });

  it("lets a later manifest carry fixtures that have since been played, but only if they are stored", () => {
    const manifest = small([qf, second], [stored(qf, { status: "final" })]);
    const events = [event(qf, { status: "final" }), event(second)];
    expect(checkCupProvider(manifest, events)).toEqual([]);
    expect(checkCupProvider(manifest, [event(qf, { status: "postponed" }), event(second)]).join()).toMatch(/status postponed/);
    const started = providerStartedIds(manifest, events);
    expect(started).toEqual(["401909450"]);
    const ok = planCupIngest(manifest, [stored(qf, { status: "final" })], started);
    expect(ok.problems).toEqual([]);
    expect(ok.plan.inserts.map(r => r.externalId)).toEqual(["espn-401909451"]);
    expect(planCupIngest(small([qf, second]), [], started).problems.join()).toMatch(/already started on the provider but not stored/);
  });

  it("inserts a fixture already final on the provider only when it is named a late final", () => {
    const manifest = small([qf, second]);
    const events = [event(qf, { status: "final" }), event(second, { status: "live" })];
    const started = providerStartedIds(manifest, events);
    expect(started).toEqual(["401909450", "401909451"]);
    const finals = providerFinalIds(manifest, events);
    expect(finals).toEqual(["401909450"]);
    const problems = planCupIngest(manifest, [], started, finals).problems.join("\n");
    expect(problems).not.toMatch(/espn-401909450\): already started/);
    expect(problems).toMatch(/espn-401909451\): already started on the provider but not stored/);
    const ok = planCupIngest(small([qf]), [], providerStartedIds(small([qf]), events), finals);
    expect(ok.problems).toEqual([]);
    expect(ok.plan.inserts.map(r => r.externalId)).toEqual(["espn-401909450"]);
  });

  it("keeps the championship outside the regular-season count", () => {
    const { plan, problems } = planCupIngest(small([qf, championship]), []);
    expect(problems).toEqual([]);
    expect(plan).toMatchObject({ regularGames: 1, cupFinals: 1 });
    expect(plan.teamGames.ATL).toBe(1);
    expect(plan.teamGames.DAL).toBe(0);
  });
});

describe("ESPN event parsing", () => {
  it("reads identity, ET date, status, venue and the championship note", () => {
    const parsed = parseCupProviderEvent({
      id: "401909456",
      competitions: [{
        date: "2026-12-12T01:00Z", neutralSite: true, notes: [{ headline: "NBA Cup Championship" }],
        venue: { id: "2032", fullName: "Hinkle Fieldhouse", address: { city: "Indianapolis" } },
        status: { type: { state: "pre", completed: false, name: "STATUS_SCHEDULED" } },
        competitors: [{ homeAway: "home", team: { abbreviation: "SA" } }, { homeAway: "away", team: { abbreviation: "NY" } }],
      }],
    });
    expect(parsed).toEqual({
      espnId: "401909456", dateEt: "2026-12-11", tipUtc: "2026-12-12T01:00:00.000Z", home: "SAS", away: "NYK",
      status: "scheduled", gameType: "cup_final", neutralSite: true, venueId: "2032", venueCity: "Indianapolis",
    });
    expect(() => parseCupProviderEvent({ id: "x", competitions: [] })).toThrow(/Malformed/);
  });
});
