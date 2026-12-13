"""Fetch overtime period count for a single NBA game (stats.nba.com).

`overtime_periods` stored in Postgres: 0 = regulation only, 1 = one OT, etc.
Derived from the final period index (period 5 after regulation = 1 OT).
"""

from __future__ import annotations

import logging
import time


def fetch_overtime_periods(game_id: str, *, delay_seconds: float = 0.65) -> int | None:
    """
    Return count of overtime periods (0 for regulation, None for missing evidence).

    Rate-limited: sleeps `delay_seconds` before each HTTP call.
    """
    time.sleep(delay_seconds)
    gid = str(game_id).strip().zfill(10)
    try:
        from nba_api.stats.endpoints import boxscoresummaryv2

        bs = boxscoresummaryv2.BoxScoreSummaryV2(game_id=gid, timeout=90)
        for df in bs.get_data_frames():
            if df is None or df.empty:
                continue
            # Game summary row often includes PERIOD = last period played
            for col in df.columns:
                if str(col).upper() == "PERIOD":
                    raw = df.iloc[0][col]
                    if raw is None:
                        continue
                    try:
                        period = float(raw)
                    except (TypeError, ValueError):
                        continue
                    if period.is_integer() and period >= 4:
                        return int(period) - 4
    except Exception as exc:
        logging.warning("OT lookup failed for %s (%s)", gid, type(exc).__name__)
    return None
