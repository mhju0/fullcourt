"""[Shooting by Rest] Build the player database payload served by /shooting.

Reads the cached hoopR box scores plus game dates from the database, derives each
player's OWN rest situation, and writes one compact JSON file:

    public/data/player-rest.json

and, beside it, the small index Find searches (`build_search_index`):

    public/data/player-search.json

The historical baseline is rebuilt deliberately. Daily current-season snapshots
are collected separately and verified before serving alongside this baseline.

Rest uses covered competitive NBA appearances, including zero-attempt games.
A player who sat out can have a longer personal gap than his team; the data does
not establish why he sat or how much he recovered. Uncertain participation is
excluded from affected rest arms. Bubble games can supply history but never
shooting outcomes; the unchanged 30-day ceiling excludes long interruptions.

Shape (columnar arrays; ~4x smaller than a list of objects):

    names    ["LeBron James", ...]                 index = player id used below
    teams    ["ATL", "ATL/BOS", ...]               index = team label used below
    seasons  [[p, startYear, t, age, g, fga, efg, b2bFga, b2bEfg, restFga, restEfg,
               wholeNumerator, b2bNumerator, restNumerator], ...]
    shrunk   [[p, restDelta, restSe, restShrunk], ...]   career only, see below

The three numerator columns store exact integers 2*FGM+3PM; eFG% is 50*n/FGA.
Every count and rate in a career row reconciles exactly with the seasons listed
under it, so the page sums its own totals and this file ships only the three
career numbers that cannot be re-derived: the empirical-Bayes shrunk delta needs
the whole league pool, and its inputs are carried with it.

Usage:
    DATABASE_URL=... python scripts/export_player_rest.py
    python scripts/export_player_rest.py --search-index-only   # player-search.json only, no database
"""

from __future__ import annotations

import argparse
import json
import tempfile
import math
import logging
import os
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

import psycopg2

sys.path.insert(0, str(Path(__file__).resolve().parent))
from analyze_player_shooting import (  # noqa: E402
    efg,
    efg_se,
    is_rested,
    load_birthdays,
    load_roster_positions,
    RELIABLE_START_POSITION_YEAR,
    load_annotated_player_games,
)

from season_publication import require_player_season_publication, SeasonPublicationHeld  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / "public" / "data" / "player-rest.json"

# A career arm below this is too thin to carry a career estimate at all. Seasons are
# NOT gated: a total printed under a column has to equal that column, so every season
# the player appeared in is listed. The page filters by volume on its own.
CAREER_MIN_ARM = 150

b2b = lambda r: r["rest"] == 1                                        # noqa: E731
rested = is_rested


def arm(games: list[dict]) -> tuple[int, int, int]:
    return (
        sum(g["fgm"] for g in games),
        sum(g["fga"] for g in games),
        sum(g["fg3m"] for g in games),
    )


def pct(a: tuple[int, int, int]) -> float | None:
    return round(efg(*a) * 100, 2) if a[1] else None


def atomic_write_payload(dest: Path, payload: dict) -> None:
    """Serialize and validate before replacing the last good published file."""
    data = json.dumps(payload, separators=(",", ":"), allow_nan=False)
    dest.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=dest.parent, delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, dest)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def build_search_index(payload: dict) -> dict:
    """The player index Find searches, derived from the shooting payload and written beside it.

    One row per player: [name, last team, first season start year, last season start year, id].
    The id is the payload's stable `playerIds` entry ("nba:203502"), the key a player's page uses:
    names and seasons are not unique (two Tony Mitchells played only 2013-14). Newest players
    first, then by name. Never written by hand.
    """
    names, teams, ids = payload["names"], payload["teams"], payload["playerIds"]
    span: dict[int, tuple[int, int, int]] = {}
    for row in payload["seasons"]:
        p, year, t = row[0], row[1], row[2]
        first, last, last_team = span.get(p, (year, year, t))
        if year >= last:
            last, last_team = year, t
        span[p] = (min(first, year), last, last_team)

    players = [[names[p], teams[t], first, last, ids[p]] for p, (first, last, t) in span.items()]
    players.sort(key=lambda r: (-r[3], r[0].casefold(), r[4]))
    return {
        "version": "1.0.0",
        "generated": payload["generated"],
        "source": "public/data/player-rest.json",
        "fields": ["name", "team", "firstYear", "lastYear", "id"],
        "players": players,
    }


