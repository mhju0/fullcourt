import type { Metadata } from "next";
import { sql } from "drizzle-orm";
import { MissingValue } from "@/components/nights/game-parts";
import { keepTogether } from "@/components/ui/keep-together";
import { db } from "@/lib/db";
import { loadPlayerRestPublication } from "@/lib/player-rest-publication-server";
import { loadOfficiatingPublication } from "@/lib/officiating-publication-server";
import { readDailyDatasetHistory } from "@/lib/daily-publication-server";
import { parseCurrentShotQualityArtifact, getCurrentShotQualitySnapshot } from "@/lib/shot-quality-publication";
import { currentDisplaySeason, formatEasternTimestamp } from "@/lib/nba-season";
import {
  getDataAsOf,
  getLatestPublishedShotQualitySeason,
  getPublishedScheduleCoverage,
} from "@/lib/db/queries";
import { isNbaOffSeason } from "@/lib/nba-season";
import { shootingHomeCoverage } from "@/lib/home-findings";
import { AVAILABILITY_SAMPLE } from "@/lib/availability-facts";
import { getHistoricalEvidenceCoverage } from "@/lib/rest-advantage-evidence-server";
import { playoffStudy } from "@/lib/playoff-study";
import refereeTiming from "@/data/referee-timing.json";

export const metadata: Metadata = {
  title: "Data Status",
  description: "Coverage and freshness information for FullCourt's published NBA data.",
};

export const dynamic = "force-dynamic";

async function readStatusValue<T>(
  label: string,
  operation: () => PromiseLike<T>
): Promise<T | null> {
  try {
    return await operation();
  } catch (error) {
    console.error(`[data-status/${label}]`, error);
    return null;
  }
}

function StatusRow({
  title,
  href,
  coverage,
  through,
  refresh,
}: {
  title: string;
  href: string;
  coverage: string;
  through: string;
  refresh: React.ReactNode;
}) {
  return <li className="fc-status-item">
    <h3><a href={href} className="fc-textlink">{title}</a></h3>
    <dl>
      <div><dt>Coverage</dt><dd>{coverage === "Unavailable" ? <MissingValue /> : keepTogether(coverage)}</dd></div>
      <div><dt>Data through</dt><dd>{through === "Unknown" ? <MissingValue /> : <span className="fc-nb">{through}</span>}</dd></div>
      <div><dt>Last successful refresh</dt><dd>{refresh}</dd></div>
    </dl>
  </li>;
}

async function readDatabaseStatus() {
  const connection = await readStatusValue("database", () => db.execute(sql`select 1`));
  const databaseReachable = connection !== null;
  if (!databaseReachable) {
    return { databaseReachable, game: null, schedule: null, analysis: null, shotSeason: null };
  }
  // The hosted pool has one connection; publication fetches can overlap this sequential branch.
  const game = await readStatusValue("games", getDataAsOf);
  const schedule = await readStatusValue("schedule", getPublishedScheduleCoverage);
  const analysis = await readStatusValue("analysis", getHistoricalEvidenceCoverage);
  const shotSeason = await readStatusValue("shot-quality", getLatestPublishedShotQualitySeason);
  return { databaseReachable, game, schedule, analysis, shotSeason };
}

