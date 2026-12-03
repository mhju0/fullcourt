"""Publish the "Who's been playing" workload snapshot; never write the application DB.

For every regular-season game in the next week, each team's last ten completed fixtures before today
(Eastern) are read from ESPN box scores, matched to the stored finals by date, franchises and score
(never by name), and reduced to the four players with the most court time in the recent five. A side is
published only while the game is that team's next unplayed fixture, so the window ends where the game begins.
Any unmatched or inconsistent box score holds the whole publication and keeps the previous snapshot.

Usage: python scripts/publish_game_workload.py --season 2026-27 --output PATH
Exit: 0 published, 3 nothing to publish (offseason or no complete window), 1 held.
"""
from __future__ import annotations

import argparse
import logging
import os
import re
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from game_workload import VERSION, next_fixture_ids, select_windows, team_box, team_panel
from publish_current_shooting import ABBR, BASE, ET, get_json, match_event

HORIZON_DAYS = 7


class WorkloadUnavailable(ValueError):
    pass


def load_fixtures(conn, season: str) -> list[dict]:
    with conn.cursor() as cursor:
        cursor.execute(
            """SELECT g.external_id, g.date, h.abbreviation, a.abbreviation, g.home_score, g.away_score, g.status
               FROM games g JOIN teams h ON h.id = g.home_team_id JOIN teams a ON a.id = g.away_team_id
               WHERE g.season = %s AND g.game_type = 'regular' ORDER BY g.date, g.external_id""",
            (season,),
        )
        keys = ("gid", "date", "home", "away", "homeScore", "awayScore", "status")
        return [dict(zip(keys, row), gameType="regular") for row in cursor.fetchall()]


def build_snapshot(fixtures: list[dict], boxes: dict[str, dict], season: str, today: date, generated: str) -> dict:
    """The payload from stored fixtures and verified boxes keyed by fixture id."""
    windows = select_windows(fixtures, today)
    next_ids = next_fixture_ids(fixtures, today)
    schedule: dict[str, list[date]] = {}
    for fixture in fixtures:
        if fixture["status"] in ("final", "scheduled"):
            for team in (fixture["home"], fixture["away"]):
                schedule.setdefault(team, []).append(fixture["date"])
    # A team with a game today that is final or under way has played past its window: withhold until the next run.
    ahead = {team for f in fixtures if f["date"] >= today and f["status"] not in ("scheduled", "postponed", "cancelled")
             for team in (f["home"], f["away"])}
    games = {}
    for fixture in fixtures:
        if fixture["status"] != "scheduled" or not today <= fixture["date"] <= today + timedelta(days=HORIZON_DAYS):
            continue
        sides = {}
        for key, team in (("away", fixture["away"]), ("home", fixture["home"])):
            sides[key] = None
            if next_ids.get(team) == fixture["gid"] and team in windows and team not in ahead:
                sides[key] = team_panel(team, windows[team], boxes, fixture["date"], today, schedule[team])
        if sides["away"] or sides["home"]:
            games[fixture["gid"]] = {"date": fixture["date"].isoformat(), **sides}
    if not games:
        raise WorkloadUnavailable("No upcoming game has a complete ten-game window")
    return {"version": VERSION, "generatedAt": generated, "season": season, "games": games}


def needed_fixtures(fixtures: list[dict], today: date) -> list[dict]:
    """Finals that some publishable side will read: the windows of teams whose next game is in the horizon."""
    windows = select_windows(fixtures, today)
    next_ids = next_fixture_ids(fixtures, today)
    horizon = {f["gid"] for f in fixtures
               if f["status"] == "scheduled" and today <= f["date"] <= today + timedelta(days=HORIZON_DAYS)}
    teams = {team for team, gid in next_ids.items() if gid in horizon and len(windows.get(team, [])) == 10}
    wanted = {f["gid"]: f for team in teams for f in windows[team]}
    return sorted(wanted.values(), key=lambda row: (row["date"], row["gid"]))


def collect(conn, season: str, today: date) -> dict:
    fixtures = load_fixtures(conn, season)
    end_year = int(season[:4]) + 1
    boards: dict[date, dict] = {}
    boxes: dict[str, dict] = {}
    for fixture in needed_fixtures(fixtures, today):
        if fixture["date"] not in boards:
            boards[fixture["date"]] = get_json(f"{BASE}/scoreboard?dates={fixture['date']:%Y%m%d}&limit=1000")
        event_id = match_event(fixture, boards[fixture["date"]], end_year)
        summary = get_json(f"{BASE}/summary?event={event_id}")
        boxes[fixture["gid"]] = team_box(summary, fixture, event_id, end_year, ABBR)
    return build_snapshot(fixtures, boxes, season, today, datetime.now(timezone.utc).isoformat())


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--season", required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if not re.fullmatch(r"20\d{2}-\d{2}", args.season):
        raise SystemExit("Invalid season label")
    import psycopg2
    from export_player_rest import atomic_write_payload
    try:
        with psycopg2.connect(os.environ["DATABASE_URL"]) as conn:
            conn.set_session(readonly=True, autocommit=True)
            payload = collect(conn, args.season, datetime.now(ET).date())
        atomic_write_payload(args.output, payload)
    except WorkloadUnavailable as error:
        logging.info("Workload unavailable; last good snapshot retained: %s", error)
        return 3
    except Exception as error:
        logging.error("Workload publication held; last good snapshot retained: %s", type(error).__name__)
        return 1
    logging.info("Published workload for %s games", len(payload["games"]))
    return 0


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    raise SystemExit(main())
