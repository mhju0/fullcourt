import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import type { CupFixture, CupManifest } from "../cup-fixture-contract";
import { ingestCupFixtures } from "../cup-fixture-write";
import { integrityTestUrl } from "./integrity-test-url";

const url = integrityTestUrl();
const schema = "fullcourt_cup_ingest_test";
const admin = postgres(url, { max: 1, onnotice: () => {} });
const sql = postgres(url, { max: 1, connection: { search_path: schema, application_name: "cup-ingest-test" } });
const reviewed: CupManifest = JSON.parse(readFileSync("scripts/cup-fixtures/2026-27.json", "utf8"));
const teams = Object.keys(reviewed.homeVenues).sort();
const [qf1, qf2] = reviewed.fixtures;

function manifest(fixtures: CupFixture[], regularGames: number): CupManifest {
  return { ...structuredClone(reviewed), fixtures, expectedAfterIngest: { regularGames, cupFinals: 0, teamsBelow82: teams } };
}
const snapshot = async () => JSON.stringify(await sql`select * from games order by id`);
let passed = 0;
const pass = (label: string) => { passed++; console.log(`PASS ${label}`); };

async function main() {
  try {
    await admin.unsafe(`create schema ${schema}`);
    await sql.unsafe(readFileSync("scripts/tests/ci-integrity-bootstrap.sql", "utf8"));
    // The bootstrap seeds four teams; add the other 26 the manifest names.
    const seeded = new Set((await sql<{ abbreviation: string }[]>`select abbreviation from teams`).map(t => t.abbreviation));
    await sql`insert into teams ${sql(teams.filter(t => !seeded.has(t)).map((abbreviation, i) => ({
      id: 100 + i, abbreviation, name: abbreviation, city: abbreviation, conference: i < 13 ? "East" : "West",
      latitude: 30 + i / 10, longitude: -90 - i / 10, altitude_flag: false,
    })))}`;
    // A played Dec. 3 final for a quarterfinal team, which the ingest must never touch.
    await sql`insert into games (external_id, date, season, home_team_id, away_team_id, home_score, away_score, status, overtime_periods, tip_off_utc)
      select 'espn-900', '2026-12-03', '2026-27', h.id, a.id, 110, 104, 'final', 1, '2026-12-04T00:30:00Z'
      from teams h, teams a where h.abbreviation = 'ATL' and a.abbreviation = 'NYK'`;
    const before = await snapshot();

    const dry = await ingestCupFixtures(sql, manifest([qf1, qf2], 3), { dryRun: true });
    assert.equal(dry.inserts.length, 2);
    assert.equal(await snapshot(), before);
    pass("dry run plans two inserts inside a read-only transaction and writes nothing");

    const applied = await ingestCupFixtures(sql, manifest([qf1, qf2], 3), { dryRun: false });
    assert.equal(applied.inserts.length, 2);
    const rows = await sql`select external_id, date::text, season, game_type, status, home_score, away_score, overtime_periods,
      tip_off_utc, neutral_site, neutral_venue_city, h.abbreviation home, a.abbreviation away
      from games g join teams h on h.id = g.home_team_id join teams a on a.id = g.away_team_id order by g.id`;
    assert.deepEqual(rows.map(r => `${r.external_id} ${r.date} ${r.away}@${r.home} ${r.status} ${r.game_type} ${(r.tip_off_utc as Date).toISOString()} ${r.neutral_site}`), [
      "espn-900 2026-12-03 NYK@ATL final regular 2026-12-04T00:30:00.000Z false",
      "espn-401909450 2026-12-04 PHI@ATL scheduled regular 2026-12-05T00:00:00.000Z false",
      "espn-401909451 2026-12-04 SAS@DAL scheduled regular 2026-12-05T02:30:00.000Z false",
    ]);
    assert.deepEqual(rows[0], { ...rows[0], home_score: 110, away_score: 104, overtime_periods: 1 });
    pass("apply inserts the two fixtures with ET date, UTC tip, teams and team venue; the stored final is unchanged");

    const afterApply = await snapshot();
    await sql`update games set status = 'final', home_score = 101, away_score = 99 where external_id = 'espn-401909450'`;
    const afterFinal = await snapshot();
    const rerun = await ingestCupFixtures(sql, manifest([qf1, qf2], 3), { dryRun: false });
    assert.equal(rerun.inserts.length, 0);
    assert.equal(rerun.alreadyStored.length, 2);
    assert.equal(await snapshot(), afterFinal);
    assert.notEqual(afterApply, afterFinal);
    pass("identical rerun inserts nothing and preserves a fixture that has since gone final");

    const refusals: [string, CupManifest, RegExp][] = [
      ["changed tip", manifest([{ ...qf1, tipUtc: "2026-12-05T00:30:00Z" }, qf2], 3), /stored row differs/],
      ["cross-ID fixture", manifest([qf1, qf2, { ...qf2, espnId: "1", nbaId: "0022609999" }], 4), /duplicate fixture|fixture already stored as espn-401909451/],
      ["same-day booking against a stored row", manifest([qf1, qf2, { ...reviewed.fixtures[4], dateEt: "2026-12-03", home: "HOU", away: "NYK",
        tipUtc: "2026-12-03T20:30:00Z" }], 4), /conflicts with stored espn-900 NYK@ATL/],
      ["wrong expected totals", manifest([qf1, qf2, reviewed.fixtures[2]], 3), /expected 3 regular-season fixtures after ingest, plan gives 4/],
    ];
    for (const [label, candidate, pattern] of refusals) {
      await assert.rejects(ingestCupFixtures(sql, candidate, { dryRun: false }), pattern, label);
      assert.equal(await snapshot(), afterFinal, label);
    }
    pass("changed tip, cross-ID fixture, same-day booking and wrong totals each refuse the whole batch");

    await sql.unsafe(`create function refuse_cup_test() returns trigger language plpgsql as $$begin
      if new.external_id = 'espn-401909453' then raise exception 'injected late row failure'; end if; return new; end$$`);
    await sql.unsafe(`create trigger refuse_cup before insert on games for each row execute function refuse_cup_test()`);
    await assert.rejects(ingestCupFixtures(sql, manifest(reviewed.fixtures.slice(0, 4), 5), { dryRun: false }), /injected late row failure/);
    assert.equal(await snapshot(), afterFinal);
    await sql`drop trigger refuse_cup on games`;
    pass("a failure on a later row rolls back every earlier row in the batch");

    const lockHolder = postgres(url, { max: 1, connection: { search_path: schema, application_name: "cup-ingest-lock" } });
    try {
      let release!: () => void;
      const held = new Promise<void>(resolve => { release = resolve; });
      let locked!: () => void;
      const acquired = new Promise<void>(resolve => { locked = resolve; });
      const holder = lockHolder.begin(async tx => { await tx`lock table games in share row exclusive mode`; locked(); await held; });
      await acquired;
      await assert.rejects(ingestCupFixtures(sql, manifest(reviewed.fixtures.slice(0, 3), 4), { dryRun: false }), /lock timeout/);
      const dryWhileLocked = await ingestCupFixtures(sql, manifest(reviewed.fixtures.slice(0, 3), 4), { dryRun: true });
      assert.equal(dryWhileLocked.inserts.length, 1);
      release();
      await holder;
    } finally {
      await lockHolder.end();
    }
    assert.equal(await snapshot(), afterFinal);
    pass("apply waits for and times out behind a concurrent writer's lock; the read-only dry run does not take it");
  } finally {
    await sql.end();
    await admin.unsafe(`drop schema if exists ${schema} cascade`);
    await admin.end();
  }
  console.log(`cup-ingest.pg: ${passed} passed`);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
