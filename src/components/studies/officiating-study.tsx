import Link from "next/link";

import { MissingValue } from "@/components/nights/game-parts";
import { StripKey, Waffle, type StripItem } from "@/components/studies/charts";
import { OfficiatingGames } from "@/components/studies/officiating-games";
import { formatEasternTimestamp } from "@/lib/nba-season";
import { of100 } from "@/lib/night-answer";
import {
  MIN_REVIEW_GAMES, PARTIAL_REVIEW_SEASON, REVIEW_RULE_SEASON,
  missedShare, reviewGameSeason, reviewPageSize, reviewTally, reviewUrl, type ReviewSeasonSummary,
} from "@/lib/officiating";

const num = (n: number) => n.toLocaleString("en-US");
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const through = (s: ReviewSeasonSummary) => date.format(new Date(s.through));
const errors = (s: ReviewSeasonSummary) => s.missed + s.wrong;

function SeasonSplit({ labels, seasons }: { labels: string[]; seasons: ReviewSeasonSummary[] }) {
  const items = labels.map((label): StripItem & { n: number } => {
    const season = seasons.find((s) => s.season === label);
    const v = season ? missedShare(season) : null;
    return { label, v, n: season ? errors(season) : 0, kind: v === null ? "none" :
      label === PARTIAL_REVIEW_SEASON || season!.gameCount < MIN_REVIEW_GAMES ? "thin" : "plain" };
  });
  const flag = labels.indexOf(REVIEW_RULE_SEASON);
  const width = labels.length * 26;
  return (
    <>
      <figure className="fc-review-strip" aria-label="Missed calls and wrong whistles by season">
        <div className="fc-review-plot">
          <p className="fc-review-rule">Review rule changed in <span className="fc-nb">{REVIEW_RULE_SEASON}</span></p>
          <span className="fc-review-axis" aria-hidden="true"><span>100</span><span>0</span></span>
          <svg viewBox={`0 0 ${width} 104`} aria-hidden="true">
            <line className="fc-sx-zero" x1="0" x2={width} y1="101" y2="101" />
            {items.map(({ label, kind, v }, i) => {
              const x = i * 26 + 6;
              if (v === null) return <path key={label} className="fc-sx-none" d={`M${x + 7} 91v10`} />;
              const height = v * 0.94;
              return <g key={label} className={kind === "thin" ? "fc-review-thin" : undefined}>
                <rect className="w-hollow" x={x} y="7" width="14" height="94" rx="1.5" />
                <rect className="w-ink" x={x} y={101 - height} width="14" height={height} rx="1.5" />
              </g>;
            })}
            <rect className="fc-review-ring" x={width - 25} y="3" width="24" height="101" rx="4" />
            {flag >= 0 ? <line className="fc-review-ring" x1={flag * 26} x2={flag * 26} y1="0" y2="104" /> : null}
          </svg>
          <div className="fc-review-values" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
            {items.map(({ label, v, n }) => v === null
              ? <span key={label}><span aria-hidden="true">—</span><span className="sr-only">{label}: Not measured</span></span>
              : <span key={label} data-fc-rate="" data-fc-n={n}><span className="sr-only">{label}: </span>{of100(v)}<span className="sr-only"> of 100 ({n} errors)</span></span>)}
          </div>
          <div className="fc-review-ends" aria-hidden="true"><span className="fc-nb">{labels[0]}</span><span className="fc-nb">{labels.at(-1)}</span></div>
        </div>
      </figure>
      <StripKey split={["Missed call", "Wrong whistle"]} items={items} thin="Partial season or too few games" />
    </>
  );
}

function CallTypes({ season }: { season: ReviewSeasonSummary }) {
  const types = Object.entries(season.categories).flatMap(([label, n]) => n ? [{ label, n }] : []);
  types.sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
  const major = new Map<string, number>();
  for (const { label, n } of types) {
    const [kind] = label.split(":");
    if (kind !== "N/A") major.set(kind, (major.get(kind) ?? 0) + n);
  }
  const rows = types.slice(0, 6);
  if (!rows.length) return null;
  const max = Math.ceil(rows[0].n / 20) * 20;
  const ticks = [0, max / 2, max];
  return (
    <section className="fc-panel" aria-labelledby="review-types">
      <h2 id="review-types">By call type, <span className="fc-nb">{season.season}</span></h2>
      <p>{num(errors(season))} identified errors, missed calls and wrong whistles together. {[...major].map(([kind, n]) => `${kind}: ${n}`).join(" · ")}. The most common types:</p>
      <div className="fc-hb" aria-label="Most common call types">
        <div className="fc-hb-grid" aria-hidden="true">{ticks.map((t) => <i key={t} style={{ left: `${t / max * 100}%` }} />)}</div>
        {rows.map(({ label, n }) => <div className="fc-hb-row" key={label}>
          <span className="fc-lab">{label.replace(": ", ", ")}</span><span className="fc-val">{n}</span>
          <div className="fc-track" aria-hidden="true"><div className="fc-fill fc-ink" style={{ width: `${n / max * 100}%` }} /></div>
        </div>)}
        <div className="fc-hb-axis" aria-hidden="true">{ticks.map((t) => <span key={t} style={{ left: `${t / max * 100}%` }}>{t}</span>)}</div>
      </div>
    </section>
  );
}

