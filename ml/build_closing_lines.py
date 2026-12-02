"""Build one closing home spread per regular-season game for the spread study.

Pre-registration: ml/spread_preregistration.md. Reads only local raw files:
  ml/data/odds/sbr-wayback-20230123/nba odds <season>.xlsx   (2007-08 .. 2022-23)
  ml/data/odds/hoopr-betting-lines-20261202/                  (Odds API consensus close, 2020+)
  ml/data/fatigue_features.csv                                 (games, ET dates, scores)
Writes ml/data/odds/closing_lines.csv and ml/data/odds/closing_lines_join.json.
Never reads rest advantage: this step only checks that the line sources join and agree.

home_spread is negative when the home team is favoured.
"""

from __future__ import annotations

import glob
import json
import os
import re
from pathlib import Path

import numpy as np
import pandas as pd

from fatigue_artifacts import require_feature_export

ROOT = Path(__file__).resolve().parent.parent
ODDS = ROOT / "ml" / "data" / "odds"
SBR_DIR = ODDS / "sbr-wayback-20230123"
HOOPR_DIR = ODDS / "hoopr-betting-lines-20261202"

SBR_TEAMS = {
    "Atlanta": "ATL", "Boston": "BOS", "Brooklyn": "BKN", "NewJersey": "BKN",
    "Charlotte": "CHA", "Chicago": "CHI", "Cleveland": "CLE", "Dallas": "DAL",
    "Denver": "DEN", "Detroit": "DET", "GoldenState": "GSW", "Golden State": "GSW",
    "Houston": "HOU", "Indiana": "IND", "LAClippers": "LAC", "LA Clippers": "LAC",
    "LALakers": "LAL", "Memphis": "MEM", "Miami": "MIA", "Milwaukee": "MIL",
    "Minnesota": "MIN", "NewOrleans": "NOP", "NewYork": "NYK", "OklahomaCity": "OKC",
    "Oklahoma City": "OKC", "Seattle": "OKC", "Orlando": "ORL", "Philadelphia": "PHI",
    "Phoenix": "PHX", "Portland": "POR", "Sacramento": "SAC", "SanAntonio": "SAS",
    "Toronto": "TOR", "Utah": "UTA", "Washington": "WAS",
}
ESPN_TEAMS = {"GS": "GSW", "NO": "NOP", "NY": "NYK", "SA": "SAS", "UTAH": "UTA", "WSH": "WAS"}


def line_value(raw) -> float:
    if raw is None or (isinstance(raw, float) and np.isnan(raw)):
        return np.nan
    text = str(raw).strip().lower()
    if text in {"pk", "p", "pick", "0"}:
        return 0.0
    try:
        return float(text)
    except ValueError:
        return np.nan


def total_from_pair(visitor_val: float, home_val: float) -> float:
    vals = [x for x in (visitor_val, home_val) if not np.isnan(x) and x >= 70]
    return vals[0] if len(vals) == 1 else np.nan


def spread_from_pair(visitor_val: float, home_val: float) -> float:
    """SBR puts the spread on the favourite's row and the total on the other row."""
    v, h = visitor_val, home_val
    v_is_spread = not np.isnan(v) and v < 70
    h_is_spread = not np.isnan(h) and h < 70
    if v_is_spread == h_is_spread:
        return np.nan  # both totals, both spreads, or missing: unusable
    return -h if h_is_spread else v


def read_sbr() -> pd.DataFrame:
    rows = []
    for path in sorted(glob.glob(str(SBR_DIR / "nba odds *.xlsx"))):
        season = re.search(r"(\d{4}-\d{2})", os.path.basename(path)).group(1)
        start = int(season[:4])
        df = pd.read_excel(path)
        year, prev_month = start, None
        dates = []
        for d in df["Date"].astype(int):
            month, day = divmod(d, 100)
            if prev_month is not None and month < prev_month - 3:
                year += 1
            prev_month = month
            dates.append(f"{year:04d}-{month:02d}-{day:02d}")
        df["date"] = dates
        for i in range(0, len(df) - 1, 2):
            a, b = df.iloc[i], df.iloc[i + 1]
            if not (a["VH"] in ("V", "N") and b["VH"] in ("H", "N")):
                raise ValueError(f"{season} row {i}: unexpected pairing {a['VH']}/{b['VH']}")
            # A source typo can give the two rows of one game different dates. Emit both
            # candidates; only the one whose date and score match a stored game will join.
            for date in dict.fromkeys([a["date"], b["date"]]):
                rows.append({
                "season": season,
                "date": date,
                "pair_date_conflict": a["date"] != b["date"],
                "away_abbr": SBR_TEAMS[str(a["Team"])],
                "home_abbr": SBR_TEAMS[str(b["Team"])],
                "sbr_neutral": a["VH"] == "N",
                "sbr_away_score": int(a["Final"]),
                "sbr_home_score": int(b["Final"]),
                "sbr_open_spread": spread_from_pair(line_value(a["Open"]), line_value(b["Open"])),
                "sbr_close_spread": spread_from_pair(line_value(a["Close"]), line_value(b["Close"])),
                "sbr_close_total": total_from_pair(line_value(a["Close"]), line_value(b["Close"])),
                **{f"home_q{q}": int(b[f"{q}{sfx}"]) for q, sfx in ((1, "st"), (2, "nd"), (3, "rd"), (4, "th"))},
                **{f"away_q{q}": int(a[f"{q}{sfx}"]) for q, sfx in ((1, "st"), (2, "nd"), (3, "rd"), (4, "th"))},
              })
    return pd.DataFrame(rows)


