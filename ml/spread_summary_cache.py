"""Cache the fixed ESPN comparison sample and December minutes cohort. Run from repo root."""
import argparse
import json
import logging
from pathlib import Path
import random
import time
import urllib.error
import urllib.request

import pandas as pd

ODDS = Path("ml/data/odds")
CACHE = ODDS / "codex-audit-20261202"
SNAPSHOT = Path(".local/cup-ingest-2026-12-02/prod-2026-27.json")
SUMMARY = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event="


def comparison_sample(reserves=False):
    lines = pd.read_csv(ODDS / "closing_lines.csv")
    frame = lines[(lines.season == "2025-26") & lines.close_spread.notna() & (lines.neutral_site == 0)]
    pool = sorted(frame.espn_id.astype(int))
    rng = random.Random(20261202)
    original = rng.sample(pool, 20)
    return original + rng.sample(sorted(set(pool) - set(original)), 12) if reserves else original


def cached(event):
    for path in [CACHE / f"{event}.json", ODDS / "espn-probe-2026-12-02" / f"summary-{event}.json",
                 Path("ml/data/officials") / f"ev-{event}.json"]:
        if path.is_file():
            body = json.loads(path.read_bytes())
            if str(body.get("header", {}).get("id")) == str(event) and (body.get("pickcenter") or path.parent == CACHE):
                return body
    return None


def fetch(event):
    path = CACHE / f"{event}.json"
    if path.exists() or cached(event):
        return
    req = urllib.request.Request(SUMMARY + str(event), headers={"User-Agent": "research-probe"})
    try:
        with urllib.request.urlopen(req, timeout=12) as response:
            body = response.read()
        if str(json.loads(body)["header"]["id"]) != str(event):
            raise ValueError("wrong ESPN event")
        tmp = path.with_suffix(".tmp")
        tmp.write_bytes(body)
        tmp.replace(path)
    except (ValueError, OSError, KeyError) as exc:
        logging.warning("event %s: %s", event, exc)
    finally:
        time.sleep(1.05)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--collect", action="store_true", required=True)
    parser.parse_args()
    CACHE.mkdir(exist_ok=True)
    games = json.loads(SNAPSHOT.read_bytes())["games"]
    ids = comparison_sample(reserves=True) + [int(g["external_id"].removeprefix("espn-")) for g in games
                                if g["game_type"] == "regular" and g["status"] == "final"]
    for i, event in enumerate(dict.fromkeys(ids)):
        fetch(event)
        if i % 50 == 0:
            logging.info("Inspected %d of %d summaries", i + 1, len(ids))
