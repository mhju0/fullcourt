"""Shooting positions come from the rosters; pre-2017-18 box-score starts never decide them."""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import analyze_player_shooting  # noqa: E402
from export_player_rest import positions_for  # noqa: E402

HEADER = "team_id,season,player,position,player_id\n"


def start(pid, season, pos, gid="g"):
    return {"pid": pid, "season": str(season), "pos": pos, "gid": gid}


class RosterPositionTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old = analyze_player_shooting.CACHE
        analyze_player_shooting.CACHE = Path(self.tmp.name)

    def tearDown(self):
        analyze_player_shooting.CACHE = self.old
        self.tmp.cleanup()

    def roster(self, year, rows):
        (Path(self.tmp.name) / f"rosters_{year}.csv").write_text(HEADER + "".join(f"1,{year},{n},{p},{pid}\n" for pid, n, p in rows))

    def test_primary_letter_and_most_listed_position(self):
        self.roster(1999, [("406", "Shaquille O'Neal", "C"), ("1717", "Dirk Nowitzki", "F-C")])
        self.roster(2000, [("406", "Shaquille O'Neal", "C"), ("1717", "Dirk Nowitzki", "C-F")])
        self.roster(2001, [("1717", "Dirk Nowitzki", "F")])
        self.assertEqual(analyze_player_shooting.load_roster_positions(), {"406": "C", "1717": "F"})

    def test_tie_goes_to_the_most_recent_listing(self):
        self.roster(2010, [("7", "A Player", "G-F")])
        self.roster(2012, [("7", "A Player", "F-G")])
        self.assertEqual(analyze_player_shooting.load_roster_positions(), {"7": "F"})

    def test_blank_and_unknown_listings_are_skipped(self):
        self.roster(2010, [("8", "B Player", ""), ("9", "C Player", "X")])
        self.assertEqual(analyze_player_shooting.load_roster_positions(), {})


class ExportPositionTests(unittest.TestCase):
    def test_roster_wins_over_mislabeled_early_starts(self):
        rows = [start("406", 1999, "G", f"g{i}") for i in range(40)] + [start("406", 1999, "C")]
        self.assertEqual(positions_for({"406": 0}, {"406": "C"}, rows), ["C"])

    def test_early_starts_alone_never_set_a_position(self):
        rows = [start("5", 2010, "G", f"g{i}") for i in range(30)]
        self.assertEqual(positions_for({"5": 0}, {}, rows), [""])

    def test_reliable_starts_fill_a_missing_roster(self):
        rows = [start("6", 2010, "G", "a"), start("6", 2018, "C", "b"), start("6", 2019, "C", "c"), start("6", 2019, "F", "d")]
        self.assertEqual(positions_for({"6": 0}, {}, rows), ["C"])


if __name__ == "__main__":
    unittest.main()
