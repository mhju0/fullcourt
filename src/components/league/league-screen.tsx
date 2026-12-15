"use client"

import { subject } from "@/lib/team-prose"
import Link from "next/link"
import { useMemo, useRef, useSyncExternalStore, type ReactNode } from "react"
import useSWR from "swr"

import { MissingValue, OfBars, TeamLogo } from "@/components/nights/game-parts"
import { HowThisWorks } from "@/components/nights/how-dialog"
import { Tri } from "@/components/nights/strip"
import { OverviewSvg } from "@/components/team/overview-svg"
import { MessageCard } from "@/components/ui/message-card"
import { useHashTarget } from "@/hooks/useHashTarget"
import { usePageQuery, useSeasonUrl } from "@/hooks/useSeasonUrl"
import { apiFetcher, errMsg } from "@/lib/fetcher"
import {
  calendarDays, leagueRanking, leagueSeason, MIN_RATE_GAMES, rateOf, REST_SHARE_PERCENT, SORT_COLUMNS, sortRows, sortState,
  verdict, workloadRows, worthBreakdown, type LeagueRanking, type RankedTeam, type SortDir, type SortKey, type WorkloadRow,
} from "@/lib/league"
import { decodeStrip } from "@/lib/league-strip"
import { browsableSeasons } from "@/lib/nba-season"
import { joinWords, of100, plural, teamCity } from "@/lib/night-answer"
import type { SeasonReportPublication } from "@/lib/result-season"
import { rankableSeasons } from "@/lib/schedule-disparity"
import { HOME_COURT_SPAN_PP, REST_SPAN_PP } from "@/lib/schedule-value"
import { ABNORMAL_SEASON_NOTES, winRateInterval, type SeasonReportResponse } from "@/lib/season-report"
import { leagueHref, tabHref, teamHref } from "@/lib/shell-nav"
import { signedNumber } from "@/lib/signed-number"
import { getTeamBranding } from "@/lib/team-history"
import { venueBaselines, ZOOM_KEY } from "@/lib/team-season"
import type { AnalysisResponse, ScheduleDisparityResponse } from "@/types"

const SEASONS = browsableSeasons()
const LATEST_SEASON = SEASONS[SEASONS.length - 1]
const RANKABLE = new Set(rankableSeasons(SEASONS))
const num = (n: number) => n.toLocaleString("en-US")
const swr = { revalidateOnFocus: false }

function city(abbreviation: string, season: string): string {
  const b = getTeamBranding(abbreviation, season)
  return teamCity({ abbreviation, city: b.city, name: b.name })
}
function fullName(abbreviation: string, season: string): string {
  const b = getTeamBranding(abbreviation, season)
  return `${b.city} ${b.name}`
}

function ordinal(n: number): string {
  const a = n % 10, b = n % 100
  return n + (a === 1 && b !== 11 ? "st" : a === 2 && b !== 12 ? "nd" : a === 3 && b !== 13 ? "rd" : "th")
}

function dayLabel(date: string, weekday = true): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: weekday ? "short" : undefined, month: "short", day: "numeric" })
}

// ─── The season picker ───────────────────────────────────────────

