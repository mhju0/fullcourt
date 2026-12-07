"""Find's player index is derived from the shooting payload, never written by hand."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from export_player_rest import build_search_index  # noqa: E402

# seasons rows: [p, startYear, t, ...]; only the first three columns matter here.
FIXTURE = {
    "generated": "2026-12-07",
    "names": ["Mike James", "Ann Able", "Mike James", "zed Zero"],
    "playerIds": ["nba:1", "nba:2", "nba:3", "nba:4"],
    "teams": ["BOS", "LAL", "ATL/BOS", "DEN"],
    "seasons": [
        [0, 2017, 0], [0, 2020, 2], [0, 2019, 1],
        [1, 2025, 1],
        [2, 2004, 3],
        [3, 2025, 3],
    ],
}


class SearchIndexTests(unittest.TestCase):
    def test_rows_span_and_last_team(self):
        index = build_search_index(FIXTURE)
        self.assertEqual(index["generated"], "2026-12-07")
        self.assertEqual(index["players"], [
            ["Ann Able", "LAL", 2025, 2025, "nba:2"],
            ["zed Zero", "DEN", 2025, 2025, "nba:4"],
            ["Mike James", "ATL/BOS", 2017, 2020, "nba:1"],
            ["Mike James", "DEN", 2004, 2004, "nba:3"],
        ])

    def test_a_player_without_seasons_is_left_out(self):
        payload = dict(FIXTURE, names=FIXTURE["names"] + ["No Seasons"], playerIds=FIXTURE["playerIds"] + ["nba:5"])
        self.assertNotIn("No Seasons", [r[0] for r in build_search_index(payload)["players"]])

    def test_the_published_payload_lists_every_player_once(self):
        path = ROOT / "public" / "data" / "player-rest.json"
        payload = json.loads(path.read_text())
        players = build_search_index(payload)["players"]
        self.assertEqual(len(players), len({row[0] for row in payload["seasons"]}))
        # Names and seasons can repeat (two Tony Mitchells, both 2013-14 only); the id cannot.
        self.assertEqual(len(players), len({r[4] for r in players}))
        mitchells = [r for r in players if r[0] == "Tony Mitchell"]
        self.assertEqual(len(mitchells), 2)
        self.assertEqual({r[1] for r in mitchells}, {"DET", "MIL"})

    def test_the_committed_index_matches_the_committed_payload(self):
        payload = json.loads((ROOT / "public" / "data" / "player-rest.json").read_text())
        committed = json.loads((ROOT / "public" / "data" / "player-search.json").read_text())
        self.assertEqual(committed, build_search_index(payload),
                         "rebuild with: python scripts/export_player_rest.py --search-index-only")


if __name__ == "__main__":
    unittest.main()
