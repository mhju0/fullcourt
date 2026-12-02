"""Rest advantage against the closing spread. Protocol: ml/spread_preregistration.md.

Inputs (local, gitignored): ml/data/fatigue_model_table.csv, ml/data/fatigue_features.csv,
ml/data/odds/closing_lines.csv (from ml/build_closing_lines.py), ml/data/shooting/*_boxscores_*.csv,
ml/data/availability_by_game.csv. Output: ml/spread_results.json.
"""

from __future__ import annotations

import glob
import json
from pathlib import Path

import numpy as np
import pandas as pd

from fatigue_artifacts import require_model_table
import statsmodels.formula.api as smf
from scipy import stats
from statsmodels.stats.multitest import multipletests

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "ml" / "data"
DISCOVERY = [f"{y}-{str(y + 1)[2:]}" for y in range(2007, 2024)]
HOLDOUT = ["2024-25", "2025-26"]
RNG = np.random.default_rng(20261202)
BOOT = 1000


def edge_size(a: float) -> str:
    if a < 0.5:
        return "none"
    if a < 3:
        return "small"
    if a < 5:
        return "medium"
    return "large"


def ols(formula: str, df: pd.DataFrame, term: str) -> dict | None:
    if len(df) < 30:
        return None  # e.g. no opening lines in Odds API seasons
    fit = smf.ols(formula, df).fit(cov_type="cluster", cov_kwds={"groups": pd.factorize(df["date"])[0]})
    lo, hi = fit.conf_int().loc[term]
    return {"coef": float(fit.params[term]), "se": float(fit.bse[term]), "ci95": [float(lo), float(hi)],
            "p": float(fit.pvalues[term]), "n": int(fit.nobs)}


def mean_ci(x: pd.Series) -> dict:
    x = x.dropna()
    se = x.std(ddof=1) / np.sqrt(len(x)) if len(x) > 1 else np.nan
    return {"mean": float(x.mean()), "ci95": [float(x.mean() - 1.96 * se), float(x.mean() + 1.96 * se)], "n": int(len(x))}


# ── load ────────────────────────────────────────────────────────────────────────
def load() -> tuple[pd.DataFrame, pd.DataFrame]:
    mt = pd.read_csv(DATA / "fatigue_model_table.csv",
                     usecols=["game_id", "season", "home_team_id", "away_team_id", "rest_advantage", "d_strength"])
    ff = pd.read_csv(DATA / "fatigue_features.csv",
                     usecols=["game_id", "external_id", "team_id", "is_home", "is_b2b", "team_score", "opp_score"],
                     dtype={"external_id": str})
    lines = pd.read_csv(DATA / "odds" / "closing_lines.csv", dtype={"external_id": str})
    lines = lines.drop(columns=["season"])
    g = mt.merge(lines, on="game_id", how="inner", validate="one_to_one")
    g = g[(g.neutral_site == 0) & g.close_spread.notna()].copy()
    g["margin"] = g.home_score - g.away_score
    g["R"] = g.margin + g.close_spread
    g["abs_ra"] = g.rest_advantage.abs().round(2)
    g["edge"] = g.abs_ra.map(edge_size)
    g["rested_home"] = np.where(g.rest_advantage > 0, 1, np.where(g.rest_advantage < 0, 0, np.nan))
    g["sign"] = np.where(g.rest_advantage > 0, 1, -1)
    g["Rr"] = g.R * g.sign
    g["tired_team_id"] = np.where(g.rest_advantage > 0, g.away_team_id, g.home_team_id)
    g["rested_is_fav"] = ((g.close_spread * g.sign) < 0).astype(int)  # rested side gives points
    b2b = ff[["game_id", "team_id", "is_b2b"]]
    g = g.merge(b2b.rename(columns={"team_id": "tired_team_id", "is_b2b": "tired_b2b"}),
                on=["game_id", "tired_team_id"], how="left")
    g = g.merge(b2b.rename(columns={"team_id": "home_team_id", "is_b2b": "home_b2b"}), on=["game_id", "home_team_id"], how="left")
    g = g.merge(b2b.rename(columns={"team_id": "away_team_id", "is_b2b": "away_b2b"}), on=["game_id", "away_team_id"], how="left")
    return g, ff


