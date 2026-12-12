"use client"

/**
 * Shooting by rest (ADR 0017, change 9; D-165, D-167, D-173): every player's career shooting with
 * 2+ days off against no rest, filtered and sorted from the URL, and one page per player at
 * `/shooting?player=<id>`. The figures are `@/lib/shooting`'s; this file only lays them out.
 */
import Link from "next/link"
import { useMemo, useState, type FormEvent, type ReactNode } from "react"
import useSWR from "swr"

import { MissingValue } from "@/components/nights/game-parts"
import { LuckHistogram, SeasonStrip, StripKey, type StripItem } from "@/components/studies/charts"
import { MessageCard } from "@/components/ui/message-card"
import { usePageQuery } from "@/hooks/useSeasonUrl"
import { errMsg } from "@/lib/fetcher"
import type { PlayerRestPayload } from "@/lib/player-rest"
import {
  CAREER_READ, careerZ, currentSeason, filterParams, findPlayer, indexShooting, isFiltered, leagueSeasons, MIN_GROUP_SHOTS,
  PAGE_SIZE, pct, POS_LABEL, SAME_POINTS, readFilters, runFilters, SEASON_READ, seasonCounts, seasonItems, shootingPlayers, signed, SORT_LABEL,
  span, teamCodes, THIN_SHOTS, VOLUME_LABEL, zBins, type CurrentSeason, type ListFilters, type ShootingIndex, type ShootingPlayer,
} from "@/lib/shooting"
import { defaultNbaSeason } from "@/lib/nba-season"
import { getTeamBranding } from "@/lib/team-history"

const DATA_URL = "/api/player-rest"
const num = (n: number) => n.toLocaleString("en-US")
const CAVEAT = "This shows what happened, not what caused it."