def read_hoopr() -> pd.DataFrame:
    lines = pd.read_parquet(HOOPR_DIR / "closing_lines_odds_api.parquet")
    sched = pd.concat(
        [pd.read_parquet(p) for p in sorted(glob.glob(str(HOOPR_DIR / "nba_schedule_*.parquet")))],
        ignore_index=True,
    )
    sched = sched.drop_duplicates("game_id")
    merged = lines.merge(
        sched[["game_id", "start_date", "home_abbreviation", "away_abbreviation", "home_score", "away_score"]],
        on="game_id", how="left", validate="one_to_one",
    )
    et = pd.to_datetime(merged["start_date"], utc=True).dt.tz_convert("America/New_York")
    return pd.DataFrame({
        "espn_id": merged["game_id"],
        "date": et.dt.strftime("%Y-%m-%d"),
        "home_abbr": merged["home_abbreviation"].map(lambda x: ESPN_TEAMS.get(x, x)),
        "away_abbr": merged["away_abbreviation"].map(lambda x: ESPN_TEAMS.get(x, x)),
        "hoopr_home_score": pd.to_numeric(merged["home_score"], errors="coerce"),
        "hoopr_away_score": pd.to_numeric(merged["away_score"], errors="coerce"),
        "hoopr_close_spread": merged["home_point"].astype(float),
        "hoopr_close_total": merged["over_under"].astype(float),
        "hoopr_n_books": merged["n_books"],
        "hoopr_minutes_before_tip": (
            pd.to_datetime(merged["commence_time"], utc=True) - pd.to_datetime(merged["snapshot"], utc=True)
        ).dt.total_seconds() / 60,
    })


def read_games() -> pd.DataFrame:
    ff = pd.read_csv(
        ROOT / "ml" / "data" / "fatigue_features.csv",
        usecols=["game_id", "external_id", "date", "season", "game_type", "status", "neutral_site",
                 "team_abbr", "is_home", "team_score", "opp_score"],
        dtype={"external_id": str},
    )
    ff = ff[(ff.game_type == "regular") & (ff.status == "final") & (ff.season >= "2007-08")]
    home = ff[ff.is_home == 1].rename(columns={"team_abbr": "home_abbr", "team_score": "home_score", "opp_score": "away_score"})
    away = ff[ff.is_home == 0][["game_id", "team_abbr"]].rename(columns={"team_abbr": "away_abbr"})
    g = home.merge(away, on="game_id", validate="one_to_one")
    return g[["game_id", "external_id", "date", "season", "neutral_site", "home_abbr", "away_abbr", "home_score", "away_score"]]


INPUT_CHECK: dict = {}


def check_inputs(require) -> dict:
    """Receipt check from fatigue_artifacts. A failure stops the run unless the caller passes
    --accept-stale-receipt REASON, which is written into the outputs as a protocol deviation."""
    import sys
    try:
        require(ROOT)
        return {"receipt": "valid"}
    except Exception as error:  # StaleFatigueArtifact
        if "--accept-stale-receipt" not in sys.argv:
            raise
        reason = sys.argv[sys.argv.index("--accept-stale-receipt") + 1]
        print(f"PROTOCOL DEVIATION: {error} | accepted because: {reason}")
        return {"receipt": "stale_accepted", "error": str(error), "reason": reason}


