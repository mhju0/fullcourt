"""Rebuild the redesign prototype's copies of real data.

The prototype under docs/redesign/prototype/ is committed without these files because they are
copies of data the repo already holds (about 15 MB). Run from the repo root:

    python3 docs/redesign/prototype/tools/build_prototype_data.py

It reads public/data/player-rest.json, src/data/officiating.json and public/data/officiating/,
and writes, under docs/redesign/prototype/b2-strip/data/ (git-ignored):

- shooting-index.js and shooting-seasons.js (Shooting by rest)
- search-players.js (Find)
- l2m/ (Officiating: one file per season, its reviewed plays in parts, and an index)

Read-only on the sources. Pass --out to write somewhere else.
"""

import argparse
import collections
import glob
import json
import logging
import os
import unicodedata
from pathlib import Path

log = logging.getLogger("build_prototype_data")

ROOT = Path(__file__).resolve().parents[4]
DEFAULT_OUT = ROOT / "docs" / "redesign" / "prototype" / "b2-strip" / "data"
# The browser's name order (Intl collation): accents ignored, punctuation before digits and letters.
COLLATION = " _-,;:!?.'\"()[]{}@*/\\&#%`^+<=>|~$0123456789abcdefghijklmnopqrstuvwxyz"


def name_order(name):
    plain = "".join(c for c in unicodedata.normalize("NFKD", name.lower()) if not unicodedata.combining(c))
    return [COLLATION.find(c) if c in COLLATION else 1000 + ord(c) for c in plain]


VIDEO_PREFIX = "https://official.nba.com/last-two-minute-report/?gameNo={}&eventNum="


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def season_label(year):
    return f"{year}-{str(year + 1)[2:]}"


def build_shooting(out):
    data = json.loads((ROOT / "public/data/player-rest.json").read_text())
    names, teams, pos = data["names"], data["teams"], data["pos"]
    by_player = collections.defaultdict(list)
    for row in data["seasons"]:
        by_player[row[0]].append(row)
    shrunk = {p: (delta, se, value) for p, delta, se, value in data["shrunk"]}
    name_count = collections.Counter(names)

    index, seasons = [], []
    for p, name in enumerate(names):
        rows = sorted(by_player[p], key=lambda r: r[1])
        games = sum(r[4] for r in rows)
        no_rest_fga = sum(r[7] for r in rows)
        no_rest_num = sum(r[12] for r in rows)
        rested_fga = sum(r[9] for r in rows)
        rested_num = sum(r[13] for r in rows)
        first, last = rows[0][1], rows[-1][1]
        key = name if name_count[name] == 1 else f"{name} ({season_label(first)} to {season_label(last)})"
        est = shrunk.get(p)
        index.append(
            [name, key, teams[rows[-1][2]], pos[p], games, no_rest_fga, no_rest_num, rested_fga, rested_num]
            + (list(est) if est else [None, None, None])
            + [first, last, len(rows)]
        )
        seasons.append([[r[1], teams[r[2]], r[3], r[4], r[5], r[7], r[12], r[9], r[13]] for r in rows])

    header = (
        "/* b2-strip data. GENERATED from public/data/player-rest.json by "
        "tools/build_prototype_data.py. Do not edit. */\nwindow.B2DATA = Object.assign(window.B2DATA || {}, {\n"
    )
    meta = {
        "source": "real:public/data/player-rest.json",
        "generated": data["generated"],
        "fields": ["name", "key", "team", "pos", "games", "noRestFga", "noRestNum", "restedFga", "restedNum",
                   "delta", "se", "shrunk", "firstYear", "lastYear", "seasons"],
        "note": "Career totals per rest arm. Num = 2*FGM+3PM, so eFG% = 50*Num/Fga. shrunk = [career estimate "
                "shrunk toward the mean, standard error] for players with 150+ attempts per arm.",
        "empiricalBayes": data["empiricalBayes"],
        "players": index,
    }
    (out / "shooting-index.js").write_text(header + "  shootingIndex: " + dump(meta) + "\n});\n")
    season_meta = {
        "source": "real:public/data/player-rest.json",
        "fields": ["year", "team", "age", "games", "fga", "noRestFga", "noRestNum", "restedFga", "restedNum"],
        "rows": seasons,
    }
    (out / "shooting-seasons.js").write_text(header + "  shootingSeasons: " + dump(season_meta) + "\n});\n")

    search = []
    for row in index:
        name, key, team, first, last = row[0], row[1], row[2], row[12], row[13]
        search.append([name, team, first, last] + ([key] if key != name else []))
    search.sort(key=lambda r: (-r[3], name_order(r[0])))
    (out / "search-players.js").write_text(
        "/* Player names for Find. source: real:public/data/player-rest.json via data/shooting-index.js (name, "
        "last team, first and last season start year, and the page key where two players share a name). */\n"
        'window.B2SEARCH = { source: "real:public/data/player-rest.json", players: ' + dump(search) + " };\n"
    )
    log.info("shooting: %d players, %d with a career estimate", len(index), len(shrunk))