def team_game_table(ff: pd.DataFrame) -> pd.DataFrame:
    """Per team-game box features plus previous-10 means, keyed by internal game_id/team_id."""
    tb = pd.concat([pd.read_csv(p, dtype={"game_id": str}) for p in sorted(glob.glob(str(DATA / "shooting" / "team_boxscores_*.csv")))])
    tb = tb.rename(columns={"game_id": "external_id"}).drop_duplicates(["external_id", "side"])
    keep = {"field_goals_made": "fgm", "field_goals_attempted": "fga", "three_pointers_made": "tpm",
            "three_pointers_attempted": "tpa", "free_throws_attempted": "fta", "rebounds_offensive": "oreb",
            "rebounds_defensive": "dreb", "turnovers": "tov", "points": "pts"}
    tb = tb[["external_id", "side", *keep]].rename(columns=keep)
    opp = tb.copy()
    opp["side"] = opp.side.map({"home": "away", "away": "home"})
    tb = tb.merge(opp.rename(columns={k: f"opp_{k}" for k in keep.values()}), on=["external_id", "side"])

    pb = pd.concat([pd.read_csv(p, usecols=["game_id", "side", "minutes"], dtype={"game_id": str})
                    for p in sorted(glob.glob(str(DATA / "shooting" / "player_boxscores_*.csv")))])
    mm = pb.minutes.astype(str).str.extract(r"^(\d+):(\d+)")
    pb["min"] = pd.to_numeric(mm[0], errors="coerce") + pd.to_numeric(mm[1], errors="coerce") / 60
    pb = pb[pb["min"] > 0].sort_values(["game_id", "side", "min"], ascending=[True, True, False])
    pb["rank"] = pb.groupby(["game_id", "side"]).cumcount()
    agg = pb.groupby(["game_id", "side"]).agg(
        total_min=("min", "sum"),
        top7=("min", lambda s: s.iloc[:7].sum()),
        top5=("min", lambda s: s.iloc[:5].sum()),
    ).reset_index().rename(columns={"game_id": "external_id"})
    tb = tb.merge(agg, on=["external_id", "side"], how="left")

    keys = ff[["game_id", "external_id", "team_id", "is_home"]].copy()
    keys["side"] = np.where(keys.is_home == 1, "home", "away")
    mt = pd.read_csv(DATA / "fatigue_model_table.csv", usecols=["game_id", "date", "season"])
    t = keys.merge(tb, on=["external_id", "side"], how="inner").merge(mt, on="game_id", how="inner")
    t["poss"] = t.fga - t.oreb + t.tov + 0.44 * t.fta
    t["opp_poss"] = t.opp_fga - t.opp_oreb + t.opp_tov + 0.44 * t.opp_fta
    t["pace"] = (t.poss + t.opp_poss) / 2
    t["tpa_rate"] = t.tpa / t.fga
    t["depth"] = 1 - t.top7 / t.total_min
    t["efg"] = (t.fgm + 0.5 * t.tpm) / t.fga
    t["tp_pct"] = t.tpm / t.tpa
    t["ft_rate"] = t.fta / t.fga
    t["tov_rate"] = t.tov / t.poss
    t["oreb_rate"] = t.oreb / (t.oreb + t.opp_dreb)
    t["opp_efg"] = (t.opp_fgm + 0.5 * t.opp_tpm) / t.opp_fga
    t = t.sort_values(["team_id", "season", "date", "game_id"])
    grp = t.groupby(["team_id", "season"])
    for col in ["pace", "tpa_rate", "depth", "efg", "tp_pct", "ft_rate", "tov_rate", "oreb_rate", "opp_efg"]:
        t[f"prev10_{col}"] = grp[col].transform(lambda s: s.shift(1).rolling(10, min_periods=5).mean())
    t["prev_top5"] = grp["top5"].shift(1)
    t["season_med_top5"] = grp["top5"].transform("median")
    # Leak-free version (exploratory): median of the team's earlier games that season only.
    t["prior_med_top5"] = grp["top5"].transform(lambda s: s.shift(1).expanding(min_periods=5).median())
    return t