def main() -> None:
    INPUT_CHECK.update(check_inputs(require_feature_export))
    games = read_games()
    sbr = read_sbr()
    hoopr = read_hoopr()
    key = ["date", "home_abbr", "away_abbr"]

    dup_sbr = int(sbr.duplicated(key).sum())
    dup_hoopr = int(hoopr.duplicated(key).sum())
    sbr = sbr.drop_duplicates(key, keep=False)
    hoopr = hoopr.drop_duplicates(key, keep=False)

    report_conflicts = int(sbr.pair_date_conflict.sum() // 2)
    g = games.merge(sbr.drop(columns=["season", "pair_date_conflict"]), on=key, how="left").merge(hoopr, on=key, how="left")
    g["sbr_score_ok"] = (g.sbr_home_score == g.home_score) & (g.sbr_away_score == g.away_score)
    g["hoopr_score_ok"] = (g.hoopr_home_score == g.home_score) & (g.hoopr_away_score == g.away_score)

    # Pre-registered source per season.
    use_sbr = g.season <= "2021-22"
    g["source"] = np.where(use_sbr, "sbr", "odds_api_consensus")
    g["close_spread"] = np.where(
        use_sbr,
        np.where(g.sbr_score_ok, g.sbr_close_spread, np.nan),
        np.where(g.hoopr_score_ok, g.hoopr_close_spread, np.nan),
    )
    g["open_spread"] = np.where(use_sbr & g.sbr_score_ok, g.sbr_open_spread, np.nan)
    g["close_total"] = np.where(
        use_sbr,
        np.where(g.sbr_score_ok, g.sbr_close_total, np.nan),
        np.where(g.hoopr_score_ok, g.hoopr_close_total, np.nan),
    )
    for col in [f"{side}_q{q}" for side in ("home", "away") for q in range(1, 5)]:
        g[col] = np.where(g.sbr_score_ok, g[col], np.nan)

    report = {"input_check": INPUT_CHECK, "sbr_pair_date_conflicts": report_conflicts, "duplicate_keys_dropped": {"sbr": dup_sbr, "hoopr": dup_hoopr}, "seasons": {}}
    for season, s in g.groupby("season"):
        elig = s[s.neutral_site == 0]
        src_sbr = season <= "2021-22"
        found = elig.sbr_home_score.notna() if src_sbr else elig.hoopr_home_score.notna()
        score_bad = found & ~(elig.sbr_score_ok if src_sbr else elig.hoopr_score_ok)
        report["seasons"][season] = {
            "source": "sbr" if src_sbr else "odds_api_consensus",
            "eligible": int(len(elig)),
            "row_found": int(found.sum()),
            "score_mismatch": int(score_bad.sum()),
            "with_close_spread": int(elig.close_spread.notna().sum()),
            "matched_pct": round(100 * elig.close_spread.notna().mean(), 2),
            "score_mismatch_examples": elig[score_bad][["date", "home_abbr", "away_abbr"]].head(5).to_dict("records"),
        }

    both = g[(g.season.isin(["2020-21", "2021-22"])) & g.sbr_score_ok & g.hoopr_score_ok
             & g.sbr_close_spread.notna() & g.hoopr_close_spread.notna() & (g.neutral_site == 0)]
    diff = (both.sbr_close_spread - both.hoopr_close_spread).abs()
    report["overlap_2020_22"] = {
        "games": int(len(both)),
        "median_abs_diff": float(diff.median()),
        "mean_abs_diff": round(float(diff.mean()), 3),
        "share_within_1pt": round(float((diff <= 1).mean()), 4),
        "share_sign_disagree": round(float((np.sign(both.sbr_close_spread) * np.sign(both.hoopr_close_spread) < 0).mean()), 4),
        "stop_rule_triggered": bool(diff.median() > 1.0),
    }
    hp = g[g.hoopr_minutes_before_tip.notna()]
    report["odds_api_snapshot_minutes_before_tip"] = {
        "median": float(hp.hoopr_minutes_before_tip.median()),
        "p90": float(hp.hoopr_minutes_before_tip.quantile(0.9)),
    }

    out = g[["game_id", "external_id", "espn_id", "date", "season", "neutral_site", "home_abbr", "away_abbr",
             "home_score", "away_score", "source", "close_spread", "open_spread", "close_total",
             *[f"{side}_q{q}" for side in ("home", "away") for q in range(1, 5)], "sbr_close_spread",
             "hoopr_close_spread", "hoopr_n_books"]]
    out.to_csv(ODDS / "closing_lines.csv", index=False)
    (ODDS / "closing_lines_join.json").write_text(json.dumps(report, indent=2, default=str))
    print(json.dumps({k: v for k, v in report.items() if k != "seasons"}, indent=2))
    for season, r in report["seasons"].items():
        print(season, r["source"], r["eligible"], r["row_found"], r["score_mismatch"], r["with_close_spread"], r["matched_pct"])


if __name__ == "__main__":
    main()