def build_l2m(out):
    folder = out / "l2m"
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("*.js"):
        old.unlink()
    officiating = json.loads((ROOT / "src/data/officiating.json").read_text())
    header = (
        "/* b2-strip data. GENERATED from src/data/officiating.json and public/data/officiating by "
        "tools/build_prototype_data.py. Do not edit. */\n"
    )

    def write(path, var, key, obj):
        path.write_text(header + f"window.{var} = window.{var} || {{}};\nwindow.{var}[{json.dumps(key)}] = "
                        + dump(obj) + ";\n")

    parts_by_season = {}
    for season in officiating["seasons"]:
        label, team_names, games = season["season"], {}, []
        for g in season["games"]:
            team_names[g["home"]] = g["homeName"]
            team_names[g["away"]] = g["awayName"]
            games.append([g["id"], g["date"], g["home"], g["away"], g["missed"], g["wrong"], g["ungraded"]])
        games.sort(key=lambda x: (x[1], x[0]), reverse=True)
        write(folder / f"{label}.js", "B2L2M", label,
              {"source": "real:src/data/officiating.json", "season": label,
               "fields": ["id", "date", "home", "away", "missed", "wrong", "ungraded"],
               "names": team_names, "games": games})

        parts = collections.defaultdict(dict)
        for g in season["games"]:
            matches = [f for f in glob.glob(str(ROOT / f"public/data/officiating/{label}/{g['id']}-*.json"))
                       if os.path.basename(f).split("-")[1][:16] == g["sha256"][:16]]
            if len(matches) != 1:
                raise SystemExit(f"expected one review file for {g['id']}, found {matches}")
            review = json.loads(Path(matches[0]).read_text())
            prefix = VIDEO_PREFIX.format(g["id"])
            events = []
            for e in review["events"]:
                video = e.get("video") or ""
                tail = video[len(prefix):]
                events.append([e["period"], e["clock"], e["category"], e["grade"], e["verdict"],
                               int(tail) if video.startswith(prefix) and tail.isdigit() else video])
            parts[int(g["id"][5:]) // 200][g["id"]] = [review["crew"], events]
        parts_by_season[label] = sorted(parts)
        for part, obj in parts.items():
            write(folder / f"{label}-p{part}.js", "B2L2MP", f"{label}|{part}",
                  {"source": f"real:public/data/officiating/{label}",
                   "fields": ["period", "clock", "category", "grade", "verdict",
                              "video (event number, or full URL, or empty)"],
                   "games": obj})
    (folder / "index.js").write_text(header + "window.B2L2MI = " + dump(parts_by_season) + ";\n")
    log.info("officiating: %d seasons", len(parts_by_season))


def main():
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="data folder to write into")
    out = parser.parse_args().out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    build_shooting(out)
    build_l2m(out)
    log.info("wrote %s", out)


if __name__ == "__main__":
    main()