async function payloadFetcher(url: string): Promise<PlayerRestPayload> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Could not load the player figures (${res.status})`)
  return (await res.json()) as PlayerRestPayload
}

export function shootingPlayerHref(id: string): string {
  return `/shooting?player=${encodeURIComponent(id)}`
}

/** A rate with its count, or "—" when the group has too few shots to read. */
function Rate({ value, shots }: { value: number | null; shots: number }) {
  return value === null
    ? <><MissingValue /><small>{num(shots)} shots</small></>
    : <><b data-fc-rate="" data-fc-n={shots}>{pct(value)}</b><small>{num(shots)} shots</small></>
}

function Diff({ gap }: { gap: number | null }) {
  return gap === null ? <MissingValue /> : <b>{signed(gap)}</b>
}

const EfgDetails = () => (
  <details className="fc-more">
    <summary>What is shooting value (eFG%)?</summary>
    <div>
      <p>It is the share of shots that went in, with a made three counted as one and a half made shots, because a three is worth three points and a two is worth two.</p>
      <p className="fc-eq"><span className="fc-nb">eFG% =</span> <span className="fc-nb">(made shots</span> <span className="fc-nb">+ 0.5 × made threes)</span> <span className="fc-nb">÷ shots taken</span></p>
      <p>Example: 4 makes in 10 shots, two of them threes. <span className="fc-nb">(4 + 0.5 × 2) ÷ 10</span> <span className="fc-nb">= 50%</span>. &quot;No rest&quot; means the player&apos;s team played the night before. &quot;2+ days off&quot; means at least two days since its last game. The difference is the 2+ days figure minus the no-rest figure, in points of eFG%.</p>
    </div>
  </details>
)

function teamLabel(code: string): string {
  const city = getTeamBranding(code, defaultNbaSeason())?.city
  return city ? `${code} · ${city}` : code
}

/** "2016-17 to 2025-26" with each season kept whole on a line. */
function Seasons({ first, last }: { first: number; last: number }) {
  const [a, b] = span(first, last).split(" to ")
  return b ? <><span className="fc-nb">{a}</span> to <span className="fc-nb">{b}</span></> : <span className="fc-nb">{a}</span>
}

/** Said when the latest daily refresh could not be confirmed; the figures shown are the last verified ones. */
function RefreshNote({ index }: { index: ShootingIndex }) {
  return index.refresh?.status === "failed"
    ? <p className="fc-callout" role="status">Some season data could not be refreshed. Showing the last verified figures.</p>
    : null
}

function SourceNote({ league, current }: { league: readonly { season: string }[]; current: CurrentSeason | null }) {
  if (!league.length) return null
  return (
    <p className="fc-note fc-src">
      Careers: every published player season, <span className="fc-nb">{league[0].season}</span> to <span className="fc-nb">{league.at(-1)!.season}</span>.
      {current ? <> <span className="fc-nb">{current.season}</span> so far: {num(current.games)} {current.games === 1 ? "game" : "games"}{current.through ? <> through <span className="fc-nb">{current.through}</span></> : null}, {num(current.players)} {current.players === 1 ? "player" : "players"}.</> : null}
    </p>
  )
}

// ─── The list ────────────────────────────────────────────────────────

function FilterForm({ f, codes, onApply }: { f: ListFilters; codes: readonly string[]; onApply: (next: ListFilters) => void }) {
  const [draft, setDraft] = useState(f)
  const submit = (e: FormEvent) => { e.preventDefault(); onApply({ ...draft, q: draft.q.trim(), n: PAGE_SIZE }) }
  return (
    <form className="fc-fform" onSubmit={submit} aria-label="Filter and sort players" role="search">
      <label htmlFor="f-q">Find a player or team
        <input id="f-q" name="q" type="search" value={draft.q} placeholder="Name or team code" autoComplete="off"
          onChange={(e) => setDraft({ ...draft, q: e.target.value })} />
      </label>
      <label htmlFor="f-team">Team
        <select id="f-team" name="team" value={draft.team} onChange={(e) => setDraft({ ...draft, team: e.target.value })}>
          <option value="">All teams</option>
          {codes.map((c) => <option key={c} value={c}>{teamLabel(c)}</option>)}
        </select>
      </label>
      <label htmlFor="f-pos">Position
        <select id="f-pos" name="pos" value={draft.pos} onChange={(e) => setDraft({ ...draft, pos: e.target.value as ListFilters["pos"] })}>
          <option value="">All positions</option>
          {(Object.keys(POS_LABEL) as (keyof typeof POS_LABEL)[]).map((k) => <option key={k} value={k}>{POS_LABEL[k]}</option>)}
        </select>
      </label>
      <label htmlFor="f-vol">Shots
        <select id="f-vol" name="vol" value={draft.vol} onChange={(e) => setDraft({ ...draft, vol: e.target.value as ListFilters["vol"] })}>
          {(Object.keys(VOLUME_LABEL) as ListFilters["vol"][]).map((k) => <option key={k} value={k}>{VOLUME_LABEL[k]}</option>)}
        </select>
      </label>
      <label htmlFor="f-sort">Sort by
        <select id="f-sort" name="sort" value={draft.sort} onChange={(e) => setDraft({ ...draft, sort: e.target.value as ListFilters["sort"] })}>
          {(Object.keys(SORT_LABEL) as ListFilters["sort"][]).map((k) => <option key={k} value={k}>{SORT_LABEL[k]}</option>)}
        </select>
      </label>
      <div className="fc-fact">
        <button className="fc-btn" type="submit">Apply</button>
        {isFiltered(f) ? <Link className="fc-textlink" href="/shooting#sh-h">Clear all</Link> : null}
      </div>
    </form>
  )
}

function listHref(f: ListFilters, over: Partial<ListFilters> = {}, hash = ""): string {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(filterParams({ ...f, ...over }))) if (v !== null) params.set(k, v)
  const q = params.toString()
  return `/shooting${q ? `?${q}` : ""}${hash}`
}

function PlayerRow({ p, anchor }: { p: ShootingPlayer; anchor?: string }) {
  const thin = p.kind === "thin"
  const w = p.gap === null ? 0 : Math.min(50, (Math.abs(p.gap) / 12) * 50)
  return (
    <li id={anchor} className={thin ? "fc-thin" : undefined} data-testid="player-row">
      <span className="fc-pnm">
        <Link href={shootingPlayerHref(p.id)}>{p.name}</Link>
        <small>{p.team}{p.pos ? ` · ${p.pos}` : ""} · <Seasons first={p.firstYear} last={p.lastYear} />{thin ? " · small sample" : ""}</small>
      </span>
      <span className="fc-pc" data-l="No rest"><Rate value={p.noRestEfg} shots={p.noRestFga} /></span>
      <span className="fc-pc" data-l="2+ days off"><Rate value={p.restedEfg} shots={p.restedFga} /></span>
      <span className="fc-pc" data-l="Difference, points">
        <Diff gap={p.gap} /><small>{CAREER_READ[p.kind]}</small>
        {p.gap === null ? null : <span className="fc-diffbar" aria-hidden="true"><i className={p.gap > 0 ? "up" : "down"} style={{ width: `${w}%` }} /></span>}
      </span>
    </li>
  )
}

function CurrentNote({ current }: { current: CurrentSeason | null }) {
  if (!current || current.bothGroups > 0) return null
  return (
    <p className="fc-notice">
      <span className="fc-nb">{current.season}</span> is not in these career figures yet. After {num(current.games)} {current.games === 1 ? "game" : "games"}, no player has {MIN_GROUP_SHOTS} shots in both rest groups, so every difference for that season shows <MissingValue />.
    </p>
  )
}

function ListPage({ index, players, params, update }: {
  index: ShootingIndex
  players: ShootingPlayer[]
  params: URLSearchParams
  update: (values: Record<string, string | null>) => void
}) {
  const codes = useMemo(() => teamCodes(players), [players])
  const f = readFilters(params, codes)
  const rows = useMemo(() => runFilters(players, f, index.estimateShots), [players, f.q, f.team, f.pos, f.vol, f.sort, index.estimateShots]) // eslint-disable-line react-hooks/exhaustive-deps
  const shown = rows.slice(0, f.n)
  const rest = rows.length - shown.length
  const current = useMemo(() => currentSeason(index), [index])
  const league = useMemo(() => leagueSeasons(index), [index])
  const zs = useMemo(() => careerZ(players), [players])
  const bins = useMemo(() => zBins(zs), [zs])
  const eligible = zs.length
  const pooled = index.careerPooled
  const poolMean = index.careerPoolMean
  const firstSeason = league[0]?.season ?? "1996-97"
  const apply = (next: ListFilters) => update({ ...filterParams(next), player: null })

  const lo = league.reduce((a, b) => (b.mean < a.mean ? b : a), league[0])
  const hi = league.reduce((a, b) => (b.mean > a.mean ? b : a), league[0])
  const showCurrent = current !== null && current.bothGroups === 0
  const stripItems: StripItem[] = league.map((s) => ({ label: s.season, v: s.mean, kind: s.mean > SAME_POINTS ? "up" : s.mean < -SAME_POINTS ? "down" : "flat" }))
  if (showCurrent) stripItems.push({ label: current.season, v: null, kind: "none" })

  return (
    <div className="fc-night fc-shooting">
      <div className="fc-lede">
        <p className="fc-kicker">Studies · Shooting by rest</p>
        <h1>{pooled ? "No player stands out from luck." : "Shooting with and without rest, player by player."}</h1>
        <p className="fc-sub">
          Each player&apos;s shooting with 2+ days off minus on no rest, careers since <span className="fc-nb">{firstSeason}</span>.
          {showCurrent ? <> <span className="fc-nb">{current.season}</span> is not in them yet.</> : null}
        </p>
      </div>
      <RefreshNote index={index} />

      {eligible > 0 ? (
        <div className="fc-hero">
          <LuckHistogram observed={bins.observed} expected={bins.expected}
            label={`Histogram of ${num(eligible)} players' rest gaps, each measured in its own margins of error, under the bell curve that luck alone would give. ${bins.beyond} players are beyond two margins; luck alone would put about ${Math.round(bins.luck)} there.`} />
          <p className="fc-k"><span><i className="w-grey" />players</span><span><i className="w-ink fc-k-line" />what luck alone gives</span></p>
          <div className="fc-stat3">
            <div><b>{num(eligible)}</b><span>players with <span className="fc-nb">{index.estimateShots}+ shots</span> in each group</span></div>
            <div><b>{poolMean === null ? "—" : signed(poolMean)}</b><span>average gap, points of shooting %</span></div>
            <div><b>{bins.beyond}</b><span>beyond two margins of error; luck gives about {Math.round(bins.luck)}</span></div>
          </div>
        </div>
      ) : null}

      <details className="fc-more">
        <summary>How a career estimate works</summary>
        <div>
          <p>A player&apos;s raw career gap is partly luck, so we pull it toward the average of players with <span className="fc-nb">{index.estimateShots}+ shots</span> in each group. How far it moves depends on how much real difference between players the data shows.{" "}
            {pooled && poolMean !== null
              ? <>Here it shows none: the pull is complete, and all {num(eligible)} players with enough shots get the same {signed(poolMean, 2)}. That does not say rest affects everyone equally. It says these shots cannot tell players apart.</>
              : <>Each player&apos;s estimate sits between their own gap and the average.</>}
            {" "}A player with fewer than {index.estimateShots} shots in either group has no estimate.</p>
          <p>No rest means a game the night after another game.</p>
        </div>
      </details>

      <section className="fc-panel" aria-labelledby="sh-h">
        <h2 id="sh-h">Player by player</h2>
        <FilterForm key={JSON.stringify(f)} f={f} codes={codes} onApply={apply} />
        <p className="fc-count" role="status">{num(rows.length)} of {num(players.length)} players. Showing {num(shown.length)}.</p>
        <CurrentNote current={current} />
        {f.sort === "best" || f.sort === "worst"
          ? <p className="fc-notice">A raw gap is partly luck. Players with enough shots to judge come first; those with too few follow, and players with fewer than {MIN_GROUP_SHOTS} shots in a group are left out.</p>
          : null}
        {shown.length ? (
          <ul className="fc-players" id="list">
            <li className="fc-phdr" aria-hidden="true"><span>Player</span><span>No rest, eFG%</span><span>2+ days off, eFG%</span><span>Difference, points</span></li>
            {shown.map((p, k) => <PlayerRow key={p.id} p={p} anchor={k === f.n - PAGE_SIZE && k > 0 ? `r${k}` : undefined} />)}
          </ul>
        ) : (
          <p className="fc-notice">
            No player matches{f.q ? <> &quot;{f.q}&quot;</> : " those filters"}. Try a last name or a team code such as BOS{f.vol === "q" ? ", or widen the shots filter to everyone" : ""}.{" "}
            <Link className="fc-textlink" href="/shooting#sh-h">Clear all filters</Link>
          </p>
        )}
        {rest > 0 ? (
          <div className="fc-showmore">
            <Link className="fc-btn" href={listHref(f, { n: f.n + PAGE_SIZE }, `#r${f.n}`)} scroll={false}>Show {Math.min(PAGE_SIZE, rest)} more</Link>
            <span className="fc-count">{num(rest)} not shown yet</span>
          </div>
        ) : null}
        <details className="fc-more">
          <summary>How to read the list</summary>
          <div>
            <p>Figures are percentages; the difference is 2+ days off minus no rest, in percentage points, over the whole career. &quot;Better&quot; or &quot;worse&quot; appears only when the gap is more than twice the player&apos;s own margin of error; otherwise it says &quot;can&apos;t tell&quot;. Qualified means <span className="fc-nb">{THIN_SHOTS}+ shots</span> in each rest group; {index.estimateShots}+ matches the career estimate; everyone includes small samples. Team is where the player appeared in their latest season. Position is as recorded on the roster, and some players have none.</p>
            <p>Fewer than {THIN_SHOTS} shots in either group is greyed out and marked &quot;small sample&quot;. Fewer than {MIN_GROUP_SHOTS} shots in a group is too few to read: its figure and the difference show a dash, and the player is left out of best and worst sorting.</p>
          </div>
        </details>
        <p className="fc-caveat">{CAVEAT}</p>
        <EfgDetails />
        <SourceNote league={league} current={current} />
      </section>

      {league.length ? (
        <section className="fc-panel" aria-labelledby="sh-s">
          <h2 id="sh-s">Across seasons</h2>
          <p>The average of all qualified players (<span className="fc-nb">{THIN_SHOTS}+ shots</span> in both groups) stays small: season by season it sits between {signed(lo.mean)} points (<span className="fc-nb">{lo.season}</span>) and {signed(hi.mean)} (<span className="fc-nb">{hi.season}</span>).</p>
          <SeasonStrip items={stripItems} min={-2} max={2} ticks={[-2, 0, 2]} fmt={(t) => signed(t, 0)} now={stripItems.length - 1}
            label={`League average difference, rested minus no rest, one mark per season from ${stripItems[0].label} to ${stripItems[stripItems.length - 1].label}. Every season is between ${signed(lo.mean)} and ${signed(hi.mean)} points.${showCurrent ? ` ${current.season} is not measured yet.` : ""}`} />
          <StripKey up="Better with rest" down="Worse with rest" flat="About the same (within 0.5)" items={stripItems} />
          <p className="fc-xnote">Average of each player&apos;s rested-minus-no-rest difference, <span className="fc-nb">{league[0].season}</span> to <span className="fc-nb">{league.at(-1)!.season}</span>, {league.at(-1)!.players} players in <span className="fc-nb">{league.at(-1)!.season}</span>. Marks within 0.5 of the line count as about the same.</p>
        </section>
      ) : null}

      <p className="fc-link-row">
        <Link className="fc-textlink" href="/studies">Back to all studies</Link>
        <Link className="fc-textlink" href="/behind-the-data/player-shooting">How shooting by rest is measured</Link>
      </p>
    </div>
  )
}