# ── analyses ────────────────────────────────────────────────────────────────────
def q1(g: pd.DataFrame) -> dict:
    out = {"H1": ols("R ~ rest_advantage", g, "rest_advantage")}
    out["H1"]["per_5_points"] = out["H1"]["coef"] * 5

    def slopes(df: pd.DataFrame) -> tuple[float, float]:
        X = np.column_stack([df.rest_advantage, df.d_strength, pd.get_dummies(df.season, drop_first=False).to_numpy(float)])
        bm = np.linalg.lstsq(X, -df.close_spread.to_numpy(), rcond=None)[0][0]
        bg = np.linalg.lstsq(X, df.margin.to_numpy(), rcond=None)[0][0]
        return bm, bg

    bm, bg = slopes(g)
    dates = g.date.unique()
    by_date = {d: idx for d, idx in g.groupby("date").indices.items()}
    boots = []
    for _ in range(BOOT):
        pick = RNG.choice(dates, size=len(dates), replace=True)
        idx = np.concatenate([by_date[d] for d in pick])
        boots.append(slopes(g.iloc[idx]))
    boots = np.array(boots)
    diff = boots[:, 1] - boots[:, 0]
    out["H2"] = {
        "market_slope": float(bm), "market_ci95": np.percentile(boots[:, 0], [2.5, 97.5]).tolist(),
        "margin_slope": float(bg), "margin_ci95": np.percentile(boots[:, 1], [2.5, 97.5]).tolist(),
        "difference_margin_minus_market": float(bg - bm), "difference_ci95": np.percentile(diff, [2.5, 97.5]).tolist(),
        "share_priced": float(bm / bg) if bg else None, "n": int(len(g)), "bootstrap_reps": BOOT,
    }
    sbr = g[g.open_spread.notna()].copy()
    sbr["move"] = sbr.close_spread - sbr.open_spread
    out["H3"] = ols("move ~ rest_advantage", sbr, "rest_advantage")
    if out["H3"]:
        out["H3"]["mean_abs_move"] = float(sbr.move.abs().mean())

    e = g[g.abs_ra >= 0.5]
    dec = e[e.Rr != 0]
    k, n = int((dec.Rr > 0).sum()), int(len(dec))
    out["S1"] = {"covers": k, "decided": n, "pushes": int((e.Rr == 0).sum()), "cover_rate": k / n,
                 "ci95": list(stats.binomtest(k, n).proportion_ci()),
                 "p_vs_50": stats.binomtest(k, n, 0.5).pvalue, "p_vs_52_38": stats.binomtest(k, n, 0.5238, alternative="greater").pvalue}
    called = g[g.rest_advantage.round(2) >= 0.5]
    out["S2"] = {"called_mean_R": mean_ci(called.R),
                 "called_cover_rate": float((called.R > 0).sum() / (called.R != 0).sum()),
                 "by_edge": {k: {**mean_ci(v.Rr), "cover_rate": float((v.Rr > 0).sum() / max((v.Rr != 0).sum(), 1))}
                             for k, v in e.groupby("edge")}}
    out["S3"] = {"2007-08..2014-15": ols("R ~ rest_advantage", g[g.season <= "2014-15"], "rest_advantage"),
                 "2015-16..2023-24": ols("R ~ rest_advantage", g[g.season >= "2015-16"], "rest_advantage")}
    o = g[g.open_spread.notna()].copy()
    o["R_open"] = o.margin + o.open_spread
    out["robustness"] = {"open_line": ols("R_open ~ rest_advantage", o, "rest_advantage"),
                         "abs_spread_le_15": ols("R ~ rest_advantage", g[g.close_spread.abs() <= 15], "rest_advantage")}
    return out


