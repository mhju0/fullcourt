"""Characterization tests for the two intentional schedule upsert policies."""

from __future__ import annotations

import sqlite3
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

import pandas as pd

SCRIPTS_DIR = Path(__file__).resolve().parents[1]
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from nba_ot_periods import fetch_overtime_periods
from schedule_upsert_contract import (  # noqa: E402
    CDN_SCHEDULE_UPSERT_POLICY,
    STATS_SCHEDULE_UPSERT_POLICY,
    SCHEDULE_UPSERT_PAGE_SIZE,
    build_schedule_upsert_sql,
    execute_schedule_upserts,
)


class ScheduleUpsertContractTests(unittest.TestCase):
    def test_cdn_schedule_preserves_identity_and_final_scores(self) -> None:
        policy = CDN_SCHEDULE_UPSERT_POLICY
        sql = build_schedule_upsert_sql(policy)

        self.assertFalse(policy.update_date)
        self.assertTrue(policy.preserve_final_status)
        self.assertTrue(policy.preserve_existing_scores_when_missing)
        self.assertFalse(policy.update_overtime_periods)
        self.assertFalse(policy.update_game_type)
        self.assertIn("WHERE games.date = EXCLUDED.date", sql)
        self.assertIn("COALESCE(EXCLUDED.home_score, games.home_score)", sql)
        self.assertIn("games.status = 'final'", sql)

    def test_batched_write_sends_every_row_once_in_order_a_page_per_round_trip(self) -> None:
        class Cursor:
            def __init__(self) -> None:
                self.sent: list[bytes] = []

            def mogrify(self, sql: str, args: tuple) -> bytes:
                return f"{sql.strip()}|{args!r}".encode()

            def execute(self, statement: bytes) -> None:
                self.sent.append(statement)

        records = [(f"g{index}", index, index % 2 == 0) for index in range(SCHEDULE_UPSERT_PAGE_SIZE * 2 + 1)]
        cursor = Cursor()
        execute_schedule_upserts(cursor, "UPSERT", records)

        self.assertEqual(len(cursor.sent), 3)
        statements = [statement for page in cursor.sent for statement in page.split(b";")]
        self.assertEqual(statements, [f"UPSERT|{record!r}".encode() for record in records])

    def test_period_lookup_distinguishes_regulation_from_missing_or_invalid_data(self):
        box = Mock()
        endpoints = SimpleNamespace(boxscoresummaryv2=SimpleNamespace(BoxScoreSummaryV2=box))
        with patch.dict(sys.modules, {"nba_api.stats.endpoints": endpoints}):
            summary = box.return_value.game_summary.get_data_frame
            for period, expected in [(4, 0), ("6", 2), (3, None), (5.5, None), (float("nan"), None)]:
                summary.return_value = pd.DataFrame([{
                    "GAME_ID": "0000000123", "GAME_STATUS_ID": 3, "LIVE_PERIOD": period,
                }])
                self.assertEqual(fetch_overtime_periods("123", delay_seconds=0), expected)
            for gid, status in [("0000000124", 3), ("0000000123", 2)]:
                summary.return_value = pd.DataFrame([{
                    "GAME_ID": gid, "GAME_STATUS_ID": status, "LIVE_PERIOD": 4,
                }])
                self.assertIsNone(fetch_overtime_periods("123", delay_seconds=0))
            summary.return_value = pd.DataFrame()
            self.assertIsNone(fetch_overtime_periods("123", delay_seconds=0))
            box.side_effect = TimeoutError("private detail")
            with self.assertLogs(level="WARNING") as logs:
                self.assertIsNone(fetch_overtime_periods("123", delay_seconds=0))
            self.assertNotIn("private detail", str(logs.output))

    def test_missing_evidence_preserves_existing_ot_but_confirmed_regulation_clears_it(self):
        sql = build_schedule_upsert_sql(STATS_SCHEDULE_UPSERT_POLICY).replace("%s", "?")
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.execute("""CREATE TABLE games (external_id PRIMARY KEY, date, season,
                   home_team_id, away_team_id, home_score, away_score, status,
                   overtime_periods INTEGER NOT NULL, game_type)""")
        def write(periods, known):
            db.execute(sql, ("g", "2026-01-01", "2025-26", 1, 2, 99, 98, "final", periods, "regular", known))
            return db.execute("SELECT overtime_periods FROM games").fetchone()[0]
        self.assertEqual(write(0, False), 0)
        self.assertEqual(write(2, True), 2)
        self.assertEqual(write(0, False), 2)
        self.assertEqual(write(0, True), 0)

    def test_stats_results_refresh_outcomes_without_reassigning_game_dates(self) -> None:
        policy = STATS_SCHEDULE_UPSERT_POLICY
        sql = build_schedule_upsert_sql(policy)

        self.assertFalse(policy.update_date)
        self.assertTrue(policy.preserve_final_status)
        self.assertFalse(policy.preserve_existing_scores_when_missing)
        self.assertTrue(policy.update_overtime_periods)
        self.assertTrue(policy.update_game_type)
        self.assertNotIn("    date = EXCLUDED.date", sql)
        self.assertIn("ELSE EXCLUDED.home_score END", sql)
        self.assertIn("OR NOT %s THEN games.overtime_periods ELSE EXCLUDED.overtime_periods END", sql)
        self.assertEqual(sql.count("%s"), 11)
        self.assertEqual(build_schedule_upsert_sql(CDN_SCHEDULE_UPSERT_POLICY).count("%s"), 10)
        self.assertIn("game_type = EXCLUDED.game_type", sql)


if __name__ == "__main__":
    unittest.main()