function SeasonTable({ seasons, current }: { seasons: ReviewSeasonSummary[]; current: string }) {
  return (
    <div className="fc-stbl" tabIndex={0} role="region" aria-label="Reviewed games and errors by season, scrolls sideways">
      <table>
        <thead><tr><th scope="col">Season</th><th scope="col">Games reviewed</th><th scope="col">Missed calls</th><th scope="col">Wrong whistles</th><th scope="col">Missed, of 100 errors</th><th scope="col">Errors per game</th></tr></thead>
        <tbody>{seasons.toReversed().map((s) => {
          const share = missedShare(s);
          return <tr key={s.season}>
            <th scope="row"><span className="fc-nb">{s.season}</span>{s.season === PARTIAL_REVIEW_SEASON ? <small>partial</small> : s.season === current ? <small>so far</small> : null}</th>
            <td>{num(s.gameCount)}</td><td>{num(s.missed)}</td><td>{num(s.wrong)}</td>
            <td>{share === null ? <MissingValue /> : <span data-fc-rate="" data-fc-n={errors(s)}>{of100(share)}</span>}</td>
            <td data-fc-rate="" data-fc-n={s.gameCount}>{(errors(s) / s.gameCount).toFixed(2)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  );
}

export function OfficiatingStudy({ seasons, currentSeason, requested, game, team, category, page, errorsOnly, checkedAt, refreshFailed }: {
  seasons: ReviewSeasonSummary[];
  currentSeason: string;
  requested: string;
  game: string;
  team: string;
  category: string;
  page: string;
  errorsOnly: boolean;
  checkedAt: string | null;
  refreshFailed: boolean;
}) {
  const published = seasons.filter((s) => s.gameCount > 0 && s.season <= currentSeason);
  const labels = [...new Set([...published.map((s) => s.season), currentSeason])].sort();
  const latest = published.at(-1);
  const completed = published.filter((s) => s.season < currentSeason && s.season !== PARTIAL_REVIEW_SEASON);
  const lastFull = completed.at(-1);
  const fullShares = completed.flatMap((s) => {
    const v = missedShare(s);
    return s.gameCount >= MIN_REVIEW_GAMES && v !== null ? [{ v, n: errors(s) }] : [];
  }).sort((a, b) => a.v - b.v);
  const low = fullShares[0];
  const high = fullShares.at(-1);
  const selected = labels.includes(reviewGameSeason(game) ?? "") ? reviewGameSeason(game)! :
    labels.includes(requested) ? requested : latest?.season ?? currentSeason;
  const season = published.find((s) => s.season === selected);
  const size = reviewPageSize(page);
  const games = <OfficiatingGames key={selected} season={season} selected={selected} current={currentSeason} labels={labels}
    game={game} team={team} category={category} size={size} errorsOnly={errorsOnly} />;
  if (game) return <div className="fc-night fc-study fc-officiating">{games}</div>;

  const share = season ? missedShare(season) : null;
  const thin = season && season.gameCount < MIN_REVIEW_GAMES;
  const partial = season?.season === PARTIAL_REVIEW_SEASON;
  const rate = season && share !== null ? <span data-fc-rate="" data-fc-n={errors(season)}>{of100(share)}</span> : null;
  return (
    <div className="fc-night fc-study fc-officiating">
      <div className="fc-lede">
        <p className="fc-kicker">Studies · Close-game reviews</p>
        <h1>{!season || (!requested && latest?.season !== currentSeason)
          ? "No close-game reviews are out yet this season."
          : partial
            ? <>In <span className="fc-nb">{selected}</span>, a partial season, the league’s reviews found {reviewTally(season.missed, season.wrong)}.</>
            : thin || share === null
              ? <>{selected === currentSeason ? "So far in " : "In "}<span className="fc-nb">{selected}</span> the league reviewed {num(season.gameCount)} {season.gameCount === 1 ? "game" : "games"} and found {reviewTally(season.missed, season.wrong)}.</>
              : <>In <span className="fc-nb">{selected}</span>, {rate} of every 100 errors the league found were missed calls.</>}</h1>
        <p className="fc-sub">{!season || (!requested && latest?.season !== currentSeason)
          ? <>Reviews appear after games are played.{lastFull ? <> In <span className="fc-nb">{lastFull.season}</span>, the league reviewed {num(lastFull.gameCount)} close endings and found {reviewTally(lastFull.missed, lastFull.wrong)}.</> : null}</>
          : partial ? <>The NBA’s reports begin with games on March 1, 2015. {num(season.gameCount)} games reviewed, through {through(season)}.</>
          : <>{num(errors(season))} errors in {num(season.gameCount)} close endings the NBA reviewed, through {through(season)}. {thin ? "That is too few games to read a pattern." : "A missed call is a foul or violation that should have been called and was not."}</>}</p>
      </div>
      {season && !thin && !partial && share !== null ? (
        <div className="fc-hero">
          <p className="fc-big">{rate} <small>of 100 errors were missed calls</small></p>
          <Waffle parts={[{ n: of100(share), cls: "w-ink" }, { n: 100 - of100(share), cls: "w-hollow" }]}
            cols={25} size={14} gap={3} width={425} label={`Out of 100 identified errors: ${of100(share)} missed calls and ${100 - of100(share)} wrong whistles. ${errors(season)} errors in all.`} />
          <p className="fc-k"><span><i className="w-ink" /> missed call</span><span><i className="w-hollow" /> wrong whistle</span></p>
          <p className="fc-hn"><span className="fc-nb">{selected}</span> · {num(errors(season))} errors in {num(season.gameCount)} reviewed endings</p>
        </div>
      ) : null}
      {refreshFailed ? <p role="status" className="fc-notice">The latest refresh could not be confirmed. Showing the last published reports with their original dates.</p> : null}
      {published.length ? <>
        <section className="fc-panel" aria-labelledby="review-seasons">
          <h2 id="review-seasons">Season by season</h2>
          <p>The NBA reviews the last two minutes of close games. A wrong whistle is a call that should not have been made.{low && high && low !== high ? <> In full seasons, the share of missed calls ranged from <span data-fc-rate="" data-fc-n={low.n}>{of100(low.v)}</span> to <span data-fc-rate="" data-fc-n={high.n}>{of100(high.v)}</span> of every 100 identified errors.</> : null}</p>
          <SeasonSplit labels={labels} seasons={published} />
          <p className="fc-xnote">The solid part shows missed calls out of 100 identified errors.</p>
          <p className="fc-caveat">Different games get reviewed each season, and only the close endings the NBA chose to review. These counts do not show whether officiating got better or worse.</p>
        </section>
        {lastFull ? <CallTypes season={lastFull} /> : null}
      </> : null}
      {games}
      <section className="fc-panel" aria-labelledby="review-coverage">
        <h2 id="review-coverage">What changed along the way</h2>
        <p>Before <span className="fc-nb">{REVIEW_RULE_SEASON}</span>, the NBA reviewed games within five points at the two-minute mark. Since then, it reviews games within three points at any time in the last two minutes. Seasons on either side of the dashed line are not directly comparable. <span className="fc-nb">{PARTIAL_REVIEW_SEASON}</span> is a partial season, starting with games on March 1, 2015.</p>
        {published.length ? <details className="fc-more"><summary>The numbers behind the strip</summary><div className="fc-more-wide"><SeasonTable seasons={published} current={currentSeason} /></div></details> : null}
        {season ? <p className="fc-xnote">Last successful refresh {formatEasternTimestamp(season.refreshedAt) ?? "Not recorded"}.</p> : null}
        {checkedAt ? <p className="fc-xnote">Latest daily update check {checkedAt}.</p> : null}
      </section>
      <p className="fc-link-row">
        <Link className="fc-textlink" href="/studies">Back to all studies</Link>
        <Link className="fc-textlink" href="/behind-the-data/officiating">How close-game reviews are measured</Link>
        {!season && latest ? <Link className="fc-textlink" href={reviewUrl(latest.season)}>View published results · <span className="fc-nb">{latest.season}</span></Link> : null}
      </p>
    </div>
  );
}
