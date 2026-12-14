"""Batched schedule upserts leave the same rows as one statement per round trip.

Runs only with SCHEDULE_UPSERT_TEST_DATABASE_URL, which must name a disposable local database:
    SCHEDULE_UPSERT_TEST_DATABASE_URL=postgresql://localhost:55440/schedule_upsert \\
        python -m unittest scripts/tests/test_schedule_upsert_postgres.py
"""

from __future__ import annotations

import os
import sys
import unittest
from pathlib import Path
from urllib.parse import urlsplit

SCRIPTS_DIR = Path(__file__).resolve().parents[1]
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from schedule_upsert_contract import (  # noqa: E402
    CDN_SCHEDULE_UPSERT_POLICY,
    SCHEDULE_UPSERT_PAGE_SIZE,
    STATS_SCHEDULE_UPSERT_POLICY,
    build_schedule_upsert_sql,
    execute_schedule_upserts,
)

URL = os.environ.get("SCHEDULE_UPSERT_TEST_DATABASE_URL")
SCHEMA = """
drop table if exists games;
create table games (
    id serial primary key, external_id varchar not null unique, date date not null,
    season varchar not null, home_team_id int not null, away_team_id int not null,
    home_score int, away_score int, status varchar not null default 'scheduled',
    game_type varchar(16) not null default 'regular', overtime_periods int not null default 0
);
"""
COLUMNS = ("external_id, date, season, home_team_id, away_team_id, home_score, away_score, status, "
           "overtime_periods, game_type")


def stored_rows():
    """Rows already in the table: every protected state the conflict rules distinguish."""
    rows = []
    for index in range(SCHEDULE_UPSERT_PAGE_SIZE * 2 + 40):
        status = ("final", "scheduled", "postponed", "cancelled")[index % 4]
        score = (100 + index % 30, 90 + index % 25) if status == "final" else (None, None)
        rows.append((f"g{index:05}", f"2026-11-{index % 28 + 1:02}", "2026-27", index % 30 + 1,
                     (index + 7) % 30 + 1, *score, status, index % 3 if status == "final" else 0, "regular"))
    return rows


def incoming(policy):
    """Updates, moved dates (must not apply), new rows, and a repeated key whose last write wins."""
    records = []
    for index, row in enumerate(stored_rows()):
        external_id, day, season, home, away = row[:5]
        if index % 11 == 0:
            day = "2026-12-25"
        status = ("final", "scheduled", "in_progress")[index % 3]
        scores = (None, None) if index % 5 == 0 else (111 + index % 9, 99 + index % 7)
        records.append((external_id, day, season, home, away, *scores, status, index % 4, "regular"))
    records += [(f"n{index:05}", "2026-12-01", "2026-27", 1, 2, None, None, "scheduled", 0, "regular")
                for index in range(SCHEDULE_UPSERT_PAGE_SIZE + 3)]
    records.append(("n00000", "2026-12-01", "2026-27", 1, 2, 120, 118, "final", 1, "regular"))
    if policy.update_overtime_periods:
        records = [(*record, index % 2 == 0) for index, record in enumerate(records)]
    return records


@unittest.skipUnless(URL, "SCHEDULE_UPSERT_TEST_DATABASE_URL names a disposable local database")
class BatchedScheduleUpsertTests(unittest.TestCase):
    def result(self, policy, write):
        import psycopg2
        from psycopg2.extras import execute_values

        connection = psycopg2.connect(URL)
        try:
            with connection, connection.cursor() as cursor:
                cursor.execute(SCHEMA)
                execute_values(cursor, f"insert into games ({COLUMNS}) values %s", stored_rows())
                write(cursor, build_schedule_upsert_sql(policy), incoming(policy))
                cursor.execute(f"select {COLUMNS} from games order by external_id")
                return cursor.fetchall()
        finally:
            connection.close()

    def test_database_is_local_and_disposable(self):
        self.assertIn(urlsplit(URL).hostname, {"localhost", "127.0.0.1", None})

    def test_batched_rows_equal_one_statement_per_round_trip(self):
        self.assertIn(urlsplit(URL).hostname, {"localhost", "127.0.0.1", None})
        for name, policy in (("stats", STATS_SCHEDULE_UPSERT_POLICY), ("cdn", CDN_SCHEDULE_UPSERT_POLICY)):
            with self.subTest(policy=name):
                before = self.result(policy, lambda cursor, sql, records: cursor.executemany(sql, records))
                after = self.result(policy, execute_schedule_upserts)
                self.assertEqual(len(before), len(stored_rows()) + SCHEDULE_UPSERT_PAGE_SIZE + 3)
                self.assertEqual(after, before)
                self.assertIn(("n00000", 120, 118, "final"), [(row[0], row[5], row[6], row[7]) for row in after])


if __name__ == "__main__":
    unittest.main()