function SeasonPicker({ season, onSeason }: { season: string; onSeason: (season: string) => void }) {
  return (
    <div className="fc-teampick">
      <span className="fc-field">
        <label htmlFor="lsel">Season</label>
        <select id="lsel" value={season} onChange={(e) => onSeason(e.target.value)}>
          {[...SEASONS].reverse().map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </span>
    </div>
  )
}

// ─── The answer at the top ───────────────────────────────────────

function names(rows: readonly RankedTeam[], season: string): string {
  return rows.length > 3 ? `${rows.length} teams` : joinWords(rows.map((r) => city(r.team.abbreviation, season)))
}

function Headline({ ranking, season, current }: { ranking: LeagueRanking; season: string; current: boolean }) {
  const when = current ? "this season" : `in ${season}`
  const { friendliest: top, toughest: bottom } = ranking
  if (!top.length) {
    return (
      <div className="fc-lede">
        <h1>{ranking.rows.some((r) => r.value !== null) ? `Every schedule is level ${when} so far.` : `No ${season} schedule is measured yet.`}</h1>
        <p className="fc-sub">Each team has had as many games with more rest as with less. The ranking fills in as the season goes on.</p>
      </div>
    )
  }
  const tied = (rows: readonly RankedTeam[]) => (rows.length > 1 ? " (tied)" : "")
  if (ranking.unit === "rest days") {
    return (
      <div className="fc-lede">
        <h1>The friendliest calendar {when}: {names(top, season)}{tied(top)}. The toughest: {names(bottom, season)}{tied(bottom)}.</h1>
        <p className="fc-sub">No game is measured yet, so this ranks the published calendar by net rest days: {signedNumber(top[0].value!)} for the friendliest, {signedNumber(bottom[0].value!)} for the toughest.</p>
      </div>
    )
  }
  const counts = (r: RankedTeam) => `${city(r.team.abbreviation, season)}: ${plural(r.team.favorableGames ?? 0, "game", "games")} more rested, ${r.team.unfavorableGames ?? 0} more tired.`
  return (
    <div className="fc-lede">
      <p className="fc-kicker">League · {season}</p>
      <div className="fc-finding"><strong>{signedNumber(top[0].value!)}</strong> net games with more rest</div>
      <h1>The friendliest schedule {when}: {names(top, season)}{tied(top)}. The toughest: {names(bottom, season)}{tied(bottom)}.</h1>
      <p className="fc-sub">{top.length === 1 ? counts(top[0]) : null}{top.length === 1 && bottom.length === 1 ? " " : null}{bottom.length === 1 ? counts(bottom[0]) : null}</p>
    </div>
  )
}

// ─── All 30 schedules ────────────────────────────────────────────

// Native :target can miss a row that arrives after the initial fragment navigation.
function watchRank(onChange: () => void) {
  window.addEventListener("hashchange", onChange)
  return () => window.removeEventListener("hashchange", onChange)
}

/** A bar's share of its half, after the room its own count takes, so the longest bar is not squeezed. */
const barWidth = (share: number) => `calc((100% - 3ch) * ${share.toFixed(4)})`

function ScheduleMap({ data, ranking, season, hasReport }: { data: ScheduleDisparityResponse; ranking: LeagueRanking; season: string; hasReport: boolean }) {
  const fragment = useSyncExternalStore(watchRank, () => window.location.hash, () => "")
  const zoom = (abbreviation: string) => () => { try { sessionStorage.setItem(ZOOM_KEY, abbreviation) } catch { /* storage off */ } }
  const games = ranking.unit === "games"
  const { league } = data
  const most = Math.max(1, ...ranking.rows.flatMap(row => [row.team.favorableGames ?? 0, row.team.unfavorableGames ?? 0]))
  const unsettled = data.provisional || league.projectedGames > 0 || (data.missingFixtureGames ?? 0) > 0
  return (
    <section className="fc-panel" aria-labelledby="map-h">
      <h2 id="map-h">All {ranking.rows.length} schedules, friendliest first</h2>
      <p>Each row is one team&apos;s season, one mark per game, with the vertical line at its next game. Net is games with more rest than the opponent minus games with less. Select a team to see its season.</p>
      <nav className="fc-contents" aria-label="League sections">
        {hasReport ? <>
          <a href="#lg">Travel and time zones</a>
          <a href="#ld-h">League load</a>
        </> : null}
        <a href="#so-far">Results</a>
      </nav>
      <ul className="fc-key fc-lkey">
        <li><i className="fc-kb fc-up" aria-hidden="true" />Above the line: more rest than the opponent</li>
        <li><i className="fc-kb fc-down" aria-hidden="true" />Below: less rest</li>
        <li><i className="fc-kb fc-eq" aria-hidden="true" />About even</li>
        <li><i className="fc-kb fc-todo" aria-hidden="true" />Outlined: not played yet</li>
        <li><i className="fc-kb fc-tall" aria-hidden="true" />Taller: a bigger gap</li>
        <li><i className="fc-kb fc-called" aria-hidden="true" />Colour: a rested home team with a gap of 3+, and its visitor</li>
      </ul>
      <p className="fc-lphone">On a screen this narrow a season of marks is too small to read, so each row shows two bars: games with less rest (outlined) and games with more (filled). Select a team for its season, game by game.</p>
      <div className="fc-terrain-head" aria-hidden="true"><span /><span>Team</span><span className="fc-th-strip"><span>Opening night</span><span>Last game</span></span><span className="fc-th-bars"><span>Less rest</span><span>More rest</span></span><span>Net</span></div>
      <ol className="fc-terrain">
        {ranking.rows.map((r) => {
          const t = r.team
          const rowId = `rank-${getTeamBranding(t.abbreviation, season).abbreviation}`
          const unit = games ? `games more rested, ${t.unfavorableGames} more tired, net` : "net rest days"
          return (
            <li key={t.teamId} id={rowId} data-current={fragment === `#${rowId}` || undefined}>
              <Link href={teamHref(t.abbreviation, season)} onClick={zoom(t.abbreviation)}>
                <span className="fc-rk">{r.rank ?? ""}</span>
                <span className="fc-ab"><TeamLogo abbreviation={t.abbreviation} season={season} />{getTeamBranding(t.abbreviation, season).abbreviation}</span>
                <span className="fc-vh">
                  , {fullName(t.abbreviation, season)}.{" "}
                  {r.value === null ? "Not measured yet." : games ? `${r.rank === 1 ? "Friendliest" : ordinal(r.rank!)}: ${t.favorableGames} ${unit}` : `${ordinal(r.rank!)}: ${unit}`}
                </span>
                {t.strip ? <OverviewSvg marks={decodeStrip(t.strip)} next={t.stripNext} /> : <svg viewBox="0 0 328 32" preserveAspectRatio="none" aria-hidden="true" focusable="false"><line className="t-mid" x1="0" y1="16" x2="328" y2="16" /></svg>}
                {games && t.favorableGames !== null && t.unfavorableGames !== null ? (
                  <span className="fc-tbars" aria-hidden="true">
                    <span>{t.unfavorableGames}<i style={{ width: barWidth(t.unfavorableGames / most) }} /></span>
                    <span><i style={{ width: barWidth(t.favorableGames / most) }} />{t.favorableGames}</span>
                  </span>
                ) : <span className="fc-tbars" aria-hidden="true" />}
                <span className="fc-netv">{r.value === null ? <MissingValue><span className="fc-vh">Not measured</span></MissingValue> : signedNumber(r.value)}</span>
                <span className="fc-vh">. View season for {city(t.abbreviation, season)}.</span>
              </Link>
            </li>
          )
        })}
      </ol>
      <p className="fc-note" style={{ marginTop: "0.5rem" }}>
        {games ? "Net is games as the more rested team minus games as the more tired one." : "No game in this season is measured yet, so net is the calendar's rest days: this team's days off minus its opponents', each capped at four."}
        {ranking.unmeasured ? ` "—" means not measured yet (${plural(ranking.unmeasured, "team", "teams")}).` : ""}
        {games ? ` ${num(league.measuredGames)} of ${num(data.scheduledGames)} games are compared.` : ""}
      </p>
      {unsettled ? (
        <p className="fc-callout" role="note">
          <b>Still changing.</b>{" "}
          {(data.missingFixtureGames ?? 0) > 0 ? `${plural(data.missingFixtureGames!, "fixture is", "fixtures are")} not on the schedule yet. ` : ""}
          {league.projectedGames > 0 ? `${num(league.projectedGames)} of ${num(league.measuredGames)} compared games are still to be played, so their rest gaps are projected from the schedule. ` : ""}
          The ranking can move as games are played{(data.missingFixtureGames ?? 0) > 0 ? " and the Cup schedule is set" : ""}.
        </p>
      ) : null}
      <details className="fc-more">
        <summary>Show this as a table</summary>
        <div className="fc-more-wide">
          <div className="fc-tbl-wrap" tabIndex={0} role="region" aria-label="Schedule table, scrolls sideways">
            <table className="fc-cmp fc-cmp-l">
              <caption className="fc-vh">Every team&apos;s schedule, {season}, friendliest first</caption>
              <thead><tr><th scope="col">Team</th><th scope="col">More rested</th><th scope="col">More tired</th><th scope="col">Net</th><th scope="col">Back-to-back edge</th></tr></thead>
              <tbody>
                {ranking.rows.map((r) => (
                  <tr key={r.team.teamId}>
                    <th scope="row">{fullName(r.team.abbreviation, season)}</th>
                    <td>{r.team.favorableGames ?? <MissingValue />}</td>
                    <td>{r.team.unfavorableGames ?? <MissingValue />}</td>
                    <td>{r.value === null ? <MissingValue /> : signedNumber(r.value)}</td>
                    <td>{signedNumber(r.team.backToBackEdge)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fc-note" style={{ marginTop: "0.5rem" }}>Back-to-back edge: the opponents&apos; back-to-backs against this team, minus this team&apos;s own.</p>
        </div>
      </details>
    </section>
  )
}

function NotRankable({ season }: { season: string }) {
  return (
    <section className="fc-panel" aria-labelledby="map-h">
      <h2 id="map-h">Why {season} is not ranked</h2>
      <p>Teams played different numbers of games before the season stopped. A team with more games has more chances at a rest edge, so their schedules can&apos;t be compared fairly, and this page does not rank them.</p>
    </section>
  )
}

// ─── Team by team ────────────────────────────────────────────────

const SORT_OPTIONS = SORT_COLUMNS.flatMap((c) => c.key === "team"
  ? [["team:asc", "Team, A to Z"], ["team:desc", "Team, Z to A"]]
  : [[`${c.key}:desc`, `${c.label}, most first`], [`${c.key}:asc`, `${c.label}, least first`]])

function RateCell({ x, base }: { x: { games: number; wins: number }; base: number | null }) {
  const pct = rateOf(x)
  if (pct === null) {
    return <><span className="sr-only">Too few games for a rate. </span><span className="fc-v fc-few">{x.games ? `${x.wins} of ${x.games}` : "No games"}</span></>
  }
  return (
    <span data-fc-rate="" data-fc-n={x.games}>
      <span className="fc-v">{of100(pct)}</span>
      <span className="fc-s">{x.wins} of {x.games}{base === null ? "" : ` · ${signedNumber(of100(pct) - of100(base))}`}</span>
    </span>
  )
}

function WorthValue({ worth }: { worth: number | null }) {
  if (worth === null) return <MissingValue />
  const shown = Number(worth.toFixed(1))
  return <span className="fc-wv">{shown === 0 ? <span className="fc-wt-none" /> : <Tri dir={shown > 0 ? "up" : "down"} />}{signedNumber(shown, 1)}</span>
}

function Cell({ col, row, base }: { col: SortKey; row: WorkloadRow; base: Bases }) {
  switch (col) {
    case "travel": return row.miles === null ? <MissingValue /> : <span className="fc-v">{num(row.miles)}</span>
    case "tz": return row.timeZones === null ? <MissingValue /> : <span className="fc-v">{row.timeZones}</span>
    case "worth": return <span className="fc-v"><WorthValue worth={row.worth} /></span>
    case "rah": return <RateCell x={row.restedHome} base={base?.home.pct ?? null} />
    case "tor": return <RateCell x={row.tiredRoad} base={base?.road.pct ?? null} />
    default: return null
  }
}

type Bases = ReturnType<typeof venueBaselines>

function WorkloadTable({ rows, season, selected, sort, onSort, linkFor, base }: {
  rows: readonly WorkloadRow[]
  season: string
  selected: string | null
  sort: { key: SortKey; dir: SortDir }
  onSort: (key: SortKey, dir: SortDir, focus: "button" | "select") => void
  linkFor: (abbreviation: string) => string
  base: Bases
}) {
  const named = rows.map(row => ({ ...row, name: fullName(row.abbreviation, season) }))
  const sorted = sortRows(named, sort.key, sort.dir)
  const shown = sort.key === "team" ? SORT_COLUMNS[1] : SORT_COLUMNS.find((c) => c.key === sort.key)!
  const label = SORT_COLUMNS.find((c) => c.key === sort.key)!.label
  const order = sort.dir === "asc" ? "ascending" : "descending"
  const cols = SORT_COLUMNS.slice(1)
  const next = (key: SortKey): SortDir => (key === sort.key ? (sort.dir === "asc" ? "desc" : "asc") : SORT_COLUMNS.find((c) => c.key === key)!.dir)
  return (
    <div className="fc-lgc">
      <div className="fc-lgbar">
        <label htmlFor="lg-sort">Sort by</label>
        <select id="lg-sort" value={`${sort.key}:${sort.dir}`} onChange={(e) => { const [k, d] = e.target.value.split(":"); onSort(k as SortKey, d as SortDir, "select") }}>
          {SORT_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <p className="fc-smallnote" role="note">
        Below {MIN_RATE_GAMES} games, the record shows wins and games only. Larger samples also show wins per 100.
        {sort.key === "rah" || sort.key === "tor" ? " Teams without a rate sort to the bottom." : null}
      </p>
      <div className="fc-lgt-wrap">
        <table className="fc-lgt">
          <caption className="fc-vh">Every team, {season}. Sorted by {label}, {order}.</caption>
          <thead>
            <tr>
              {SORT_COLUMNS.map((c) => (
                <th key={c.key} scope="col" className={c.key === "team" ? "fc-l" : undefined} aria-sort={c.key === sort.key ? order : undefined}>
                  <button type="button" className="fc-sortb" data-sort={c.key} onClick={() => onSort(c.key, next(c.key), "button")}>
                    <span>{c.label}</span>{c.unit ? <small>{c.unit}</small> : null}<i className="fc-arr" aria-hidden="true" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.abbreviation} className={r.abbreviation === selected ? "fc-sel" : undefined}>
                <th scope="row" className="fc-l">
                  <Link href={linkFor(r.abbreviation)} aria-current={r.abbreviation === selected ? "true" : undefined} scroll={false}>
                    <span className="fc-ab">{getTeamBranding(r.abbreviation, season).abbreviation}</span><span className="fc-nm">{r.name}</span>
                  </Link>
                </th>
                {cols.map((c) => <td key={c.key}><Cell col={c.key} row={r} base={base} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="fc-lg-listhead" aria-hidden="true"><span>Team</span><span>{shown.label}{shown.unit ? `, ${shown.unit}` : ""}</span></div>
      <ol className="fc-lg-list" aria-label={`Every team, sorted by ${label}`}>
        {sorted.map((r) => (
          <li key={r.abbreviation}>
            <Link href={linkFor(r.abbreviation)} aria-current={r.abbreviation === selected ? "true" : undefined} scroll={false}>
              <span className="fc-ab">{getTeamBranding(r.abbreviation, season).abbreviation}</span><span className="fc-nm">{r.name}</span>
              <span className="fc-val"><Cell col={shown.key} row={r} base={base} /></span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}

function IntervalBar({ x, base, label, visitor }: { x: { games: number; wins: number }; base: number; label: string; visitor: boolean }) {
  const ci = winRateInterval(x.wins, x.games)
  if (x.games < MIN_RATE_GAMES || !ci) return <p className="fc-ivl-few">{label}: too few games to read a rate ({x.games}). It needs at least {MIN_RATE_GAMES}.</p>
  const p = (x.wins / x.games) * 100
  const who = visitor ? "Any visitor" : "Any home team"
  return (
    <>
      <div className={`fc-ivl${visitor ? " fc-vis" : ""}`} role="img" aria-label={`${label}: ${of100(p)} of 100 in ${x.games} games, likely between ${of100(ci.lower)} and ${of100(ci.upper)}. ${who} wins ${of100(base)}.`}>
        <span className="fc-ivl-base" style={{ left: `${base}%` }}><b>{who} {of100(base)}</b></span>
        <span className="fc-ivl-ci" style={{ left: `${ci.lower}%`, width: `${ci.upper - ci.lower}%` }} />
        <span className="fc-ivl-pt" style={{ left: `${p}%` }} />
      </div>
      <div className="fc-ivl-ax" aria-hidden="true"><span>0</span><span>50</span><span>100</span></div>
    </>
  )
}

function Detail({ row, season, base, closeHref, basis }: { row: WorkloadRow; season: string; base: Bases; closeHref: string; basis: SeasonReportResponse["basis"] }) {
  const team = subject(getTeamBranding(row.abbreviation, season))
  const nm = city(row.abbreviation, season)
  const pct = (x: { games: number; wins: number }) => of100((x.wins / x.games) * 100)
  const so = basis === "schedule" ? "on the published schedule" : "so far"
  const lead = row.worth === null
    ? `${team.possessive} schedule is not measured yet, so travel, time zones and worth show "—".`
    : `${team.lead} ${team.have} ${num(row.miles ?? 0)} estimated miles of travel ${so}, ${plural(row.timeZones ?? 0, "road game", "road games")} across 2 or more time zones, and rest edges that add up to ${signedNumber(row.worth, 2)} wins.`
  const record = (x: { games: number; wins: number }, as: string, basePct: number | undefined, who: "home" | "visiting", any: string) => {
    if (x.games < MIN_RATE_GAMES) {
      return `As ${as}, ${team.object} ${team.have} played ${plural(x.games, "game", "games")}${x.games ? ` and won ${x.wins}` : ""}. That is too few to read a rate.`
    }
    const line = `As ${as}, ${team.object} ${team.have} won ${x.wins} of ${x.games} (${pct(x)} of 100).`
    if (basePct === undefined) return line
    return `${line} ${any} ${of100(basePct)} of 100. ${verdict(x, basePct, who)}.`
  }
  return (
    <article className="fc-lgd" id="detail" tabIndex={-1} aria-labelledby="detail-h">
      <h3 id="detail-h">{fullName(row.abbreviation, season)}</h3>
      <p>{lead}</p>
      {row.worth !== null ? (
        <>
          <h4>What the rest edges were worth</h4>
          <p>Each game adds the league-wide lift for its state: more rested, about even or more tired, at home or on the road. The total belongs to the calendar, not to how good the team is.</p>
          <div className="fc-tbl-wrap" tabIndex={0} role="region" aria-label={`How the worth adds up, ${nm}`}>
            <table className="fc-cmp fc-cmp-l">
              <caption className="fc-vh">How the worth adds up, {nm}. Each game adds its state&apos;s league-wide lift.</caption>
              <thead><tr><th scope="col">State</th><th scope="col">Games</th><th scope="col">Lift, per 100</th><th scope="col">Worth, wins</th></tr></thead>
              <tbody>
                {worthBreakdown(row.restStates).map((s) => (
                  <tr key={s.key}><th scope="row">{s.label}</th><td>{s.games}</td><td>{signedNumber(s.liftPp, 1)}</td><td>{signedNumber(s.wins, 2)}</td></tr>
                ))}
                <tr className="fc-tot"><th scope="row">All counted games</th><td>{row.pricedGames}</td><td><MissingValue><span className="fc-vh">Not measured</span></MissingValue></td><td>{signedNumber(row.worth, 2)}</td></tr>
              </tbody>
            </table>
          </div>
          <p className="fc-note" style={{ marginTop: "0.5rem" }}>Worth describes schedule differences, not wins the team gained and not a cause. It turns historical rest-group rates into win equivalents.</p>
        </>
      ) : null}
      <h4>Rested at home, tired on the road</h4>
      <p>{record(row.restedHome, "the more rested home team", base?.home.pct, "home", "Any home team wins")}</p>
      <p>{record(row.tiredRoad, "the tired visitor against a rested home team", base?.road.pct, "visiting", "Any visitor wins")}</p>
      {base && (row.restedHome.games >= MIN_RATE_GAMES || row.tiredRoad.games >= MIN_RATE_GAMES) ? (
        <details className="fc-more">
          <summary>Show the likely range</summary>
          <div>
            <p>A rate from a few games can be luck. The bar is the range the true rate likely sits in (95%). The dashed line is what any home team or visitor wins. If the bar crosses it, the team is about the same.</p>
            <IntervalBar x={row.restedHome} base={base.home.pct} label="Rested at home" visitor={false} />
            <IntervalBar x={row.tiredRoad} base={base.road.pct} label="Tired on the road" visitor />
          </div>
        </details>
      ) : null}
      <p className="fc-note" style={{ marginTop: "0.75rem" }}>These games came against different opponents and venues, so they do not isolate rest.</p>
      <p className="fc-lgd-links">
        <Link className="fc-btn" href={teamHref(row.abbreviation, season)}>View season for {nm}</Link>
        <Link className="fc-btn fc-btn-quiet" href={closeHref} scroll={false}>Close details</Link>
      </p>
    </article>
  )
}

function Workload({ report, season, base }: { report: SeasonReportResponse; season: string; base: Bases }) {
  const { params, update } = usePageQuery()
  const rows = useMemo(() => workloadRows(report.teams), [report.teams])
  const sort = sortState(params.get("sort"), params.get("dir"))
  const selected = params.get("team")?.toUpperCase() ?? null
  const row = rows.find((r) => r.abbreviation === selected) ?? null
  const box = useRef<HTMLDivElement>(null)
  const query = (extra: Record<string, string | null>, hash?: string) => {
    const q = new URLSearchParams(params)
    for (const [k, v] of Object.entries(extra)) { if (v === null) q.delete(k); else q.set(k, v) }
    const s = q.toString()
    return `/league${s ? `?${s}` : ""}${hash ? `#${hash}` : ""}`
  }
  const onSort = (key: SortKey, dir: SortDir, focus: "button" | "select") => {
    const plain = key === "team" && dir === "asc"
    update({ sort: plain ? null : key, dir: plain ? null : dir }, true)
    requestAnimationFrame(() => {
      const t = focus === "select" ? box.current?.querySelector<HTMLElement>("#lg-sort") : box.current?.querySelector<HTMLElement>(`[data-sort="${key}"]`)
      t?.focus()
    })
  }
  const played = report.basis === "played"
  const homeBase = base ? of100(base.home.pct) : null
  const roadBase = base ? of100(base.road.pct) : null
  return (
    <section className="fc-panel" aria-labelledby="lg-h" id="lg">
      <h2 id="lg-h">Travel, time zones and schedule worth, team by team</h2>
      <p>
        Each row is one team: estimated travel in miles, road games played across 2 or more time zones, and what its rest edges were worth in wins.
        The last two columns are the team&apos;s record as the more rested home team and as the tired visitor, each read against what any home team or visitor wins.
      </p>
      <p className="fc-note" style={{ marginTop: "0.5rem" }}>
        {played
          ? `${num(report.completedGames)} of ${num(report.scheduledGames)} games are counted: the ones played${report.seasonComplete ? "" : " so far"}, with both teams measured.${report.missingFatigueGames ? ` ${plural(report.missingFatigueGames, "played game is", "played games are")} not measured and left out.` : ""}`
          : "No game has been played yet, so travel, time zones and worth count the published schedule, and there are no records to show."}
      </p>
      <div ref={box}>
        <WorkloadTable rows={rows} season={season} selected={selected} sort={sort} onSort={onSort} base={base}
          linkFor={(a) => query({ team: a === selected ? null : a }, a === selected ? "lg-h" : "detail")} />
      </div>
      <p className="fc-note fc-lgnote">
        <b>Reading the columns.</b> Travel is estimated from arena locations. The time zone column counts road games after crossing at least two time zones. It measures the schedule, not a medical effect.
        Worth estimates wins from historical win rates. The gap between rested and tired home teams was {REST_SPAN_PP.toFixed(1)} percentage points, about {REST_SHARE_PERCENT}% of the {HOME_COURT_SPAN_PP.toFixed(1)}-point gap between home and visiting teams.
        {homeBase !== null ? ` Compare each rate with any home team (${homeBase} of 100) or any visitor (${roadBase} of 100).` : null} &quot;—&quot; means not measured.
      </p>
      <p className="fc-note fc-lgnote">This describes schedule differences. It does not predict results.</p>
      {row ? <Detail row={row} season={season} base={base} basis={report.basis} closeHref={query({ team: null }, "lg-h")} /> : (
        <p className="fc-note" style={{ marginTop: "0.75rem" }}>Pick a team in the table to see how its worth adds up and its rested-at-home record.</p>
      )}
    </section>
  )
}

// ─── Crowded days ────────────────────────────────────────────────

function CrowdedDays({ report, season }: { report: SeasonReportResponse; season: string }) {
  const days = calendarDays(report.days)
  if (!days.length) {
    return (
      <section className="fc-panel" aria-labelledby="ld-h">
        <h2 id="ld-h">League load, day by day</h2>
        <p>No {season} game has been played with both teams measured, so there is no load to show yet. It fills in a night at a time.</p>
      </section>
    )
  }
  const n = days.length, W = n * 4, BASEY = 40
  const peak = days.reduce((a, d) => (d.backToBacks > a.backToBacks ? d : a), days[0])
  const playDays = days.filter((d) => d.games > 0)
  const avg = Math.round(playDays.reduce((a, d) => a + d.backToBacks, 0) / playDays.length)
  const top = days.slice().sort((a, b) => b.backToBacks - a.backToBacks || b.games - a.games).slice(0, 5)
  const months = days.flatMap((d, i) => (i === 0 || d.date.endsWith("-01") ? [{ i, label: new Date(`${d.date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short" }) }] : []))
  const first = days[0].date, last = days[n - 1].date
  const so = report.seasonComplete ? "" : " so far"
  const label = `League load by day, ${dayLabel(first, false)} to ${dayLabel(last, false)}. A typical game day had ${avg} teams on a back-to-back. The busiest was ${dayLabel(peak.date)}, with ${peak.backToBacks} teams on a back-to-back across ${peak.games} games.`
  return (
    <section className="fc-panel" aria-labelledby="ld-h">
      <h2 id="ld-h">League load, day by day</h2>
      <p>
        On a typical game day{so}, {plural(avg, "team", "teams")} played the second night of a back-to-back. The heaviest day was {dayLabel(peak.date)}, with {peak.backToBacks} teams across {peak.games} games.
        {" "}Only games played with both teams measured count.
      </p>
      <figure className="fc-lstrip">
        <div className="fc-lkey" aria-hidden="true"><span><i className="fc-u" />Teams on a back-to-back</span><span><i className="fc-d" />Games played</span><span><i className="fc-o" />No games</span></div>
        <div className="fc-lplot" role="img" aria-label={label}>
          <svg viewBox={`0 0 ${W} 56`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <line className="t-mid" x1="0" y1={BASEY} x2={W} y2={BASEY} />
            {days.map((d, i) => {
              const x = i * 4 + 0.5
              if (d.games === 0) return <rect key={d.date} className="fc-l-off" x={x + 0.5} y={BASEY - 1} width="2" height="2" />
              const up = d.backToBacks * 3.2
              return (
                <g key={d.date}>
                  {up > 0 ? <rect className={d === peak ? "fc-l-peak" : "fc-l-up"} x={x} y={BASEY - up} width="3" height={up} /> : null}
                  <rect className="fc-l-dn" x={x} y={BASEY + 1} width="3" height={d.games * 1.1} />
                </g>
              )
            })}
          </svg>
        </div>
        <div className="fc-lmon" aria-hidden="true">
          {months.filter(({ i }) => i / n < 0.78).map(({ i, label: m }) => <span key={i} style={{ left: `${(i / n) * 100}%` }}>{m}</span>)}
          <span className="fc-lnow">{dayLabel(last, false)}</span>
        </div>
      </figure>
      <details className="fc-more">
        <summary>The five heaviest days</summary>
        <div className="fc-more-wide">
          <div className="fc-tbl-wrap" tabIndex={0} role="region" aria-label="Five heaviest days, scrolls sideways">
            <table className="fc-cmp fc-cmp-l">
              <thead><tr><th scope="col">Day</th><th scope="col">Games</th><th scope="col">Teams on a back-to-back</th></tr></thead>
              <tbody>{top.map((d) => <tr key={d.date}><th scope="row">{dayLabel(d.date)}</th><td>{d.games}</td><td>{d.backToBacks}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      </details>
    </section>
  )
}

// ─── The season so far ───────────────────────────────────────────

function SoFar({ season, report, held, publication, retryPublication, previousPublished, reportError, retryReport, retrying }: {
  season: string
  report: SeasonReportResponse | undefined
  held: boolean
  publication: "ok" | "error" | "loading"
  retryPublication: () => void
  previousPublished: string | null
  reportError: unknown
  retryReport: () => void
  retrying: boolean
}) {
  const note = ABNORMAL_SEASON_NOTES[season]
  let body: ReactNode
  if (held && publication === "error") {
    body = (
      <MessageCard tone="error" title="We couldn't check which seasons are published"
        body="The season so far stays hidden until its results are confirmed as published."
        action={<button type="button" className="fc-btn" onClick={retryPublication}>Check again</button>} />
    )
  } else if (held) {
    body = (
      <div data-testid="league-awaiting">
        <p>{season} results are not published yet. The season so far, and travel, time zones and worth team by team, appear once the first games are final and measured.</p>
        {previousPublished ? <p><Link className="fc-textlink" href={leagueHref(previousPublished, "so-far")}>See the {previousPublished} season so far</Link></p> : null}
      </div>
    )
  } else if (reportError && !report) {
    body = (
      <MessageCard tone="error" title="The season so far did not load" body={errMsg(reportError)}
        action={<button type="button" className="fc-btn" aria-disabled={retrying} onClick={() => { if (!retrying) retryReport() }}>{retrying ? "Trying again…" : "Try again"}</button>} />
    )
  } else if (!report) {
    body = (
      <div className="fc-skel fc-skel-card" role="status">
        <span className="sr-only">Loading the season so far</span>
      </div>
    )
  } else if (!report.completedGames || report.basis === "schedule") {
    body = <p>No {season} game has been played yet, so there is nothing to compare with home court. This fills in once the season is under way.</p>
  } else {
    const { overall: o, homeRate: h } = report
    const so = report.seasonComplete ? "were played" : "have been played so far"
    const ci = o.games >= MIN_RATE_GAMES ? o.interval : null
    const word = !ci ? null : ci.lower > h.winPct ? "Clearly more than any home team" : ci.upper < h.winPct ? "Clearly fewer than any home team" : "About the same as any home team"
    body = (
      <>
        <p>
          In {season}, {num(report.completedGames)} games with both teams measured {so}.{" "}
          {o.games ? <>Home teams with more rest won <span data-fc-rate="" data-fc-n={o.games}>{of100(o.winPct)} of 100 ({num(o.restedTeamWins)} of {num(o.games)})</span>. </> : "No home team has had more rest yet. "}
          {h.games ? <>Any home team won <span data-fc-rate="" data-fc-n={h.games}>{of100(h.winPct)} of 100 ({num(h.homeWins)} of {num(h.games)})</span>.</> : null}
        </p>
        {o.games && h.games ? (
          <OfBars rows={[
            { rate: { label: "Home teams with more rest", pct: o.winPct, n: o.games }, tone: "rest" },
            { rate: { label: "Any home team", pct: h.winPct, n: h.games }, tone: "base" },
          ]} />
        ) : null}
        <p className="fc-note" style={{ marginTop: "0.5rem" }}>
          {word ? `${word}.` : "Too few games to read yet."}
          {report.missingFatigueGames ? ` ${plural(report.missingFatigueGames, "final game is", "final games are")} not measured and left out.` : ""}
          {" "}Wins also follow who the opponent was, so this shows what happened, not what caused it.
        </p>
        {ci ? (
          <details className="fc-more">
            <summary>Show the likely range</summary>
            <div><p>With {num(o.games)} games the rested rate could plausibly be anywhere from {of100(ci.lower)} to {of100(ci.upper)} of 100 (a 95% interval){ci.lower <= h.winPct && h.winPct <= ci.upper ? ", which still includes the home-court rate" : ""}.</p></div>
          </details>
        ) : null}
      </>
    )
  }
  return (
    <section aria-labelledby="sf-h" id="so-far" tabIndex={-1} className="fc-panel fc-sofar">
      <h2 id="sf-h">The season so far, against home court</h2>
      {note ? (
        <aside className="fc-callout" data-testid="abnormal-season-note">
          <b>{note.label.charAt(0) + note.label.slice(1).toLowerCase()}.</b> {note.note}
        </aside>
      ) : null}
      <div style={{ marginTop: "0.5rem" }}>{body}</div>
      <p><Link className="fc-textlink" href={tabHref("history")}>What every season on record says</Link></p>
    </section>
  )
}

// ─── The screen ──────────────────────────────────────────────────

/**
 * League (ADR 0017): `/league?season=`. `/schedule` redirects here, and `/season` to `#so-far`,
 * both keeping `season`. Every team's schedule ranked friendliest first, then travel, time zones,
 * worth and two records per team, the crowded days, and the season so far read against home
 * court. A season whose results are not published shows its schedules but holds every figure read
 * from a result, as the Season Report did (D-171).
 */
export function LeagueScreen() {
  const url = useSeasonUrl(LATEST_SEASON, SEASONS)
  const publication = useSWR<SeasonReportPublication>("/api/season-report-publication", apiFetcher, swr)
  const pick = leagueSeason({
    urlSeason: url.season, explicit: url.explicit, latest: LATEST_SEASON,
    published: publication.data?.seasons, publicationError: Boolean(publication.error),
  })
  const waiting = !url.explicit && !publication.data && !publication.error
  const season = pick.season
  const rankable = RANKABLE.has(season)
  const current = season === LATEST_SEASON

  const disparity = useSWR<ScheduleDisparityResponse>(!waiting && rankable ? `/api/schedule-disparity?season=${encodeURIComponent(season)}` : null, apiFetcher, swr)
  const reportSwr = useSWR<SeasonReportResponse>(!waiting && !pick.held ? `/api/season-report?season=${encodeURIComponent(season)}` : null, apiFetcher, swr)
  const { data: analysis } = useSWR<AnalysisResponse>("/api/analysis", apiFetcher, swr)
  const base = venueBaselines(analysis)
  const ranking = useMemo(() => (disparity.data?.season === season ? leagueRanking(disparity.data.teams) : null), [disparity.data, season])
  const report = reportSwr.data?.season === season && !pick.held ? reportSwr.data : undefined

  // Resolve each fragment once, even when the two requests settle in different orders.
  const fragment = useSyncExternalStore(watchRank, () => window.location.hash, () => "")
  const ready = fragment.startsWith("#rank-")
    ? !waiting && rankable && Boolean(ranking)
    : Boolean(report) || pick.held || Boolean(reportSwr.error) || !waiting && !rankable
  useHashTarget(ready, season)

  const picker = <SeasonPicker season={season} onSeason={url.setSeason} />
  const notes = (
    <>
      {url.fallbackNote ? <p role="status" className="fc-callout">{url.fallbackNote.replace(`Showing ${url.season}.`, `Showing ${season}.`)}</p> : null}
      {pick.fellBack ? <p role="status" className="fc-callout">Showing {season}. {LATEST_SEASON} results are awaiting publication.</p> : null}
    </>
  )

  let top: ReactNode
  if (waiting) {
    top = (
      <div className="fc-lede" aria-busy="true">
        <p className="fc-kicker">League</p>
        <div className="fc-finding fc-wait" aria-hidden="true"><strong>&nbsp;</strong>&nbsp;</div>
        <h1>Loading the league</h1>
        <p className="fc-sub">Checking which seasons are published.</p>
      </div>
    )
  } else if (!rankable) {
    top = (
      <div className="fc-lede">
        <h1>{season} can&apos;t be ranked.</h1>
        <p className="fc-sub">Teams played different numbers of games, so their schedules can&apos;t be compared fairly. The season so far is below.</p>
      </div>
    )
  } else if (disparity.error && !disparity.data) {
    top = (
      <>
        <div className="fc-lede"><h1>We couldn&apos;t load the {season} schedules.</h1></div>
        <div style={{ marginTop: "1rem" }}>
          <MessageCard tone="error" title="The schedules did not load" body={errMsg(disparity.error)}
            action={<button className="fc-btn" type="button" onClick={() => void disparity.mutate()}>Try again</button>} />
        </div>
      </>
    )
  } else if (!ranking || !disparity.data) {
    top = (
      <>
        <div className="fc-lede" aria-busy="true">
          <p className="fc-kicker">League · {season}</p>
          <div className="fc-finding fc-wait" aria-hidden="true"><strong>&nbsp;</strong>&nbsp;</div>
          <h1>Loading the {season} schedules</h1>
          <p className="fc-sub">Every team&apos;s season, friendliest first.</p>
        </div>
      </>
    )
  } else {
    top = <Headline ranking={ranking} season={season} current={current && disparity.data.provisional} />
  }

  const still = disparity.data?.season === season && disparity.data.provisional
  return (
    <div className="fc-night fc-league">
      {top}
      {!waiting ? (
        <div className="fc-metarow">
          <span>{season} season{still ? ", still being played" : report?.seasonComplete ? ", complete" : ""}</span>
          <HowThisWorks />
        </div>
      ) : <div className="fc-metarow" aria-hidden="true">&nbsp;</div>}
      {notes}
      {picker}
      {/* The placeholder sits where the schedules will, so the season picker above it stays put. */}
      {waiting || (rankable && !(disparity.error && !disparity.data) && (!ranking || !disparity.data)) ? <div className="fc-skel fc-skel-strip fc-skel-tall" aria-hidden="true" /> : null}
      {!waiting && rankable && ranking && disparity.data ? <ScheduleMap data={disparity.data} ranking={ranking} season={season} hasReport={Boolean(report)} /> : null}
      {!waiting && !rankable ? <NotRankable season={season} /> : null}
      {!waiting && report ? <Workload report={report} season={season} base={base} /> : null}
      {!waiting && report ? <CrowdedDays report={report} season={season} /> : null}
      {!waiting ? (
        <SoFar season={season} report={report} held={pick.held}
          publication={publication.error ? "error" : publication.data ? "ok" : "loading"}
          retryPublication={() => void publication.mutate().catch(() => undefined)}
          previousPublished={pick.previousPublished}
          reportError={reportSwr.error} retryReport={() => void reportSwr.mutate().catch(() => undefined)} retrying={reportSwr.isValidating} />
      ) : null}
      {rankable ? <p className="fc-note" style={{ marginTop: "1.5rem" }}><Link className="fc-textlink" href={leagueHref("2019-20")}>Why 2019-20 is not ranked</Link></p> : null}
      <p className="fc-topic-link"><Link className="fc-textlink" href="/behind-the-data/schedule-edge">How a schedule is measured</Link></p>
    </div>
  )
}
