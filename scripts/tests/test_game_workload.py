import json
import sys
import unittest
from datetime import date, timedelta
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPTS))
import game_workload as gw
import publish_game_workload as publisher

LABELS = ["MIN", "PTS", "FG", "3PT", "FT", "REB", "AST", "TO", "STL", "BLK", "OREB", "DREB", "PF", "+/-"]
TODAY = date(2026, 12, 3)


def stats(minutes, pts=0, fg="0-0", ft="0-0", reb=0, ast=0, to=0, stl=0, blk=0, pf=0):
    return [minutes, str(pts), fg, "0-0", ft, str(reb), str(ast), str(to), str(stl), str(blk), "0", "0", str(pf), "0"]


class ClassifyTests(unittest.TestCase):
    def cell(self, entry):
        return gw.classify(entry, LABELS)

    def test_positive_minutes_are_an_appearance(self):
        self.assertEqual(self.cell({"stats": stats("31", pts=10, fg="4-9")}), ("m", 1860))
        self.assertEqual(self.cell({"stats": stats("31:02", pts=10, fg="4-9")}), ("m", 1862))

    def test_true_zero_with_participation_evidence_is_an_appearance_of_zero_seconds(self):
        for row in (stats("0", fg="0-1"), stats("0", ft="0-2"), stats("0", pf=1), stats("0", reb=1)):
            self.assertEqual(self.cell({"stats": row}), ("z", 0))

    def test_zero_without_evidence_is_minutes_missing(self):
        self.assertEqual(self.cell({"stats": stats("0")}), ("?", None))

    def test_plus_minus_alone_is_not_evidence(self):
        row = stats("0")
        row[-1] = "-6"
        self.assertEqual(self.cell({"stats": row}), ("?", None))

    def test_unavailable_minutes_are_missing_even_with_attempts(self):
        self.assertEqual(self.cell({"stats": stats("--", fg="1-2")}), ("?", None))

    def test_did_not_play(self):
        self.assertEqual(self.cell({"didNotPlay": True, "stats": []}), ("d", None))
        with self.assertRaises(ValueError):
            self.cell({"didNotPlay": True, "stats": stats("5")})

    def test_malformed_minutes_hold(self):
        for bad in ("abc", "12:75", "1.5"):
            with self.assertRaises(ValueError):
                self.cell({"stats": stats(bad)})


def fixture(gid, day, home, away, status="final", hs=100, aws=90):
    return {"gid": gid, "date": day, "home": home, "away": away, "homeScore": hs, "awayScore": aws,
            "status": status, "gameType": "regular"}


def box(players):
    """{pid: (name, cell)} for one team of one fixture."""
    return {pid: {"name": name, "cell": cell} for pid, (name, cell) in players.items()}


class WindowTests(unittest.TestCase):
    def schedule(self):
        rows = []
        for i in range(12):
            rows.append(fixture(f"00226{i:05d}", TODAY - timedelta(days=24 - 2 * i), "HOU", "NYK"))
        rows.append(fixture("0022699999", TODAY, "HOU", "NYK", status="scheduled"))
        return rows

    def test_windows_are_each_teams_last_ten_finals_before_today(self):
        rows = self.schedule()
        window = gw.select_windows(rows, TODAY)["HOU"]
        self.assertEqual(len(window), 10)
        self.assertEqual([r["gid"] for r in window], [f"00226{i:05d}" for i in range(2, 12)])
        # A final dated today is not in a window that ends before today.
        rows.append(fixture("0022699998", TODAY, "HOU", "BOS"))
        self.assertEqual(len(gw.select_windows(rows, TODAY)["HOU"]), 10)
        self.assertNotIn("0022699998", [r["gid"] for r in gw.select_windows(rows, TODAY)["HOU"]])

    def test_next_fixture_skips_postponed_games(self):
        rows = [fixture("a", TODAY, "HOU", "NYK", status="postponed"), fixture("b", TODAY + timedelta(days=2), "HOU", "BOS", status="scheduled")]
        self.assertEqual(gw.next_fixture_ids(rows, TODAY), {"HOU": "b", "BOS": "b"})

    def test_panel_picks_top_four_by_recent_court_time_and_keeps_earlier_games_with_the_team(self):
        rows = self.schedule()[:12]
        window = gw.select_windows(rows, TODAY)["HOU"]
        boxes = {}
        for index, fixture_row in enumerate(window):
            recent = index >= 5
            players = {f"espn:{n}": (f"Player {n}", ("m", (40 - 5 * n) * 60)) for n in range(1, 7)}
            if not recent:
                players["espn:9"] = ("Star", ("m", 44 * 60))  # earlier minutes only; zero in the recent five
            boxes[fixture_row["gid"]] = {"HOU": box(players), "NYK": {}}
        panel = gw.team_panel("HOU", window, boxes, TODAY, TODAY, [r["date"] for r in rows])
        self.assertEqual([p["id"] for p in panel["players"]], ["espn:1", "espn:2", "espn:3", "espn:4"])
        self.assertEqual(panel["playersAppeared"], 7)
        # The star has no recent court time, so is not ranked, but still counts as having appeared.
        self.assertEqual(panel["daysOff"], 1)
        self.assertEqual(len(panel["dates"]), 10)
        self.assertEqual(panel["players"][0]["cells"][0], ["m", 2100])

    def test_a_team_without_ten_finals_has_no_panel(self):
        rows = self.schedule()[:6]
        window = gw.select_windows(rows, TODAY)["HOU"]
        self.assertIsNone(gw.team_panel("HOU", window, {}, TODAY, TODAY, []))

    def test_missing_player_games_are_not_on_the_box(self):
        rows = self.schedule()[:12]
        window = gw.select_windows(rows, TODAY)["HOU"]
        boxes = {r["gid"]: {"HOU": box({"espn:1": ("A", ("m", 1800))} if i >= 3 else {"espn:2": ("B", ("m", 1200))}), "NYK": {}}
                 for i, r in enumerate(window)}
        panel = gw.team_panel("HOU", window, boxes, TODAY, TODAY, [])
        self.assertEqual([c[0] for c in panel["players"][0]["cells"]], ["n"] * 3 + ["m"] * 7)