export default async function DataStatusPage() {
  const [[playerPayload, officiating, shots], { databaseReachable, game, schedule, analysis, shotSeason }] = await Promise.all([
    Promise.all([loadPlayerRestPublication(), loadOfficiatingPublication(), readDailyDatasetHistory("shotQuality")]),
    readDatabaseStatus(),
  ]);
  const officiatingSeasons = officiating.seasons;
  const shotCheck = shots.at(-1);
  const shotSnapshots = [getCurrentShotQualitySnapshot(), ...shots.map(entry => {
    const snapshot = parseCurrentShotQualityArtifact(entry.data);
    return snapshot && (!entry.season || entry.season === snapshot.season) ? snapshot : null;
  })].filter(snapshot => snapshot !== null).filter(snapshot => snapshot.season <= currentDisplaySeason())
    .sort((a, b) => a.season.localeCompare(b.season) || a.generatedAt.localeCompare(b.generatedAt));
  const latestOfficiating = [...officiatingSeasons].sort((a, b) => a.season.localeCompare(b.season)).at(-1)!;
  const shootingCoverage = shootingHomeCoverage(playerPayload);

  const candidate = shotSnapshots.at(-1);
  const currentShots = candidate && (!shotSeason || candidate.season >= shotSeason) ? candidate : null;
  const shotStatus = shotCheck?.data != null && !parseCurrentShotQualityArtifact(shotCheck.data) ? "failed" : shotCheck?.status ?? "bundled";

  return (
    <div className="fc-night fc-study fc-method">
      <div className="fc-lede">
        <h1>Data status</h1>
        <p className="fc-sub">What each published view currently covers. Database availability and data freshness are separate checks.</p>
      </div>

      <section className="fc-panel flex flex-col gap-2" aria-labelledby="database-status">
        <h2 id="database-status">
          Database {databaseReachable ? "reachable" : "unavailable"}
        </h2>
        <p>
          This checks whether FullCourt can read its database. It does not prove that scores or research publications are current. The machine-readable liveness endpoint remains available at <a className="underline" href="/api/health">/api/health</a>.
        </p>
        {isNbaOffSeason() ? (
          <p role="status">
            The NBA is between regular seasons. A final-result date from the completed season can be current while a published future schedule extends further.
          </p>
        ) : null}
      </section>

      <p className="fc-caveat">
        “Not recorded” means this view has no durable record of a successful refresh. Coverage dates and a reachable database do not confirm score sync or fatigue refresh.
      </p>

      <section className="fc-panel" aria-labelledby="published-coverage">
        <h2 id="published-coverage">Each dataset</h2>
        <ul className="fc-method-status">
        <StatusRow
          title="Game results"
          href="/"
          coverage={game ? `${game.finalGames.toLocaleString()} final regular-season games` : "Unavailable"}
          through={game?.latestFinalDate ?? "Unknown"}
          refresh="Not recorded."
        />
        <StatusRow
          title="Published schedules"
          href="/league"
          coverage={schedule ? `${schedule.games.toLocaleString()} regular-season games from ${schedule.firstDate ?? "unknown"} to ${schedule.lastDate ?? "unknown"}` : "Unavailable"}
          through={schedule?.lastDate ?? "Unknown"}
          refresh="Not recorded."
        />
        <StatusRow
          title="Does rest matter?"
          href="/history"
          coverage={analysis ? `${analysis.games.toLocaleString()} final regular-season games with fatigue evidence, neutral sites included` : "Unavailable"}
          through={analysis?.latestEvidenceDate ?? "Unknown"}
          refresh="Not recorded."
        />
        <StatusRow
          title="Playoffs"
          href="/playoffs"
          coverage={`${playoffStudy().base.n.toLocaleString()} completed series from round 2 on`}
          through="2025-26"
          refresh="Fixed record."
        />
        <StatusRow
          title="Shot value"
          href="/shot-value"
          coverage={currentShots ? `${currentShots.source.gameIds.length} observed games · ${currentShots.source.shotCount.toLocaleString()} source attempts` : shotSeason ? `League court surfaces through ${shotSeason}` : "Unavailable"}
          through={currentShots?.source.lastGameDate ?? shotSeason ?? "Unknown"}
          refresh={shotStatus === "failed" ? (
            <>
              {currentShots ? `Snapshot generated ${formatEasternTimestamp(currentShots.generatedAt) ?? "Not recorded"}.` : "Historical refresh not recorded."}
              <strong className="block mt-2">Latest current-season check: failed.</strong>{" "}
              {currentShots ? "The previous snapshot is still available." : "No verified current snapshot is available."}
            </>
          ) : currentShots ? `Snapshot generated ${formatEasternTimestamp(currentShots.generatedAt) ?? "Not recorded"}. Latest check: ${shotStatus}.` : `Historical refresh not recorded. Latest current-season check: ${shotStatus}.`}
        />
        <StatusRow
          title="Shooting by rest"
          href="/shooting"
          coverage={shootingCoverage ?? "Unavailable"}
          through={playerPayload.publication?.through ?? shootingCoverage?.split(" to ").at(-1) ?? "Unknown"}
          refresh={`Published observations generated ${formatEasternTimestamp(playerPayload.generated) ?? "Not recorded"}. Latest check: ${playerPayload.refresh?.status ?? "bundled"}.`}
        />
        <StatusRow
          title="Absences"
          href="/availability"
          coverage={`${AVAILABILITY_SAMPLE.games.toLocaleString()} games from ${AVAILABILITY_SAMPLE.firstSeason} to ${AVAILABILITY_SAMPLE.lastSeason}`}
          through={AVAILABILITY_SAMPLE.lastSeason}
          refresh="Not recorded."
        />
        <StatusRow
          title="Officiating"
          href="/officiating"
          coverage={`${officiatingSeasons[0]?.season ?? "Unknown"} to ${latestOfficiating.season}`}
          through={latestOfficiating.through}
          refresh={`NBA report index refreshed ${formatEasternTimestamp(latestOfficiating.refreshedAt) ?? "Not recorded"}. Latest check: ${officiating.publication.status}.`}
        />
        <StatusRow
          title="Referee archive"
          href="/behind-the-data/referees#archive"
          coverage={`${refereeTiming.gamesCovered.toLocaleString()} regular-season games from ${refereeTiming.firstSeason} to ${refereeTiming.lastSeason}`}
          through={refereeTiming.lastSeason}
          refresh={`Archived ${refereeTiming.generated}.`}
        />
        </ul>
      </section>
      <p className="fc-link-row"><a className="fc-textlink" href="/behind-the-data/data-and-limits">Data sources and coverage</a></p>
    </div>
  );
}