def q2(g: pd.DataFrame, t: pd.DataFrame, ff: pd.DataFrame) -> dict:
    e = g[g.abs_ra >= 0.5].copy()
    tired = t[["game_id", "team_id", "prev10_depth", "prev10_pace", "prev10_tpa_rate"]].rename(columns={"team_id": "tired_team_id"})
    e = e.merge(tired, on=["game_id", "tired_team_id"], how="left")
    av = pd.read_csv(DATA / "availability_by_game.csv").rename(columns={"team_id": "tired_team_id"})
    e = e.merge(av[["game_id", "tired_team_id", "missing_minutes", "star_out"]], on=["game_id", "tired_team_id"], how="left")
    feats = {"F1_rested_is_favourite": ("rested_is_fav", False), "F2_tired_depth": ("prev10_depth", True),
             "F3_tired_pace": ("prev10_pace", True), "F4_tired_3pa_rate": ("prev10_tpa_rate", True),
             "F5_tired_missing_minutes": ("missing_minutes", True), "F6_tired_back_to_back": ("tired_b2b", False)}
    res = {}
    for name, (col, standardize) in feats.items():
        d = e[e[col].notna()].copy()
        d["F"] = (d[col] - d[col].mean()) / d[col].std() if standardize else d[col]
        r = ols("Rr ~ F + abs_ra + C(season)", d, "F")
        r["feature_mean"] = float(d[col].mean())
        r["feature_sd"] = float(d[col].std())
        res[name] = r
    p = [res[k]["p"] for k in res]
    rej, padj, _, _ = multipletests(p, alpha=0.05, method="holm")
    for k, pa, rj in zip(res, padj, rej):
        res[k]["p_holm"] = float(pa)
        res[k]["significant_after_holm"] = bool(rj)
    return {"features": res, "population_n": int(len(e)), "_frame": e}