class SnapshotTests(unittest.TestCase):
    def build(self, extra=()):
        rows = [fixture(f"00226{i:05d}", TODAY - timedelta(days=24 - 2 * i), "HOU", "NYK") for i in range(10)]
        rows += [fixture("0022600100", TODAY, "HOU", "NYK", status="scheduled"), *extra]
        boxes = {}
        for r in rows[:10]:
            boxes[r["gid"]] = {"HOU": box({"espn:1": ("A", ("m", 1800))}), "NYK": box({"espn:2": ("B", ("m", 1700))})}
        return publisher.build_snapshot(rows, boxes, "2026-27", TODAY, "2026-12-03T12:00:00+00:00")

    def test_publishes_both_sides_for_a_game_that_is_each_teams_next(self):
        payload = self.build()
        game = payload["games"]["0022600100"]
        self.assertEqual((game["away"]["team"], game["home"]["team"]), ("NYK", "HOU"))
        self.assertEqual(payload["version"], gw.VERSION)

    def test_a_side_is_withheld_when_an_earlier_game_is_still_unplayed(self):
        earlier = fixture("0022600050", TODAY, "HOU", "BOS", status="scheduled")
        payload = self.build([earlier])
        later = payload["games"]["0022600100"]
        # HOU's next game is the earlier id, so the later game carries NYK's side only.
        self.assertIsNone(later["home"])
        self.assertEqual(later["away"]["team"], "NYK")
        self.assertIsNone(payload["games"]["0022600050"]["away"])  # BOS has no ten-game window
        self.assertEqual(payload["games"]["0022600050"]["home"]["team"], "HOU")

    def test_a_side_is_withheld_when_its_team_already_played_today(self):
        today_final = fixture("0022600099", TODAY, "HOU", "BOS", status="final")
        tomorrow = fixture("0022600200", TODAY + timedelta(days=1), "HOU", "NYK", status="scheduled")
        payload = self.build([today_final, tomorrow])
        self.assertNotIn("0022600200", payload["games"])  # HOU played today; NYK's next is the 0022600100 game

    def test_nothing_to_publish_is_unavailable(self):
        with self.assertRaises(publisher.WorkloadUnavailable):
            publisher.build_snapshot([], {}, "2026-27", TODAY, "2026-12-03T12:00:00+00:00")

    def test_payload_stays_far_below_the_publication_limit(self):
        # 30 games x 2 teams x 4 players x 10 cells, generously sized.
        player = {"id": "espn:1234567", "name": "A Very Long Player Name", "cells": [["m", 2100]] * 10}
        side = {"team": "HOU", "dates": ["2026-12-01"] * 10, "cutoff": "2026-12-03", "daysOff": 1, "fourInSix": False,
                "playersAppeared": 14, "players": [player] * 4}
        payload = {"version": gw.VERSION, "generatedAt": "2026-12-03T12:00:00+00:00", "season": "2026-27",
                   "games": {f"0022600{i:03d}": {"date": "2026-12-03", "away": side, "home": side} for i in range(100)}}
        self.assertLess(len(json.dumps(payload, separators=(",", ":"))), 8 * 1024 * 1024 // 8)


if __name__ == "__main__":
    unittest.main()
