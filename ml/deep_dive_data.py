"""Frozen research inputs and offline bindings to the site's eligibility rules."""
from __future__ import annotations

import hashlib
import io
import json
import logging
from pathlib import Path
import subprocess

import numpy as np
import pandas as pd
import statsmodels.formula.api as smf

DATA = Path("ml/data")
WORK = Path(".local/codex-research-2026-12-02/work")
RECEIPT = DATA / "fatigue_model_table.csv.provenance.json"
FEATURES = DATA / "fatigue_features.csv"
MODEL = DATA / "fatigue_model_table.csv"
FROZEN_FEATURES = "e244ab3c47ba2a4618a94f225a394fd1879198a4ff447e4ccb084d80408e7995"


def digest(path):
    with open(path, "rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def save(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(json.dumps(data, indent=2, allow_nan=False, default=lambda v: v.item()) + "\n")
    temp.replace(path)


def frozen_inputs():
    receipt = json.loads(RECEIPT.read_text())
    assert receipt["inputs"][str(FEATURES)] == digest(FEATURES) == FROZEN_FEATURES
    assert receipt["output"]["sha256"] == digest(MODEL)
    for file, expected in receipt["inputs"].items():
        if file.startswith("ml/data/shooting/") and digest(file) != expected:
            raise ValueError(f"Box cache changed: {file}")
    return {"historical_feature_sha256": FROZEN_FEATURES, "model_sha256": receipt["output"]["sha256"],
            "model_receipt_sha256": digest(RECEIPT), "current_feature_receipt": "missing",
            "basis": "Frozen historical bytes; the current export failed fidelity. No receipt issued."}


def sides():
    f = pd.read_csv(FEATURES, dtype={"external_id": str})
    return f.loc[f.status.eq("final")].sort_values(["date", "game_id", "is_home"]).copy()


def classify(frame):
    src = frame.copy()
    if "instant" not in src:
        src["instant"] = ""
    cols = ["game_id", "game_type", "season", "date", "home_score_load", "away_score_load", "neutral_site", "instant"]
    payload = src[cols].to_csv(sep="\t", header=False, index=False)
    run = subprocess.run(["node_modules/.bin/tsx", "ml/research_cohort.ts"], input=payload, text=True,
                         check=True, capture_output=True)
    result = pd.read_csv(io.StringIO(run.stdout), sep="\t", header=None,
                         names=["game_id", "publishable", "called", "ra", "band", "et_date"])
    return src.merge(result, on="game_id", validate="one_to_one")


def games(f):
    s = f.copy()
    # Physical sequence includes the Cup final; neutral appearances continue an away streak.
    away = (~s.is_home.astype(bool) | s.neutral_site.astype(bool)).astype(int)
    keys = [s.team_id, s.season]
    block = (1 - away).groupby(keys).cumsum()
    s["physical_streak"] = away.groupby([*keys, block]).cumsum()
    s["prior_road"] = s.groupby(["team_id", "season"]).physical_streak.shift()
    cols = ["team_id", "team_abbr", "team_score", "score", "is_b2b", "is_4in6", "prior_ot",
            "road_streak", "alt_mult", "prior_road", "physical_streak", "rest_days"]
    base = s.loc[s.is_home.eq(1), ["game_id", "external_id", "game_type", "date", "season", "neutral_site"]]
    for side, label in [(1, "home"), (0, "away")]:
        names = {c: f"{label}_{c}" for c in cols}
        names["score"] = f"{label}_score_load"
        base = base.merge(s.loc[s.is_home.eq(side), ["game_id", *cols]].rename(columns=names),
                          on="game_id", validate="one_to_one")
    g = classify(base).merge(pd.read_csv(MODEL, usecols=["game_id", "d_strength", "rest_advantage"]),
                             how="left", on="game_id", validate="one_to_one")
    g["margin"] = g.home_team_score - g.away_team_score
    return g


def regression(formula, frame, term, cluster="date"):
    d = frame.reset_index(drop=True)
    model = smf.ols(formula, data=d, missing="raise")
    labels = pd.factorize(d[cluster])[0]
    fit = model.fit(cov_type="cluster", cov_kwds={"groups": labels}, use_t=False)
    return {"n": int(fit.nobs), "clusters": int(len(set(labels))), "coef": float(fit.params[term]),
            "se": float(fit.bse[term]), "ci95": fit.conf_int().loc[term].tolist(),
            "p": float(fit.pvalues[term])}


def read_boxes(f):
    """Reconstruct the legacy box join. Keep invalid coverage visible for stricter studies."""
    dfs = []
    players = []
    cols = {"field_goals_made": "fgm", "field_goals_attempted": "fga", "three_pointers_made": "fg3m",
            "three_pointers_attempted": "fg3a", "free_throws_attempted": "fta", "rebounds_offensive": "orb",
            "rebounds_defensive": "drb", "turnovers": "tov", "points": "points", "team_tricode": "box_team"}
    for path in sorted((DATA / "shooting").glob("team_boxscores_*.csv")):
        dfs.append(pd.read_csv(path, usecols=["game_id", "side", *cols], dtype={"game_id": str}))
    for path in sorted((DATA / "shooting").glob("player_boxscores_*.csv")):
        players.append(pd.read_csv(path, usecols=["game_id", "side", "minutes"], dtype={"game_id": str}))
    boxes = pd.concat(dfs).rename(columns=cols)
    key = ["game_id", "side"]
    p = pd.concat(players)
    parts = p.minutes.str.extract(r"^(\d+):(\d+)")
    p["m"] = parts[0].astype(float) + parts[1].astype(float) / 60
    p = p[p.m.gt(0)].sort_values("m", ascending=False)
    rank = p.groupby(key).cumcount()
    p["top5"] = p.m.where(rank.lt(5), 0)
    p["top7"] = p.m.where(rank.lt(7), 0)
    sums = p.groupby(key)[["m", "top5", "top7"]].sum().reset_index()
    boxes = boxes.drop_duplicates(key).merge(sums, how="left", on=key, validate="one_to_one")
    boxes["poss"] = boxes.fga - boxes.orb + boxes.tov + .44 * boxes.fta
    boxes["tpa"] = boxes.fg3a / boxes.fga
    boxes["efg"] = (boxes.fgm + .5 * boxes.fg3m) / boxes.fga
    boxes["depth"] = 1 - boxes.top7 / boxes.m
    boxes["pace"] = boxes.groupby("game_id").poss.transform("mean")
    boxes = boxes.rename(columns={"game_id": "external_id"})
    reg = f.loc[f.game_type.eq("regular")].copy()
    reg["side"] = np.where(reg.is_home.eq(1), "home", "away")
    panel = reg.merge(boxes, on=["external_id", "side"], how="left", validate="one_to_one")
    panel = panel.sort_values(["team_id", "season", "date", "game_id"])
    observed = panel.loc[panel.fga.notna()].copy()
    for col in ["tpa", "pace", "poss", "depth"]:
        observed["prev_" + col] = observed.groupby(["team_id", "season"])[col].transform(
            lambda x: x.shift().rolling(10, min_periods=5).mean())
    valid_minutes = (panel.m.sub(240).mod(25).pipe(lambda x: np.minimum(x, 25-x)).lt(.3)
                     & panel.m.ge(239.7) & panel.points.eq(panel.team_score))
    panel["valid_top5"] = panel.top5.where(valid_minutes)
    grouped = panel.groupby(["team_id", "season"]).valid_top5
    panel["prev5min"] = grouped.shift()
    panel["median5min"] = grouped.transform(lambda x: x.shift().expanding(min_periods=5).median())
    logging.info("Box history: %d regular sides, %d matched, %d complete minutes", len(panel),
                 len(observed), valid_minutes.sum())
    return panel.merge(observed[["game_id", "team_id", "prev_depth", "prev_pace", "prev_poss", "prev_tpa"]],
                       on=["game_id", "team_id"], how="left", validate="one_to_one")