def positions_for(nix: dict[str, int], roster: dict[str, str], rows: list[dict]) -> list[str]:
    """One position per exported player: roster first, then modal start from reliable seasons."""
    pos_count: dict[str, Counter] = defaultdict(Counter)
    pos_last: dict[tuple[str, str], tuple[str, str]] = {}
    for r in rows:
        if r.get("pos") and int(str(r["season"])[:4]) >= RELIABLE_START_POSITION_YEAR:
            pos_count[r["pid"]][r["pos"]] += 1
            key = (r["pid"], r["pos"])
            pos_last[key] = max(pos_last.get(key, ("", "")), (str(r["season"]), r["gid"]))
    pos = [""] * len(nix)
    for pid, i in nix.items():
        if roster.get(pid):
            pos[i] = roster[pid]
        elif pos_count.get(pid):
            c = pos_count[pid]
            pos[i] = max(c, key=lambda p: (c[p], pos_last[(pid, p)]))
    return pos


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--through-year", type=int, help="Freeze a historical baseline through this season start year")
    parser.add_argument("--output", type=Path, default=DEST)
    parser.add_argument("--search-index-only", action="store_true",
                        help="Rebuild player-search.json from the existing --output payload; no database")
    args = parser.parse_args()
    if args.search_index_only:
        search_dest = args.output.with_name("player-search.json")
        atomic_write_payload(search_dest, build_search_index(json.loads(args.output.read_text())))
        print(f"-> {search_dest}  {search_dest.stat().st_size / 1024:.0f} KB")
        return 0
    if args.cache:
        import analyze_player_shooting
        analyze_player_shooting.CACHE = args.cache
    if args.through_year is not None:
        import analyze_player_shooting
        load_fixtures = analyze_player_shooting.load_outcome_fixtures
        analyze_player_shooting.load_outcome_fixtures = lambda conn: {
            gid: row for gid, row in load_fixtures(conn).items() if int(row["season"][:4]) <= args.through_year
        }
    dest = args.output
    dsn = os.environ.get("DATABASE_URL")
    if not dsn:
        print("DATABASE_URL not set", file=sys.stderr)
        return 1

    birth = load_birthdays()
    conn = psycopg2.connect(dsn)
    conn.set_session(readonly=True, autocommit=True)
    try:
        rows, coverage = load_annotated_player_games(conn, birth)
        require_player_season_publication(conn, (r["season"] for r in rows))
    except (SeasonPublicationHeld, ValueError) as error:
        logging.error("%s", error)
        return 1
    finally:
        conn.close()
    print(f"{len(rows):,} player-games with personal rest and age")

    if not rows:
        logging.error("No observed player-games; keeping the previous export")
        return 1

    names: list[str] = []
    player_ids: list[str] = []
    nix: dict[str, int] = {}
    teams: list[str] = []
    tix: dict[str, int] = {}

    def name_idx(pid: str, name: str) -> int:
        if pid not in nix:
            nix[pid] = len(names)
            names.append(name)
            player_ids.append("nba:" + pid)
        return nix[pid]

    def team_idx(label: str) -> int:
        if label not in tix:
            tix[label] = len(teams)
            teams.append(label)
        return tix[label]

    by_ps: dict[tuple[str, str], list[dict]] = defaultdict(list)
    by_pid: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        by_ps[(r["pid"], r["season"])].append(r)
        by_pid[r["pid"]].append(r)

    seasons: list[list] = []
    for (pid, season), games in by_ps.items():
        p = name_idx(pid, games[0]["name"])
        whole = arm(games)
        ages = [g["age"] for g in games if g["age"] is not None]
        # Traded mid-season: list the two he played most, then a marker. Ties on game
        # count break alphabetically so re-exports are reproducible — labels are
        # load-bearing for the team filter.
        order = sorted({g["team"] for g in games if g["team"]},
                       key=lambda t: (-sum(1 for g in games if g["team"] == t), t))
        label = "/".join(order[:2]) + ("+" if len(order) > 2 else "")
        t = arm([g for g in games if b2b(g)])
        c = arm([g for g in games if rested(g)])
        seasons.append([
            p, int(season), team_idx(label), max(ages) if ages else 0,
            len(games), whole[1], pct(whole) or 0,
            t[1], pct(t) or 0, c[1], pct(c) or 0,
            2 * whole[0] + whole[2], 2 * t[0] + t[2], 2 * c[0] + c[2],
            4 * whole[0] + 5 * whole[2], 4 * t[0] + 5 * t[2], 4 * c[0] + 5 * c[2],
        ])
    seasons.sort(key=lambda r: (r[0], r[1]))

    # ── position: the roster listing, else where he started from 2017-18 on ──────
    # Box-score starting positions before 2017-18 are mislabeled (about 2.9 guards and 0.5
    # centers per starting five), which made Shaquille O'Neal and Dirk Nowitzki guards. The
    # season rosters list a position for nearly every player, so they come first; starts from
    # the reliable seasons fill the rest. Players with neither export "" and appear only under
    # "All positions".
    pos = positions_for(nix, load_roster_positions(), rows)
    assert len(pos) == len(names)

    # ── career deltas, then empirical-Bayes shrinkage over the whole pool ──────
    # A player with 250 attempts per arm carries a standard error near 4pp, so the
    # extremes of a raw ranking are noise rather than talent. Weighting by
    # tau^2/(tau^2+se^2) leaves well-measured players almost untouched and pulls
    # the thin ones back toward the league.
    raw: list[tuple[int, float, float]] = []
    for pid, games in by_pid.items():
        if pid not in nix:
            continue
        t, c = arm([g for g in games if b2b(g)]), arm([g for g in games if rested(g)])
        if t[1] < CAREER_MIN_ARM or c[1] < CAREER_MIN_ARM:
            continue
        d = (efg(*c) - efg(*t)) * 100          # fresher minus busier: + means rest helps
        se = math.sqrt(efg_se(*t) ** 2 + efg_se(*c) ** 2)
        raw.append((nix[pid], d, se))

    mean = sum(d for _, d, _ in raw) / len(raw) if raw else 0
    var_obs = sum((d - mean) ** 2 for _, d, _ in raw) / (len(raw) - 1) if len(raw) > 1 else 0
    tau2 = max(var_obs - sum(s * s for _, _, s in raw) / len(raw), 0.0) if raw else 0
    shrunk = []
    for p, d, se in raw:
        w = tau2 / (tau2 + se * se) if (tau2 + se * se) > 0 else 0.0
        shrunk.append([p, round(d, 2), round(se, 2), round(mean + w * (d - mean), 2)])
    shrunk.sort()

    payload = {
        "version": "1.1.0",
        "playerIds": player_ids,
        "appearanceCoverage": coverage,
        "empiricalBayes": {"mean": mean, "tau": math.sqrt(tau2), "eligiblePlayers": len(raw),
                           "minimumArmFga": CAREER_MIN_ARM},
        "generated": date.today().isoformat(),
        "names": names,
        "teams": teams,
        "pos": pos,
        "seasons": seasons,
        "shrunk": shrunk,
    }
    atomic_write_payload(dest, payload)
    search_dest = dest.with_name("player-search.json")
    atomic_write_payload(search_dest, build_search_index(payload))

    yrs = sorted({r[1] for r in seasons})
    print(f"{len(names):,} players · {len(seasons):,} player-seasons · "
          f"{len(shrunk):,} with a career estimate")
    have = sum(1 for p in pos if p)
    print(f"positions for {have:,}/{len(pos):,} players ({have / len(pos):.1%}; blank = no roster listing and no start from 2017-18 on)")
    # 2019-20 is present from 2026-07-30, minus its bubble games. It was absent for as long as
    # `games` had no rows for the season at all, and the check used to assert that absence.
    print(f"seasons {yrs[0]}-{yrs[-1]}, {len(yrs)} of them "
          f"({'2019-20 present' if 2019 in yrs else 'WARNING: 2019-20 missing'})")
    print(f"league mean rest effect {mean:+.3f} pp, tau {math.sqrt(tau2):.2f}")
    print(f"-> {dest}  {dest.stat().st_size / 1024:.0f} KB")
    print(f"-> {search_dest}  {search_dest.stat().st_size / 1024:.0f} KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
