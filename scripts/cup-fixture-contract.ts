import { espnScheduleGameType } from "@/lib/game-input-corrections";
import { mapEspnStatus, toOurAbbr } from "@/lib/espn-scoreboard";
import { formatEasternDateKey, formatEasternTipTime } from "@/lib/nba-season";
import { neutralVenueCoordinates } from "@/lib/neutral-venues";

/**
 * Contract for adding NBA Cup-window fixtures to a season that is already stored.
 *
 * The release-day seeder (`seed_upcoming_season_espn.ts`) cannot do this job. It rescans the whole
 * season, requires every team to share one game count, and its upsert rewrites existing rows. Cup
 * fixtures arrive in batches (26 at once, then the semifinals, the two quarterfinal-loser games and
 * the championship), so between batches eight teams sit at 81 games while 22 have 82.
 *
 * This module only plans. It reads a reviewed manifest, the provider's current events and the
 * stored season, and returns the rows to insert or the reasons to refuse. It never proposes an
 * update: a stored row that matches is left alone, and a stored row that differs stops the batch.
 */

export type CupFixtureGameType = "regular" | "cup_final";

export interface CupFixture {
  stage: string;
  gameType: CupFixtureGameType;
  dateEt: string;
  tipUtc: string;
  away: string;
  home: string;
  nbaId: string;
  espnId: string;
  espnVenueId: string;
  arena: string;
  neutralSite: boolean;
  neutralVenueCity: string | null;
}

export interface CupManifest {
  season: string;
  homeVenues: Record<string, { espnVenueId: string; arena: string }>;
  fixtures: CupFixture[];
  /** What the season must look like once this manifest is fully stored. */
  expectedAfterIngest: { regularGames: number; teamsBelow82: string[]; cupFinals: number };
  pending?: unknown[];
}

export interface CupProviderEvent {
  espnId: string;
  dateEt: string;
  tipUtc: string;
  home: string;
  away: string;
  status: string;
  gameType: CupFixtureGameType;
  neutralSite: boolean;
  venueId: string | null;
  venueCity: string | null;
}

export interface CupStoredGame {
  externalId: string;
  season: string;
  date: string;
  gameType: string;
  status: string;
  home: string;
  away: string;
  tipOffUtc: string | null;
  neutralSite: boolean;
  neutralVenueCity: string | null;
}

export interface CupIngestRow {
  externalId: string;
  season: string;
  date: string;
  gameType: CupFixtureGameType;
  home: string;
  away: string;
  tipOffUtc: string;
  neutralSite: boolean;
  neutralVenueCity: string | null;
}

export interface CupIngestPlan {
  inserts: CupIngestRow[];
  alreadyStored: CupIngestRow[];
  regularGames: number;
  teamGames: Record<string, number>;
  teamsBelow82: string[];
  cupFinals: number;
}

export const REGULAR_SEASON_TEAM_GAMES = 82;
export const REGULAR_SEASON_FIXTURES = 1230;

const instant = (value: string | null) => (value === null ? null : new Date(value).getTime());
/** Both feeds park an undecided tip at midnight ET. */
const isPlaceholderTip = (tipUtc: string) => formatEasternTipTime(tipUtc) === "12:00 AM ET";
export const cupExternalId = (fixture: Pick<CupFixture, "espnId">) => `espn-${fixture.espnId}`;

export function toIngestRow(season: string, fixture: CupFixture): CupIngestRow {
  return {
    externalId: cupExternalId(fixture), season, date: fixture.dateEt, gameType: fixture.gameType,
    home: fixture.home, away: fixture.away, tipOffUtc: new Date(fixture.tipUtc).toISOString(),
    neutralSite: fixture.neutralSite, neutralVenueCity: fixture.neutralVenueCity,
  };
}

