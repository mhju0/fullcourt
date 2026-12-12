"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";

import { MissingValue } from "@/components/nights/game-parts";
import { MessageCard } from "@/components/ui/message-card";
import { apiFetcher, errMsg } from "@/lib/fetcher";
import { of100 } from "@/lib/night-answer";
import {
  categoryLabel, fetchReviewReport, filterReviews, GRADE_LABELS, isReviewError, MIN_REVIEW_ERRORS, missedShare,
  PARTIAL_REVIEW_SEASON, REVIEW_PAGE_SIZE, REVIEW_RULE_SEASON, reviewTally, reviewTeams, reviewUrl,
  type ReviewGame, type ReviewSeasonSummary,
} from "@/lib/officiating";

const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const gameDate = (iso: string) => date.format(new Date(iso));

function GamesBack({ href }: { href: string }) {
  return <p className="fc-link-row">
    <Link className="fc-textlink" href={href}>Back to reviewed games</Link>
    <Link className="fc-textlink" href="/officiating">Close-game reviews</Link>
    <Link className="fc-textlink" href="/studies">All studies</Link>
  </p>;
}

function ReviewedPlays({ game, season, team, category, size, errorsOnly }: {
  game: ReviewGame; season: string; team: string; category: string; size: number; errorsOnly: boolean;
}) {
  const { data, error, mutate, isValidating } = useSWR(
    game.detailUrl ?? `/data/officiating/${season}/${game.id}-${game.sha256.slice(0, 16)}.json`,
    fetchReviewReport, { revalidateOnFocus: false },
  );
  const mismatched = data && (data.id !== game.id || data.sha256 !== game.sha256);
  const identified = game.missed + game.wrong;
  const back = reviewUrl(season, team, category, "", { n: size, hash: "games" });
  const events = data?.events ?? [];
  const errors = events.filter((e) => isReviewError(e.grade));
  const correct = events.filter((e) => e.grade === "CC" || e.grade === "CNC").length;
  const ungraded = events.length - errors.length - correct;
  const source = <a className="fc-textlink" href={game.source} target="_blank" rel="noreferrer">Source: NBA Last Two Minute report<span className="sr-only"> (opens in a new tab)</span></a>;
  return (
    <>
      <div className="fc-lede">
        <p className="fc-kicker">Close-game reviews · Games</p>
        <h1>The league’s review of {game.awayName} at {game.homeName} found {identified ? reviewTally(game.missed, game.wrong) : "no missed calls or wrong whistles"}.</h1>
        <p className="fc-sub">{gameDate(game.date)}. The NBA reviews the last two minutes of close games.{data && !mismatched ? ` ${events.length} plays reviewed: ${errors.length} identified errors, ${correct} graded correct${ungraded ? `, ${ungraded} not graded` : ""}.` : ""}</p>
      </div>
      {error || mismatched ? <MessageCard tone="error" title="This report could not be loaded."
        body={mismatched ? "The report does not match the published game." : errMsg(error)}
        action={<button className="fc-btn" type="button" disabled={isValidating} onClick={() => { void mutate().catch(() => undefined); }}>Try again</button>} />
        : !data ? <p className="fc-notice" role="status">Loading the NBA’s report…</p>
        : <>
          <section className="fc-panel" aria-labelledby="review-crew">
            <h2 id="review-crew">Crew</h2>
            <p>{data.crew.length ? `${data.crew.join(", ")}.` : "The report lists no crew."} The crew is listed for the game. Errors are counted for the game as a whole.</p>
          </section>
          <section className="fc-panel" aria-labelledby="review-plays" id="plays">
            <h2 id="review-plays">Reviewed plays</h2>
            <p>{errors.length ? `${errors.length} of ${events.length} plays were errors.` : "No errors were identified in this game."} {correct} graded correct{ungraded ? `, ${ungraded} not graded` : ""}. In game order.</p>
            {errors.length > 0 && errors.length < events.length ? <p className="fc-link-row">
              <Link className={errorsOnly ? "fc-btn fc-btn-quiet" : "fc-btn"} aria-current={errorsOnly ? undefined : "true"}
                href={reviewUrl(season, team, category, game.id, { n: size, hash: "plays" })}>All {events.length} plays</Link>
              <Link className={errorsOnly ? "fc-btn" : "fc-btn fc-btn-quiet"} aria-current={errorsOnly ? "true" : undefined}
                href={reviewUrl(season, team, category, game.id, { n: size, errors: true, hash: "plays" })}>Errors only ({errors.length})</Link>
            </p> : null}
            {events.length ? <ol className="fc-review-plays">
              {(errorsOnly && errors.length ? errors : events).map((event) => <li key={event.id} className={isReviewError(event.grade) ? "fc-review-error" : undefined}>
                <span className="fc-review-time">{event.period} {event.clock ?? "Clock not supplied"}</span>
                <div>
                  <div className="fc-review-what">{event.category.replace(": ", ", ")}
                    <span className="fc-review-grade">
                      {isReviewError(event.grade) ? <i className={event.grade === "INC" ? "w-ink" : "w-hollow"} aria-hidden="true" /> : null}
                      {GRADE_LABELS[event.grade]}
                    </span>
                  </div>
                  {event.verdict ? <blockquote>{event.verdict}</blockquote> : <p className="fc-xnote">No verdict text in the report.</p>}
                  {event.video ? <a className="fc-textlink" href={event.video} target="_blank" rel="noreferrer">Watch the play<span className="sr-only"> (opens the NBA video in a new tab)</span></a> : <p className="fc-xnote">No video is linked for this play.</p>}
                </div>
              </li>)}
            </ol> : <p className="fc-notice"><MissingValue />. No plays in this report.</p>}
            <p className="fc-xnote">Grades and verdicts come from the NBA’s report.</p>
          </section>
        </>}
      <p className="fc-link-row">{source}</p>
      <GamesBack href={back} />
    </>
  );
}

