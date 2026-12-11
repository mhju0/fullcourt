import type postgres from "postgres";
import { planCupIngest, type CupIngestPlan, type CupManifest, type CupStoredGame } from "./cup-fixture-contract";

/**
 * Insert a reviewed Cup fixture manifest in one transaction.
 *
 * Insert-only: nothing stored is updated or deleted, so finals, scores, overtime and fatigue rows
 * are untouched. A rerun skips rows that already match exactly and refuses any that differ, which
 * lets a later manifest carry the earlier fixtures plus the newly confirmed ones.
 *
 * A dry run uses a read-only transaction without the table lock, so it is safe against production.
 * An apply takes `share row exclusive` on `games` (fixture identity has no unique constraint, so
 * row locks cannot exclude a concurrent insert), re-plans under the lock, inserts, then re-reads the
 * season and checks the result against the manifest's expected totals before committing.
 */
export async function ingestCupFixtures(
  sql: postgres.Sql,
  manifest: CupManifest,
  options: { dryRun: boolean; startedEspnIds?: readonly string[]; lateFinalEspnIds?: readonly string[] },
): Promise<CupIngestPlan> {
  const run = async (tx: postgres.TransactionSql): Promise<CupIngestPlan> => {
    await tx`set local lock_timeout = '5s'`;
    await tx`set local statement_timeout = '30s'`;
    if (!options.dryRun) await tx`lock table games in share row exclusive mode`;
    const teams = await tx<{ id: number; abbreviation: string }[]>`select id, abbreviation from teams`;
    const teamId = new Map(teams.map(team => [team.abbreviation, team.id]));
    const unknown = Object.keys(manifest.homeVenues).filter(team => !teamId.has(team));
    if (unknown.length) refuse([`unknown team abbreviation(s): ${unknown.join(", ")}`]);

    const read = () => readStored(tx, manifest);
    const { plan, problems } = planCupIngest(manifest, await read(), options.startedEspnIds, options.lateFinalEspnIds);
    if (problems.length) refuse(problems);
    if (options.dryRun || plan.inserts.length === 0) return plan;

    const result = await tx`
      insert into games ${tx(plan.inserts.map(row => ({
        external_id: row.externalId, date: row.date, season: row.season, game_type: row.gameType,
        home_team_id: teamId.get(row.home)!, away_team_id: teamId.get(row.away)!,
        home_score: null, away_score: null, status: "scheduled", overtime_periods: 0,
        tip_off_utc: row.tipOffUtc, neutral_site: row.neutralSite, neutral_venue_city: row.neutralVenueCity,
      })))}`;
    if (result.count !== plan.inserts.length) throw new Error("Cup ingest row count changed; transaction rolled back");

    const after = planCupIngest(manifest, await read(), options.startedEspnIds, options.lateFinalEspnIds);
    if (after.problems.length || after.plan.inserts.length !== 0 || after.plan.regularGames !== plan.regularGames
      || after.plan.cupFinals !== plan.cupFinals) {
      throw new Error(`Cup ingest post-insert check failed; transaction rolled back: ${after.problems.join("; ")}`);
    }
    return plan;
  };
  return (options.dryRun ? sql.begin("read only", run) : sql.begin(run)) as Promise<CupIngestPlan>;
}

function refuse(problems: string[]): never {
  throw new Error(`REFUSING TO WRITE — ${problems.length} problem(s):\n  ${problems.join("\n  ")}`);
}

async function readStored(tx: postgres.TransactionSql, manifest: CupManifest): Promise<CupStoredGame[]> {
  const ids = manifest.fixtures.flatMap(f => [`espn-${f.espnId}`, f.nbaId]);
  return tx<CupStoredGame[]>`
    select g.external_id as "externalId", g.season, g.date::text as date, g.game_type as "gameType",
      g.status, ht.abbreviation as home, at.abbreviation as away,
      to_char(g.tip_off_utc at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "tipOffUtc",
      g.neutral_site as "neutralSite", g.neutral_venue_city as "neutralVenueCity"
    from games g
    join teams ht on ht.id = g.home_team_id
    join teams at on at.id = g.away_team_id
    where g.season = ${manifest.season} or g.external_id in ${tx(ids)}
    order by g.date, g.id`;
}