def q3(g: pd.DataFrame, t: pd.DataFrame, e: pd.DataFrame) -> dict:
    out = {}
    cols = ["efg", "tp_pct", "ft_rate", "tov_rate", "oreb_rate", "opp_efg"]
    tt = t[["game_id", "team_id", "top5", "prev_top5", "season_med_top5", "prior_med_top5", *cols, *[f"prev10_{c}" for c in cols]]]
    tired = e[["game_id", "tired_team_id", "edge", "Rr"]].merge(tt.rename(columns={"team_id": "tired_team_id"}),
                                                               on=["game_id", "tired_team_id"], how="inner")
    dev = {}
    for c in cols:
        tired[f"d_{c}"] = tired[c] - tired[f"prev10_{c}"]
        dev[c] = {k: mean_ci(v[f"d_{c}"]) for k, v in tired.groupby("edge")}
    # Baseline: all team-games, same deviation definition.
    base = t.copy()
    dev_base = {c: mean_ci(base[c] - base[f"prev10_{c}"]) for c in cols}
    out["tired_team_stat_vs_own_prev10"] = {"by_edge": dev, "all_team_games": dev_base}

    q = e[e.home_q1.notna()].copy()
    for i in range(1, 5):
        q[f"rq{i}"] = (q[f"home_q{i}"] - q[f"away_q{i}"]) * q.sign
    out["rested_margin_by_quarter"] = {k: {f"Q{i}": mean_ci(v[f"rq{i}"]) for i in range(1, 5)} for k, v in q.groupby("edge")}
    nq = g[(g.abs_ra < 0.5) & g.home_q1.notna()]
    out["home_margin_by_quarter_no_edge"] = {f"Q{i}": mean_ci(nq[f"home_q{i}"] - nq[f"away_q{i}"]) for i in range(1, 5)}

    tot = g[g.close_total.notna()].copy()
    tot["total_resid"] = tot.home_score + tot.away_score - tot.close_total
    out["total_residual_vs_abs_rest"] = ols("total_resid ~ abs_ra", tot, "abs_ra")

    m = tired[tired.prev_top5.notna()].copy()
    m["heavy_prev"] = m.prev_top5 > m.season_med_top5
    out["tired_top5_prev_minutes"] = {"above_median": mean_ci(m[m.heavy_prev].Rr), "at_or_below": mean_ci(m[~m.heavy_prev].Rr)}
    m2 = tired[tired.prev_top5.notna() & tired.prior_med_top5.notna()].copy()
    m2["heavy_prev"] = m2.prev_top5 > m2.prior_med_top5
    out["tired_top5_prev_minutes_leak_free"] = {"above_median": mean_ci(m2[m2.heavy_prev].Rr),
                                                "at_or_below": mean_ci(m2[~m2.heavy_prev].Rr)}
    s = e[e.star_out.notna()]
    out["tired_star_out"] = {"star_out": mean_ci(s[s.star_out == 1].Rr), "star_in": mean_ci(s[s.star_out == 0].Rr)}

    # How many points does the market charge for a back-to-back, and what does it cost on the floor?
    b = g.copy()
    b["b2b_diff"] = b.away_b2b.fillna(0) - b.home_b2b.fillna(0)
    out["b2b_price_vs_cost"] = {
        "market": ols("I(-close_spread) ~ b2b_diff + d_strength + C(season)", b, "b2b_diff"),
        "actual": ols("margin ~ b2b_diff + d_strength + C(season)", b, "b2b_diff"),
        "residual": ols("R ~ b2b_diff", b, "b2b_diff"),
    }
    # Exploratory context for F1 (added after the pre-registered results were read): is the
    # favourite effect specific to rest, or do favourites miss the line in every game?
    fav = g[g.close_spread != 0].copy()
    fav["fav_sign"] = np.where(fav.close_spread < 0, 1, -1)
    fav["R_fav"] = fav.R * fav.fav_sign
    out["favourite_residual_context"] = {
        "no_edge_games": mean_ci(fav[fav.abs_ra < 0.5].R_fav),
        "edge_rested_is_favourite": mean_ci(fav[(fav.abs_ra >= 0.5) & (fav.sign == fav.fav_sign)].R_fav),
        "edge_tired_is_favourite": mean_ci(fav[(fav.abs_ra >= 0.5) & (fav.sign != fav.fav_sign)].R_fav),
        "all_games": mean_ci(fav.R_fav),
    }
    return out


def run(g: pd.DataFrame, t: pd.DataFrame, ff: pd.DataFrame) -> dict:
    r1 = q1(g)
    r2 = q2(g, t, ff)
    e = r2.pop("_frame")
    r3 = q3(g, t, e)
    # Exploratory: H1 restricted to the Odds API seasons, to separate source from era.
    api = g[g.source == "odds_api_consensus"]
    r3["H1_odds_api_seasons_only"] = ols("R ~ rest_advantage", api, "rest_advantage")
    return {"Q1": r1, "Q2": r2, "Q3": r3, "n_games": int(len(g)), "seasons": sorted(g.season.unique().tolist())}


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
    INPUT_CHECK.update(check_inputs(require_model_table))
    g, ff = load()
    t = team_game_table(ff)
    results = {
        "protocol": "ml/spread_preregistration.md",
        "input_check": INPUT_CHECK,
        "discovery": run(g[g.season.isin(DISCOVERY)].reset_index(drop=True), t, ff),
        "holdout": run(g[g.season.isin(HOLDOUT)].reset_index(drop=True), t, ff),
        "context": {
            "rest_advantage_sd": float(g.rest_advantage.std()),
            "R_sd": float(g.R.std()),
            "share_with_edge": float((g.abs_ra >= 0.5).mean()),
            "edge_counts": g[g.season.isin(DISCOVERY)].edge.value_counts().to_dict(),
        },
    }
    (ROOT / "ml" / "spread_results.json").write_text(json.dumps(results, indent=2, default=float))
    d = results["discovery"]["Q1"]
    print(json.dumps({"H1": d["H1"], "H2": d["H2"], "H3": d["H3"], "S1": d["S1"]}, indent=1, default=float))


if __name__ == "__main__":
    main()