// ─── One player ──────────────────────────────────────────────────────

function EstimateBlock({ p, index }: { p: ShootingPlayer; index: ShootingIndex }) {
  const need = index.estimateShots
  return (
    <details className="fc-more">
      <summary>How a career estimate works</summary>
      <div>
        {p.estimate === null || p.storedDelta === null || p.storedSe === null ? (
          <p>{p.name} has too few shots for one. A career estimate needs {need} in each group; the data has {num(p.noRestFga)} with no rest and {num(p.restedFga)} with 2+ days off.</p>
        ) : index.careerPooled ? (
          <>
            <p>The data can&apos;t tell {p.name} apart from the average of {signed(p.estimate, 2)} for players with <span className="fc-nb">{need}+ shots</span> in each group, so that is the career estimate: every such player gets the same figure.</p>
            <p>The raw career gap is {signed(p.storedDelta)} points, give or take {p.storedSe.toFixed(2)} (one standard error). A raw gap is partly luck, which is why it is pulled toward the average.</p>
          </>
        ) : (
          <p>The career estimate is {signed(p.estimate, 2)}: the raw gap of {signed(p.storedDelta)} points, give or take {p.storedSe.toFixed(2)}, pulled toward the average of players with <span className="fc-nb">{need}+ shots</span> in each group.</p>
        )}
      </div>
    </details>
  )
}

