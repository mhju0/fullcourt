/**
 * Add reviewed NBA Cup-window fixtures to a stored season.
 *
 * Reads `scripts/cup-fixtures/<season>.json`, checks it against ESPN's current scoreboards for the
 * same dates, then plans against the database (see cup-fixture-contract.ts and cup-fixture-write.ts).
 * Dry run is the default and opens a read-only transaction. `--apply` inserts in one transaction.
 *
 * Fixture rows only. Refresh affected projections afterwards with
 * `scripts/project_fatigue.ts <season> --from <date> --to <date>`.
 *
 * Usage:
 *   pnpm exec tsx scripts/ingest_cup_fixtures.ts 2026-27                    # dry run, live ESPN check
 *   pnpm exec tsx scripts/ingest_cup_fixtures.ts 2026-27 --provider-dir <d> # dry run, saved espn-YYYY-MM-DD.json
 *   pnpm exec tsx scripts/ingest_cup_fixtures.ts 2026-27 --apply
 *   pnpm exec tsx scripts/ingest_cup_fixtures.ts 2026-27 --late-finals [--apply]
 *
 * `--late-finals` admits fixtures ESPN already shows as final (a batch that missed its tip). They
 * are inserted as scheduled; then run `sync_scores_espn.ts <date> <date>` for their dates and
 * `backfill_fatigue.ts <date> <date>` to score them as played. Never project them: a projection
 * would open a prediction on a game whose result is known.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import postgres from "postgres";
import { formatEasternTipTime } from "@/lib/nba-season";
import { checkCupProvider, cupExternalId, providerFinalIds, providerStartedIds, parseCupProviderEvent, validateCupManifest, type CupManifest, type CupProviderEvent } from "./cup-fixture-contract";
import { ingestCupFixtures } from "./cup-fixture-write";

async function providerEvents(dates: string[], providerDir: string | null): Promise<CupProviderEvent[]> {
  const events: CupProviderEvent[] = [];
  for (const date of dates) {
    let payload: { events?: unknown[] };
    if (providerDir) {
      payload = JSON.parse(readFileSync(`${providerDir}/espn-${date}.json`, "utf8"));
    } else {
      // No User-Agent override: a browser UA is what ESPN's edge blocks (seed_upcoming_season_espn.ts).
      const url = `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${date.replaceAll("-", "")}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
      if (!res.ok) throw new Error(`ESPN ${date}: HTTP ${res.status}`);
      payload = await res.json();
    }
    if (!Array.isArray(payload?.events)) throw new Error(`ESPN ${date}: events must be an array`);
    for (const event of payload.events) events.push(parseCupProviderEvent(event));
  }
  return events;
}

export async function main(argv = process.argv.slice(2)): Promise<void> {
  const season = argv.find(arg => /^\d{4}-\d{2}$/.test(arg));
  const apply = argv.includes("--apply");
  const allowLateFinals = argv.includes("--late-finals");
  const providerFlag = argv.indexOf("--provider-dir");
  const providerDir = providerFlag >= 0 ? argv[providerFlag + 1] : null;
  if (!season || (providerFlag >= 0 && !providerDir)) {
    throw new Error("Usage: tsx scripts/ingest_cup_fixtures.ts <season> [--provider-dir <dir>] [--apply]");
  }
  if (apply && providerDir) throw new Error("--apply requires a live provider check; drop --provider-dir");

  const manifest: CupManifest = JSON.parse(readFileSync(`scripts/cup-fixtures/${season}.json`, "utf8"));
  const structural = validateCupManifest(manifest);
  if (structural.length) throw new Error(`REFUSING — manifest problems:\n  ${structural.join("\n  ")}`);

  const dates = [...new Set(manifest.fixtures.map(f => f.dateEt))].sort();
  const events = await providerEvents(dates, providerDir);
  const provider = checkCupProvider(manifest, events);
  const started = providerStartedIds(manifest, events);
  const lateFinals = allowLateFinals ? providerFinalIds(manifest, events) : [];
  if (provider.length) throw new Error(`REFUSING — provider no longer matches the manifest:\n  ${provider.join("\n  ")}`);
  console.log(`[cup-ingest] ${season}: ${manifest.fixtures.length} manifest fixture(s) match ESPN ${providerDir ? `(saved ${providerDir})` : "(live)"}`);

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  console.log(`[cup-ingest] target ${new URL(url).hostname}:${new URL(url).port || 5432} — ${apply ? "APPLY" : "dry run (read-only transaction)"}`);
  const sql = postgres(url, { max: 1, connect_timeout: 10 });
  try {
    if (started.length) console.log(`[cup-ingest] ${started.length} fixture(s) already started on ESPN; each must already be stored`);
    const plan = await ingestCupFixtures(sql, manifest, { dryRun: !apply, startedEspnIds: started, lateFinalEspnIds: lateFinals });
    const byId = new Map(manifest.fixtures.map(f => [cupExternalId(f), f]));
    for (const row of plan.inserts) {
      const f = byId.get(row.externalId)!;
      console.log(`  ${apply ? "INSERTED" : "WOULD INSERT"} ${row.externalId} ${row.date} ${row.away}@${row.home} ` +
        `${row.tipOffUtc} (${formatEasternTipTime(row.tipOffUtc)}) ${row.gameType}/${f.stage} NBA ${f.nbaId} ` +
        `${row.neutralSite ? `neutral ${row.neutralVenueCity}` : `venue ${f.espnVenueId} ${f.arena}`}` +
        `${lateFinals.includes(f.espnId) ? " [final on ESPN: sync scores, then backfill fatigue]" : ""}`);
    }
    console.log(`[cup-ingest] already stored and identical: ${plan.alreadyStored.length}; ` +
      `${apply ? "inserted" : "would insert"}: ${plan.inserts.length}`);
    console.log(`[cup-ingest] after ingest: ${plan.regularGames} regular-season fixtures, ` +
      `${plan.cupFinals} championship row(s), below 82: ${plan.teamsBelow82.map(t => `${t}=${plan.teamGames[t]}`).join(" ") || "none"}`);
  } finally {
    await sql.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
