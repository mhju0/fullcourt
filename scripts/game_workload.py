"""Who's been playing: per-game player minutes for each team's last ten completed fixtures.

Pure functions, no network or database. `publish_game_workload.py` feeds them ESPN box scores and
the stored schedule; `src/lib/game-workload.ts` reads the cells they produce. Participation follows
ADR 0013: positive minutes or a recorded attempt or stat confirm an appearance, an explicit DNP does
not, and a rounded 0:00 with no participation evidence is minutes missing, never an inferred 0:00 or an absence.
"""
from __future__ import annotations

import re
from collections import defaultdict
from datetime import date, timedelta

VERSION = "game-workload-1"
WINDOW = 5
FIXTURES = WINDOW * 2
TOP_PLAYERS = 4

# The stat columns that confirm a player was on the court when minutes read 0:00. +/- is excluded: it can be 0 for anyone.
EVIDENCE_COLUMNS = ("PTS", "REB", "AST", "TO", "STL", "BLK", "PF")


def attempts(value: str) -> int:
    """Attempts from an ESPN 'made-attempted' cell such as '4-12'."""
    if not re.fullmatch(r"\d+-\d+", value or ""):
        raise ValueError("Invalid ESPN made-attempted shooting line")
    made, tried = map(int, value.split("-"))
    if not 0 <= made <= tried:
        raise ValueError("Impossible ESPN shooting line")
    return tried


def minutes_seconds(raw: str | None) -> int | None:
    """Seconds from ESPN's MIN cell ('34' whole minutes or '34:12'); None for empty or the '--' sentinel; ValueError if malformed."""
    text = "" if raw is None else str(raw).strip()
    if text in ("", "--"):
        return None
    if not re.fullmatch(r"\d{1,3}(?::\d{1,2})?", text):
        raise ValueError("Unknown ESPN participation minutes")
    if ":" in text:
        minutes, seconds = map(int, text.split(":"))
        if seconds > 59:
            raise ValueError("Invalid ESPN elapsed minutes")
        return minutes * 60 + seconds
    return int(text) * 60


def classify(entry: dict, labels: list[str]) -> tuple[str, int | None]:
    """One athlete row of one box score as a cell: (code, seconds).

    m  appearance with recorded minutes      z  recorded 0:00 with participation evidence
    d  did not play                          ?  minutes missing (no minutes, or 0:00 with no evidence)
    """
    if entry.get("didNotPlay") is True:
        if entry.get("stats"):
            raise ValueError("DNP entry unexpectedly has observed statistics")
        return "d", None
    stats = entry.get("stats", [])
    if len(stats) != len(labels):
        raise ValueError("Incomplete ESPN athlete statistics")
    row = dict(zip(labels, stats))
    seconds = minutes_seconds(row["MIN"])
    if seconds is not None and seconds > 0:
        return "m", seconds
    evidence = attempts(row["FG"]) > 0 or attempts(row["FT"]) > 0 or any(
        int(row[column]) > 0 for column in EVIDENCE_COLUMNS if column in row and re.fullmatch(r"\d+", row[column] or ""))
    if seconds == 0 and evidence:
        return "z", 0
    return "?", None


def _points(entry: dict, labels: list[str]) -> int:
    if entry.get("didNotPlay") is True:
        return 0
    return int(dict(zip(labels, entry["stats"]))["PTS"])