/** Structural checks on the reviewed manifest alone. An empty array means it is well formed. */
export function validateCupManifest(manifest: CupManifest): string[] {
  const problems: string[] = [];
  const season = manifest.season;
  if (!/^\d{4}-\d{2}$/.test(season ?? "")) return [`invalid season ${season}`];
  const yy = season.slice(2, 4);
  const teams = Object.keys(manifest.homeVenues ?? {});
  if (teams.length !== 30) problems.push(`homeVenues must list 30 teams, saw ${teams.length}`);
  if (!manifest.fixtures?.length) problems.push("manifest has no fixtures");
  const expected = manifest.expectedAfterIngest;
  if (!expected || !Number.isSafeInteger(expected.regularGames) || !Array.isArray(expected.teamsBelow82)
    || !Number.isSafeInteger(expected.cupFinals)) problems.push("expectedAfterIngest is required");

  const seen = { espn: new Set<string>(), nba: new Set<string>(), fixture: new Set<string>(), booking: new Set<string>() };
  for (const f of manifest.fixtures ?? []) {
    const label = `${f.dateEt} ${f.away}@${f.home}`;
    const bad = (reason: string) => problems.push(`${label}: ${reason}`);
    if (f.gameType !== "regular" && f.gameType !== "cup_final") bad(`unknown game type ${f.gameType}`);
    const nbaPrefix = f.gameType === "cup_final" ? `006${yy}` : `002${yy}`;
    if (!new RegExp(`^${nbaPrefix}\\d{5}$`).test(f.nbaId ?? "")) bad(`NBA ID ${f.nbaId} is not a ${season} ${f.gameType} ID`);
    if (!/^\d+$/.test(f.espnId ?? "")) bad(`ESPN ID ${f.espnId} is not numeric`);
    for (const [kind, id] of [["espn", f.espnId], ["nba", f.nbaId]] as const) {
      if (seen[kind].has(id)) bad(`duplicate ${kind.toUpperCase()} ID ${id}`);
      seen[kind].add(id);
    }
    if (!f.home || !f.away || f.home === f.away || f.home === "TBD" || f.away === "TBD") { bad("teams are unresolved"); continue; }
    for (const team of [f.home, f.away]) if (!manifest.homeVenues?.[team]) bad(`unknown team ${team}`);
    if (!Number.isFinite(new Date(f.tipUtc).getTime()) || !/Z$/.test(f.tipUtc)) { bad(`invalid UTC tip ${f.tipUtc}`); continue; }
    if (formatEasternDateKey(new Date(f.tipUtc)) !== f.dateEt) bad(`ET date ${f.dateEt} does not match tip ${f.tipUtc}`);
    if (isPlaceholderTip(f.tipUtc)) bad(`tip ${f.tipUtc} is a midnight-ET placeholder`);
    const fixtureKey = `${f.dateEt}|${f.away}@${f.home}`;
    if (seen.fixture.has(fixtureKey)) bad("duplicate fixture");
    seen.fixture.add(fixtureKey);
    for (const team of [f.home, f.away]) {
      if (seen.booking.has(`${f.dateEt}|${team}`)) bad(`${team} is booked twice on ${f.dateEt}`);
      seen.booking.add(`${f.dateEt}|${team}`);
    }
    if (f.gameType === "regular") {
      const venue = manifest.homeVenues?.[f.home];
      if (f.neutralSite || f.neutralVenueCity !== null) bad("regular-season Cup fixtures must be at a team venue");
      if (venue && (venue.espnVenueId !== f.espnVenueId || venue.arena !== f.arena)) {
        bad(`venue ${f.espnVenueId} ${f.arena} is not ${f.home}'s home venue ${venue.espnVenueId} ${venue.arena}`);
      }
    } else {
      if (!f.neutralSite || !f.neutralVenueCity || !neutralVenueCoordinates(f.neutralVenueCity, f.dateEt)) {
        bad("championship must be neutral with a known venue city");
      }
      // The Games guard (cup-fatigue-readiness.ts) accepts exactly this championship.
      if (season === "2026-27" && (f.dateEt !== "2026-12-11" || f.neutralVenueCity !== "Indianapolis" || f.espnVenueId !== "2032")) {
        bad("2026-27 championship must be Dec. 11 at Hinkle Fieldhouse, Indianapolis");
      }
    }
  }
  if (manifest.fixtures?.filter(f => f.gameType === "cup_final").length > 1) problems.push("more than one championship");
  return problems;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- ESPN's payload is untyped upstream */
export function parseCupProviderEvent(ev: any): CupProviderEvent {
  const comp = ev?.competitions?.[0];
  const side = (homeAway: string) => comp?.competitors?.find((c: any) => c.homeAway === homeAway);
  const tipUtc = String(comp?.date ?? "");
  if (!/^\d+$/.test(String(ev?.id)) || !side("home") || !side("away") || !Number.isFinite(new Date(tipUtc).getTime())) {
    throw new Error("Malformed ESPN event identity or tip-off");
  }
  const type = comp.status?.type ?? {};
  return {
    espnId: String(ev.id),
    dateEt: formatEasternDateKey(new Date(tipUtc)),
    tipUtc: new Date(tipUtc).toISOString(),
    home: toOurAbbr(String(side("home").team?.abbreviation ?? "")),
    away: toOurAbbr(String(side("away").team?.abbreviation ?? "")),
    status: mapEspnStatus(type.state, type.completed, type.name),
    gameType: espnScheduleGameType(comp.notes),
    neutralSite: Boolean(comp.neutralSite),
    venueId: comp.venue?.id == null ? null : String(comp.venue.id),
    venueCity: comp.venue?.address?.city == null ? null : String(comp.venue.address.city),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const STARTED_OR_SCHEDULED = new Set(["scheduled", "live", "final"]);

/** ESPN IDs of manifest fixtures the provider shows as live or final. */
export function providerStartedIds(manifest: CupManifest, events: readonly CupProviderEvent[]): string[] {
  const ids = new Set(manifest.fixtures.map(f => f.espnId));
  return events.filter(e => ids.has(e.espnId) && e.status !== "scheduled").map(e => e.espnId).sort();
}

/**
 * ESPN IDs of manifest fixtures the provider shows as final. Only these may be inserted after the
 * fact, and only with `--late-finals`: the row goes in as scheduled and `sync_scores_espn.ts` then
 * writes the score, the same path every other final takes. A live game is never inserted.
 */
export function providerFinalIds(manifest: CupManifest, events: readonly CupProviderEvent[]): string[] {
  const ids = new Set(manifest.fixtures.map(f => f.espnId));
  return events.filter(e => ids.has(e.espnId) && e.status === "final").map(e => e.espnId).sort();
}

/** The manifest must still describe what the provider publishes right now. */
export function checkCupProvider(manifest: CupManifest, events: readonly CupProviderEvent[]): string[] {
  const problems: string[] = [];
  const byId = new Map(events.map(event => [event.espnId, event]));
  for (const f of manifest.fixtures) {
    const label = `${f.dateEt} ${f.away}@${f.home} (ESPN ${f.espnId})`;
    const event = byId.get(f.espnId);
    if (!event) { problems.push(`${label}: not in the provider feed`); continue; }
    const differs: string[] = [];
    if (event.dateEt !== f.dateEt) differs.push(`date ${event.dateEt}`);
    if (event.home !== f.home || event.away !== f.away) differs.push(`teams ${event.away}@${event.home}`);
    // A fixture that has tipped or finished is fine only if it is already stored identically:
    // planCupIngest refuses to insert anything in providerStartedIds().
    if (!STARTED_OR_SCHEDULED.has(event.status)) differs.push(`status ${event.status}`);
    if (event.gameType !== f.gameType) differs.push(`type ${event.gameType}`);
    if (event.neutralSite !== f.neutralSite) differs.push(`neutral ${event.neutralSite}`);
    if (event.venueId !== f.espnVenueId) differs.push(`venue ${event.venueId}`);
    if (f.gameType === "cup_final" && event.venueCity !== f.neutralVenueCity) differs.push(`city ${event.venueCity}`);
    // ESPN parks the championship at midnight ET until it publishes the tip; NBA.com carries the
    // real one. Only that placeholder may differ, and only on the same ET date.
    const championshipPlaceholder = f.gameType === "cup_final" && isPlaceholderTip(event.tipUtc) && event.dateEt === f.dateEt;
    if (instant(event.tipUtc) !== instant(f.tipUtc) && !championshipPlaceholder) differs.push(`tip ${event.tipUtc}`);
    if (differs.length) problems.push(`${label}: provider now has ${differs.join(", ")}`);
  }
  return problems;
}

/**
 * Plan the insert against everything stored for the season (plus any row already holding one of the
 * manifest's IDs, whatever its season). Throws nothing; returns problems instead.
 */
export function planCupIngest(
  manifest: CupManifest,
  stored: readonly CupStoredGame[],
  startedEspnIds: readonly string[] = [],
  lateFinalEspnIds: readonly string[] = [],
): { plan: CupIngestPlan; problems: string[] } {
  const problems = validateCupManifest(manifest);
  const lateFinals = new Set(lateFinalEspnIds.map(id => `espn-${id}`));
  const started = new Set(startedEspnIds.map(id => `espn-${id}`).filter(id => !lateFinals.has(id)));
  const rows = manifest.fixtures.map(f => toIngestRow(manifest.season, f));
  const byId = new Map(stored.map(game => [game.externalId, game]));
  const nbaIds = new Set(manifest.fixtures.map(f => f.nbaId));
  for (const game of stored) {
    if (nbaIds.has(game.externalId)) problems.push(`${game.externalId} is already stored under its NBA ID; reconcile the re-key first`);
  }

  const inserts: CupIngestRow[] = [];
  const alreadyStored: CupIngestRow[] = [];
  for (const row of rows) {
    const label = `${row.date} ${row.away}@${row.home} (${row.externalId})`;
    const same = byId.get(row.externalId);
    if (same) {
      const matches = same.season === row.season && same.date === row.date && same.gameType === row.gameType
        && same.home === row.home && same.away === row.away && instant(same.tipOffUtc) === instant(row.tipOffUtc)
        && same.neutralSite === row.neutralSite && (same.neutralVenueCity ?? null) === row.neutralVenueCity;
      if (matches) alreadyStored.push(row);
      else problems.push(`${label}: stored row differs (${same.date} ${same.away}@${same.home}, ${same.gameType}, tip ${same.tipOffUtc}); refusing to overwrite`);
      continue;
    }
    if (started.has(row.externalId)) problems.push(`${label}: already started on the provider but not stored; refusing to insert it as scheduled`);
    for (const game of stored) {
      if (game.season !== row.season) continue;
      if (game.date === row.date && game.home === row.home && game.away === row.away) {
        problems.push(`${label}: fixture already stored as ${game.externalId}`);
      } else if (game.date === row.date && [game.home, game.away].some(team => team === row.home || team === row.away)) {
        problems.push(`${label}: conflicts with stored ${game.externalId} ${game.away}@${game.home} on the same ET date`);
      }
    }
    inserts.push(row);
  }

  const counted = [...stored.filter(game => game.season === manifest.season), ...inserts];
  const teamGames: Record<string, number> = {};
  for (const team of Object.keys(manifest.homeVenues ?? {})) teamGames[team] = 0;
  for (const game of counted.filter(game => game.gameType === "regular")) {
    for (const team of [game.home, game.away]) teamGames[team] = (teamGames[team] ?? 0) + 1;
  }
  const regularGames = counted.filter(game => game.gameType === "regular").length;
  const cupFinals = counted.filter(game => game.gameType === "cup_final").length;
  const teamsBelow82 = Object.entries(teamGames).filter(([, n]) => n < REGULAR_SEASON_TEAM_GAMES).map(([team]) => team).sort();
  const over = Object.entries(teamGames).filter(([, n]) => n > REGULAR_SEASON_TEAM_GAMES);
  if (over.length) problems.push(`teams over ${REGULAR_SEASON_TEAM_GAMES} games: ${over.map(([t, n]) => `${t}=${n}`).join(" ")}`);
  if (regularGames > REGULAR_SEASON_FIXTURES) problems.push(`${regularGames} regular-season fixtures exceeds ${REGULAR_SEASON_FIXTURES}`);
  if (Object.keys(teamGames).length !== 30) problems.push(`expected 30 teams, saw ${Object.keys(teamGames).length}`);
  if (cupFinals > 1) problems.push(`${cupFinals} championship rows`);
  const expected = manifest.expectedAfterIngest;
  if (expected) {
    if (expected.regularGames !== regularGames) problems.push(`expected ${expected.regularGames} regular-season fixtures after ingest, plan gives ${regularGames}`);
    if (expected.cupFinals !== cupFinals) problems.push(`expected ${expected.cupFinals} championship rows after ingest, plan gives ${cupFinals}`);
    if ([...expected.teamsBelow82].sort().join(",") !== teamsBelow82.join(",")) {
      problems.push(`expected teams below 82: ${[...expected.teamsBelow82].sort().join(",") || "none"}; plan gives ${teamsBelow82.join(",") || "none"}`);
    }
  }
  return { plan: { inserts, alreadyStored, regularGames, teamGames, teamsBelow82, cupFinals }, problems };
}