export function OfficiatingGames({ season, selected, current, labels, game, team, category, size, errorsOnly }: {
  season?: ReviewSeasonSummary; selected: string; current: string; labels: string[];
  game: string; team: string; category: string; size: number; errorsOnly: boolean;
}) {
  const router = useRouter();
  const { data, error, mutate, isValidating } = useSWR<ReviewGame[]>(
    season ? `/api/officiating/${selected}${season.publicationHash ? `?publication=${season.publicationHash}` : ""}` : null,
    apiFetcher, { revalidateOnFocus: false },
  );
  const retry = <MessageCard tone="error" title="Reviewed games could not be loaded." body={errMsg(error)}
    action={<button className="fc-btn" disabled={isValidating} onClick={() => { void mutate().catch(() => undefined); }}>Retry reviewed games</button>} />;
  if (game) {
    const report = data?.find((row) => row.id === game);
    if (report) return <ReviewedPlays game={report} season={selected} team={team} category={category} size={size} errorsOnly={errorsOnly} />;
    const loading = Boolean(season && !data && !error);
    return <>
      <div className="fc-lede">
        <p className="fc-kicker">Close-game reviews · Games</p>
        <h1>{loading ? "Reviewed plays" : error ? "The game list is unavailable." : "We have no review for that game."}</h1>
        {loading ? <p role="status" className="fc-sub">Loading reviewed games…</p> : null}
        {!loading && !error ? <p className="fc-sub">The game ID may be mistyped, or the NBA published no report for it. Choose a game from the season list.</p> : null}
      </div>
      {error ? retry : null}
      <GamesBack href={reviewUrl(selected, team, category, "", { n: size, hash: "games" })} />
    </>;
  }

  const teams = reviewTeams(data ?? []);
  const list = filterReviews(data ?? [], team, category);
  const shown = list.slice(0, size);
  return (
    <section className="fc-panel" id="games" aria-labelledby="review-games">
      <span id="game-reviews" aria-hidden="true" />
      <h2 id="review-games">By team and by game, <span className="fc-nb">{selected}</span></h2>
      <p>{season ? <>
        {selected === PARTIAL_REVIEW_SEASON ? "This partial season starts with games on March 1, 2015. " :
          selected < REVIEW_RULE_SEASON ? "The earlier five-point review rule was in use. " :
          selected === current ? `Season to date, through ${gameDate(season.through)}. ` : ""}
        {season.gameCount} {season.gameCount === 1 ? "game" : "games"} reviewed, {reviewTally(season.missed, season.wrong)}.
      </> : "The NBA has published no Last Two Minute reports for this season yet."}</p>
      <form className="fc-fform" method="get" action="/officiating#games" aria-label="Choose a season and team" onSubmit={(event) => {
        event.preventDefault();
        const filters = new FormData(event.currentTarget);
        router.push(reviewUrl(String(filters.get("season")), String(filters.get("team")), "", "", { hash: "games" }));
      }}>
        <label htmlFor="officiating-season">Season
          <select id="officiating-season" name="season" defaultValue={selected}>
            {labels.toReversed().map((label) => <option key={label} value={label}>{label}{label === current ? " (so far)" : label === PARTIAL_REVIEW_SEASON ? " (partial)" : ""}</option>)}
          </select>
        </label>
        <label htmlFor="officiating-team">Team
          <select key={`${team}-${Boolean(data)}`} name="team" id="officiating-team" defaultValue={team}>
            <option value="">All teams</option>
            {team && !teams.some((t) => t.code === team) ? <option value={team}>{team}</option> : null}
            {teams.map(({ code, name }) => <option key={code} value={code}>{code} · {name}</option>)}
          </select>
        </label>
        <div className="fc-fact"><button className="fc-btn" type="submit">Show</button></div>
      </form>
      {season && !data ? error ? retry : <p role="status" className="fc-notice">Loading reviewed games…</p> : null}
      {data ? <>
        <h3>By team</h3>
        <p>Each game counts for both teams. The totals include errors on either side and say nothing about who the call helped. Shares use at least {MIN_REVIEW_ERRORS} identified errors.</p>
        <div className="fc-stbl" tabIndex={0} role="region" aria-label="Reviewed games and errors by team, scrolls sideways">
          <table>
            <thead><tr><th scope="col">Team</th><th scope="col">Games reviewed</th><th scope="col">Missed calls</th><th scope="col">Wrong whistles</th><th scope="col">Missed, of 100 errors</th></tr></thead>
            <tbody>{teams.map((row) => {
              const share = missedShare(row);
              return <tr key={row.code}>
                <th scope="row"><Link className="fc-textlink" href={reviewUrl(selected, row.code, "", "", { hash: "review-list" })} aria-label={`${row.code} · ${row.name}: show its ${selected} games`}>{row.code}</Link><small>{row.name}</small></th>
                <td>{row.games}</td><td>{row.missed}</td><td>{row.wrong}</td>
                <td>{share !== null ? <span data-fc-rate="" data-fc-n={row.missed + row.wrong}>{of100(share)}</span>
                  : <><MissingValue /><small>{row.missed + row.wrong ? "Too few errors" : "No errors"}</small></>}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        <h3 id="review-list">Games{team ? `, ${team}` : ""}</h3>
        <p role="status">{list.length} {list.length === 1 ? "game" : "games"}{category ? ` with an error classified as ${categoryLabel(category)}` : ""}. Showing {shown.length}, newest first.</p>
        {shown.length ? <ul className="fc-review-games">
          {shown.map((g, i) => <li key={g.id} className={i > 0 && shown[i - 1].date !== g.date ? "fc-review-new-day" : undefined} id={i % REVIEW_PAGE_SIZE === 0 ? `review-game-${i}` : undefined}>
            <Link href={reviewUrl(selected, team, category, g.id, { n: size })}>
              <span><b>{g.awayName} at {g.homeName}</b><small>{gameDate(g.date)} · {g.away} at {g.home}</small></span>
              <span className="fc-review-tally">{g.missed + g.wrong ? `${g.missed} missed · ${g.wrong} wrong` : "0 errors"}</span>
            </Link>
          </li>)}
        </ul> : <p className="fc-notice">No reviewed games match these filters. <Link className="fc-textlink" href={reviewUrl(selected, "", "", "", { hash: "games" })}>Show all teams</Link></p>}
        {list.length > shown.length ? <div className="fc-showmore"><Link className="fc-btn" href={reviewUrl(selected, team, category, "", { n: size + REVIEW_PAGE_SIZE, hash: `review-game-${size}` })}>Show {Math.min(list.length - shown.length, REVIEW_PAGE_SIZE)} more</Link><span>{list.length - shown.length} still to show</span></div> : null}
      </> : null}
    </section>
  );
}