def team_box(summary: dict, fixture: dict, event_id: str, end_year: int, abbr: dict[str, str]) -> dict[str, dict[str, dict]]:
    """{team: {athlete id: {"name", "cell"}}} for one verified ESPN summary.

    Holds (raises) if the summary is not the fixture it was matched to, or if a team's points do not
    add up to its final score, so a partial box never becomes a quiet zero.
    """
    header = summary["header"]
    competitions = header["competitions"]
    if (str(header["id"]) != event_id or header["season"]["year"] != end_year or header["season"]["type"] != 2
            or len(competitions) != 1 or competitions[0]["status"]["type"].get("completed") is not True):
        raise ValueError("Summary does not match the verified regular-season final")
    groups = summary["boxscore"]["players"]
    if len(groups) != 2:
        raise ValueError("Missing ESPN team box score")
    result: dict[str, dict[str, dict]] = {}
    for group in groups:
        raw = group["team"]["abbreviation"]
        team = abbr.get(raw, raw)
        if team in result or team not in (fixture["home"], fixture["away"]):
            raise ValueError("Duplicate or unexpected boxscore franchise")
        blocks = group["statistics"]
        if len(blocks) != 1:
            raise ValueError("Ambiguous ESPN statistics blocks")
        labels = blocks[0]["labels"]
        if len(set(labels)) != len(labels) or not {"MIN", "PTS", "FG", "3PT", "FT"}.issubset(labels):
            raise ValueError("Missing ESPN shooting columns")
        rows: dict[str, dict] = {}
        points = 0
        for entry in blocks[0]["athletes"]:
            pid = "espn:" + str(entry["athlete"]["id"])
            if pid in rows:
                raise ValueError("Duplicate athlete in one ESPN fixture")
            rows[pid] = {"name": entry["athlete"]["displayName"], "cell": classify(entry, labels)}
            points += _points(entry, labels)
        expected = fixture["homeScore"] if team == fixture["home"] else fixture["awayScore"]
        if points != expected:
            raise ValueError("Incomplete ESPN team scoring coverage")
        result[team] = rows
    return result


def recent_seconds(cells: list[tuple[str, int | None]]) -> int:
    return sum(seconds or 0 for code, seconds in cells[WINDOW:] if code in ("m", "z"))


def appearances(cells: list[tuple[str, int | None]]) -> int:
    return sum(code in ("m", "z") for code, _ in cells)


def team_panel(team: str, window: list[dict], boxes: dict[str, dict[str, dict[str, dict]]], game_date: date,
               cutoff: date, schedule: list[date]) -> dict | None:
    """The team's side of one game's panel, or None when it lacks ten completed fixtures.

    `window` is the team's last ten completed fixtures, oldest first ({"gid", "date"}); `boxes` maps a
    fixture id to team_box(...)'s output; `schedule` is the dates of every fixture the team has not been
    excused from (played or still scheduled), used for four-in-six.
    """
    if len(window) != FIXTURES:
        return None
    players: dict[str, dict] = {}
    for index, fixture in enumerate(window):
        for pid, row in boxes[fixture["gid"]][team].items():
            entry = players.setdefault(pid, {"name": row["name"], "cells": [("n", None)] * FIXTURES})
            entry["name"] = row["name"]
            entry["cells"] = entry["cells"][:index] + [row["cell"]] + entry["cells"][index + 1:]
    ranked = sorted(
        ((pid, p) for pid, p in players.items() if recent_seconds(p["cells"]) > 0),
        key=lambda item: (-recent_seconds(item[1]["cells"]), -appearances(item[1]["cells"]), item[1]["name"], item[0]),
    )[:TOP_PLAYERS]
    last = window[-1]["date"]
    in_six = sum(1 for day in schedule if game_date - timedelta(days=5) <= day < game_date)
    return {
        "team": team,
        "dates": [fixture["date"].isoformat() for fixture in window],
        "cutoff": cutoff.isoformat(),
        "daysOff": (game_date - last).days - 1,
        "fourInSix": in_six >= 3,
        "playersAppeared": sum(appearances(p["cells"]) > 0 for p in players.values()),
        "players": [
            {"id": pid, "name": p["name"], "cells": [[code, seconds] for code, seconds in p["cells"]]}
            for pid, p in ranked
        ],
    }


def select_windows(fixtures: list[dict], cutoff: date) -> dict[str, list[dict]]:
    """Each team's last ten completed regular-season fixtures before `cutoff`, oldest first."""
    by_team: dict[str, list[dict]] = defaultdict(list)
    for fixture in sorted(fixtures, key=lambda row: (row["date"], row["gid"])):
        if fixture["status"] == "final" and fixture["date"] < cutoff:
            by_team[fixture["home"]].append(fixture)
            by_team[fixture["away"]].append(fixture)
    return {team: rows[-FIXTURES:] for team, rows in by_team.items()}


def next_fixture_ids(fixtures: list[dict], cutoff: date) -> dict[str, str]:
    """The id of each team's next unplayed fixture on or after `cutoff` (a postponed or cancelled game is not one)."""
    result: dict[str, str] = {}
    for fixture in sorted(fixtures, key=lambda row: (row["date"], row["gid"])):
        if fixture["status"] != "scheduled" or fixture["date"] < cutoff:
            continue
        for team in (fixture["home"], fixture["away"]):
            result.setdefault(team, fixture["gid"])
    return result