function PlayerPage({ index, players, value }: { index: ShootingIndex; players: ShootingPlayer[]; value: string }) {
  const found = findPlayer(index, value)
  const back = <Link className="fc-textlink" href="/shooting">All players</Link>
  if (found.kind === "missing") {
    return (
      <div className="fc-night fc-shooting">
        <div className="fc-lede">
        <p className="fc-kicker">Studies · Shooting by rest</p>
          <h1>We have no player {value.startsWith("nba:") || value.startsWith("espn:") ? "with that id" : <>named {value}</>}.</h1>
          <p className="fc-sub">The list covers all {num(players.length)} players with shots in a rest group since 1996-97. Check the spelling, or search by part of a name.</p>
        </div>
        <p className="fc-link-row">
          <Link className="fc-btn" href={`/shooting?q=${encodeURIComponent(value)}#sh-h`}>Search for &quot;{value}&quot;</Link>
          {back}
        </p>
      </div>
    )
  }
  if (found.kind === "ambiguous") {
    const options = found.players.map((i) => players.find((p) => p.player === i)).filter((p): p is ShootingPlayer => Boolean(p))
    return (
      <div className="fc-night fc-shooting">
        <div className="fc-lede">
        <p className="fc-kicker">Studies · Shooting by rest</p>
          <h1>{options.length} players are named {found.name}.</h1>
          <p className="fc-sub">Pick one by team and seasons.</p>
        </div>
        <ul className="fc-pickone">
          {options.map((p) => <li key={p.id}><Link className="fc-textlink" href={shootingPlayerHref(p.id)}>{p.name}, {p.team}, <Seasons first={p.firstYear} last={p.lastYear} /></Link></li>)}
        </ul>
        <p className="fc-link-row">{back}</p>
      </div>
    )
  }

  const p = players.find((x) => x.player === found.player)
  const items = seasonItems(index, found.player)
  const name = index.names[found.player]
  const counts = seasonCounts(items)
  const latest = items.at(-1)!
  const current = currentSeason(index)
  const latestIsCurrent = current !== null && latest.season === current.season
  const max = Math.max(5, Math.ceil(Math.max(...items.map((i) => (i.gap === null ? 0 : Math.abs(i.gap)))) / 5) * 5)
  const h1 = counts.counted
    ? `${name} shot higher with 2+ days off in ${counts.higher} of ${counts.counted} season${counts.counted === 1 ? "" : "s"} and lower in ${counts.lower}${counts.level ? `, level in ${counts.level}` : ""}. A single season is a small sample, so read each one loosely.`
    : `${name} has no season with enough shots in both groups.`
  const stripItems = items.map((i) => ({ label: i.season, v: i.gap, kind: i.kind }))
  const allShots = items.reduce((a, i) => a + i.noRestFga + i.restedFga, 0)

  return (
    <div className="fc-night fc-shooting">
      <div className="fc-lede">
        <p className="fc-kicker">Studies · Shooting by rest</p>
        <h1>{p && p.gap !== null ? <>{name}’s career gap with 2+ days off <span className="fc-nb">vs. no rest:</span> {signed(p.gap)} percentage points{p.kind === "thin" ? ", from a small sample" : ""}.</> : h1}</h1>
        <p className="fc-sub">
          <span className="fc-nb">{latest.season}</span>
          {latest.gap === null ? (
            <>{latestIsCurrent ? " so far" : ""}: <MissingValue />. {latestIsCurrent ? "A rest group has too few shots this season to read yet." : `A rest group has fewer than ${MIN_GROUP_SHOTS} shots that season, too few to read.`}</>
          ) : (
            <>: <span data-fc-rate="" data-fc-n={latest.restedFga}>{pct(latest.restedEfg!)}</span> with 2+ days off, <span data-fc-rate="" data-fc-n={latest.noRestFga}>{pct(latest.noRestEfg!)}</span> with no rest. That is {signed(latest.gap)} percentage points{latest.thin ? ", from a small sample" : ""}.</>
          )}
        </p>
      </div>
      <RefreshNote index={index} />

      {p ? (
        <section className="fc-panel" aria-labelledby="pc-h">
          <h2 id="pc-h">Whole career</h2>
          <p>{name}, <Seasons first={p.firstYear} last={p.lastYear} />, {num(p.games)} games. The career figures pool every shot, not an average of seasons.{latestIsCurrent ? <> <span className="fc-nb">{latest.season}</span> is not in them yet.</> : null}</p>
          <div className="fc-pgrid">
            <div className="fc-pcell"><h3>Career, no rest</h3><Rate value={p.noRestEfg} shots={p.noRestFga} /></div>
            <div className="fc-pcell"><h3>Career, 2+ days off</h3><Rate value={p.restedEfg} shots={p.restedFga} /></div>
            <div className="fc-pcell fc-gap-reading">
              <h3>Career difference, percentage points</h3>
              <Diff gap={p.gap} />
              <small>{p.gap === null ? `A group has under ${MIN_GROUP_SHOTS} shots` : p.kind === "thin" ? "from a small sample" : CAREER_READ[p.kind]}, {num(p.noRestFga + p.restedFga)} shots in all</small>
            </div>
          </div>
          {p.storedSe !== null && p.gap !== null && <p className="fc-uncertainty">Standard error of the raw difference: {p.storedSe.toFixed(2)} percentage points.</p>}
          <EstimateBlock p={p} index={index} />
        </section>
      ) : (
        <section className="fc-panel" aria-labelledby="pc-h">
          <h2 id="pc-h">Whole career</h2>
          <p>{name} has only this season&apos;s published games so far, with no earlier record joined to them, so there is no career line yet.</p>
        </section>
      )}

      <section className="fc-panel" aria-labelledby="pd-h">
        <h2 id="pd-h">Season by season</h2>
        {p && p.gap !== null && <p>{h1}</p>}
        <p>Each mark is one season: how much better or worse {name} shot with 2+ days off than on no rest. Up and teal is higher with rest, down and orange is lower. The line in the middle is 0, no difference.</p>
        <SeasonStrip items={stripItems} min={-max} max={max} ticks={[-max, 0, max]} fmt={(t) => signed(t, 0)} now={items.length - 1}
          label={`${name}, rested minus no rest in shooting value, one mark per season from ${items[0].season} to ${latest.season}: ${counts.higher} higher, ${counts.lower} lower, ${counts.level} level.${latest.gap === null ? ` ${latest.season} not measured.` : ""}`} />
        <StripKey up="Higher with rest" down="Lower with rest" flat="Level" items={stripItems} />
        <p className="fc-xnote">{counts.counted} season{counts.counted === 1 ? "" : "s"} counted{counts.small ? `, ${counts.small} left out as small samples (shown hollow)` : ""}. {num(allShots)} shots in the two groups.</p>
      </section>

      <section className="fc-panel" aria-labelledby="pt-h">
        <h2 id="pt-h">The numbers</h2>
        <p>Newest season first. Each figure shows its own number of shots.</p>
        <div className="fc-stbl" role="region" tabIndex={0} aria-label={`${name} by season`}>
          <table>
            <thead><tr><th scope="col">Season</th><th scope="col">No rest</th><th scope="col">2+ days off</th><th scope="col">Difference, points</th></tr></thead>
            <tbody>
              {items.slice().reverse().map((i) => (
                <tr key={i.year} className={i.thin ? "fc-thin" : undefined}>
                  <th scope="row"><span className="fc-nb">{i.season}</span><small>{i.team}, {i.games} {i.games === 1 ? "game" : "games"}{i.current ? ", so far" : ""}</small></th>
                  <td><Rate value={i.noRestEfg} shots={i.noRestFga} /></td>
                  <td><Rate value={i.restedEfg} shots={i.restedFga} /></td>
                  <td><Diff gap={i.gap} /><small>{SEASON_READ[i.kind]}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <EfgDetails />
        <p className="fc-caveat">{CAVEAT} A season where a player shot better with rest is not a season rest made the player better.</p>
      </section>

      <p className="fc-link-row">
        {back}<Link className="fc-textlink" href="/studies">All studies</Link>
        <Link className="fc-textlink" href="/behind-the-data/player-shooting">How shooting by rest is measured</Link>
      </p>
    </div>
  )
}

// ─── The screen ──────────────────────────────────────────────────────

function Frame({ children, busy }: { children: ReactNode; busy?: boolean }) {
  return <div className="fc-night fc-shooting" aria-busy={busy || undefined}>{children}</div>
}

export function ShootingScreen() {
  const { params, update } = usePageQuery()
  const { data, error, mutate, isValidating } = useSWR<PlayerRestPayload>(DATA_URL, payloadFetcher, { revalidateOnFocus: false })
  const index = useMemo(() => (data ? indexShooting(data) : null), [data])
  const players = useMemo(() => (index ? shootingPlayers(index) : []), [index])
  const player = params.get("player")?.trim() ?? ""

  if (!index) {
    if (error) {
      return (
        <Frame>
          <div className="fc-lede">
        <p className="fc-kicker">Studies · Shooting by rest</p><h1>Shooting by rest</h1></div>
          <div className="fc-msg">
            <MessageCard tone="error" title="The player figures did not load" body={errMsg(error)}
              action={<button className="fc-btn" type="button" onClick={() => mutate()} disabled={isValidating}>{isValidating ? "Trying again" : "Try again"}</button>} />
          </div>
        </Frame>
      )
    }
    return (
      <Frame busy>
        <div className="fc-lede">
        <p className="fc-kicker">Studies · Shooting by rest</p><h1>Shooting by rest</h1><p className="fc-sub">Counting every player&apos;s shots since 1996-97.</p></div>
        <div className="fc-skel fc-skel-shoot" aria-hidden="true" />
      </Frame>
    )
  }
  if (player) return <PlayerPage index={index} players={players} value={player} />
  return <ListPage index={index} players={players} params={params} update={update} />
}
