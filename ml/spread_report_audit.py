"""Audit denominators, quarter arithmetic and numerical labels in the original reports."""
import json
import logging
from pathlib import Path
import re

import numpy as np
import pandas as pd
from statsmodels.stats.multitest import multipletests

from deep_dive_data import DATA, games, read_boxes, regression, save, sides
from verify_spread import LINES

HTML = Path(".local/spread-research-2026-12-02/report.html")


def check_charts(results):
    html = HTML.read_text()
    parsed = [list(map(float,re.findall(r"(?:v|lo|hi|hv|hlo|hhi): (-?[0-9.]+)",r))) for r in
              re.findall(r'\{ name: "[^"\n]+", v: [^}]+}',html)]
    d,h = [results[k] for k in ["discovery","holdout"]]
    q,b = d["Q1"], d["Q3"]["b2b_price_vs_cost"]
    def triple(r):
        return [r["coef"],*r["ci95"]]
    expected = [[q["H2"][s+"_slope"],*q["H2"][s+"_ci95"]] for s in ["market","margin"]]
    expected += [triple(b[s]) for s in ["market","actual"]]
    expected += [triple(v) for v in [q["H1"],q["robustness"]["open_line"],*q["S3"].values(),
                 d["Q3"]["H1_odds_api_seasons_only"],h["Q1"]["H1"],q["robustness"]["abs_spread_le_15"]]]
    for pos in [0,3,2,1,4,5]:
        expected.append(triple(list(d["Q2"]["features"].values())[pos])+triple(list(h["Q2"]["features"].values())[pos]))
    assert len(parsed)==len(expected)
    errors = []
    for i,(row,raw) in enumerate(zip(parsed,expected,strict=True)):
        for j,(a,exact) in enumerate(zip(row,raw,strict=True)):
            correct = round(exact,3)
            if a!=correct:
                errors.append({"row":i+1,"element":j+1,"html":a,"json_rounded":correct,"exact":exact})
    return {"numeric_chart_constants":sum(map(len,parsed)),"different_at_three_decimals":errors}


def main():
    orig = json.loads(Path("ml/spread_results.json").read_text())
    f=sides()
    all_games=games(f)
    g=all_games.merge(pd.read_parquet(LINES),on="game_id",validate="one_to_one")
    g=g[g.publishable.eq(1) & g.neutral_site.eq(0) & g.close_spread.notna()].copy()
    g["r"]=g.margin+g.close_spread
    d=g[g.season.lt("2024-25")].copy()
    d["b2b"]=d.away_is_b2b-d.home_is_b2b
    q=d[d.home_q1.notna()].copy()
    quarter={}
    for k,arm,orient in [("large",q[q.band.eq("large")],True),("no_edge",q[q.band.eq("none")],False)]:
        m=[((arm[f"home_q{i}"]-arm[f"away_q{i}"])*(np.sign(arm.ra) if orient else 1)).mean() for i in range(1,5)]
        quarter[k]={"n":len(arm),"means":m,"percent":(100*np.array(m)/sum(m)).tolist()}
    boxes=read_boxes(f)
    hist=boxes[boxes.fga.notna()].copy()
    hist["opp_efg"]=hist.groupby("game_id").efg.transform("sum")-hist.efg
    hist["delta"]=hist.opp_efg-hist.groupby(["team_id","season"]).opp_efg.transform(lambda s:s.shift().rolling(10,min_periods=5).mean())
    disc=hist[hist.game_id.isin(set(d.game_id))]
    # Regulation-only scores must add exactly to each final; for OT, regulation scores must be tied.
    mins=[]
    for path in sorted((DATA/"shooting").glob("team_boxscores_*.csv")):
        mins.append(pd.read_csv(path,usecols=["game_id","side","minutes"],dtype=str))
    row=pd.concat(mins).query("side=='home'").drop_duplicates("game_id").rename(columns={"game_id":"external_id"})
    q=q.merge(row,on="external_id",how="left",validate="one_to_one")
    def check(r):
        if pd.isna(r.minutes): return "no_minutes"
        mins=int(str(r.minutes).split(":")[0])
        h=sum(r[f"home_q{i}"] for i in range(1,5))
        a=sum(r[f"away_q{i}"] for i in range(1,5))
        if mins==240: return "reg_ok" if (h,a)==(r.home_team_score,r.away_team_score) else "reg_inconsistent"
        if mins>240: return "ot_ok" if h==a and h<=min(r.home_team_score,r.away_team_score) else "ot_inconsistent"
        return "unknown_minutes"
    q["quarter_check"]=q.apply(check,axis=1)
    bad=q[q.quarter_check.str.endswith("inconsistent")]
    valid=q[q.quarter_check.str.endswith("_ok") & q.band.eq("large")]
    m=[((valid[f"home_q{i}"]-valid[f"away_q{i}"])*np.sign(valid.ra)).mean() for i in range(1,5)]
    check_f3={}
    facts=json.loads(Path("ml/spread_verification_facts.json").read_text())
    for k in ["discovery","holdout"]:
        p=[v["p"] for v in facts[k]["Q2"].values()]
        p[2]=facts[k]["F3_own_possessions"]["p"]
        p[4]=1
        check_f3[k]=multipletests(p,method="holm")[1].tolist()
    sanity=g.groupby("season").agg(mean_home_close=("close_spread","mean"),mean_residual=("r","mean")).to_dict("index")
    save("ml/spread_report_audit_facts.json",{"season_sanity":sanity,"charts":check_charts(orig),
         "adjusted_b2b_difference":regression("r ~ b2b + d_strength + C(season)",d,"b2b"),
         "quarter":{"groups":quarter,"source_games":len(q),"first":q.date.min(),"last":q.date.max(),
                    "quarter_check":q.quarter_check.value_counts().to_dict(),"inconsistent_ids":bad.game_id.tolist(),
                    "large_quality_checked":{"n":len(valid),"percent":(100*np.array(m)/sum(m)).tolist()}},
         "baseline_opp_efg":{"all_side_n":hist.delta.count(),"all_seasons_pp":100*hist.delta.mean(),
                             "same_discovery_side_n":disc.delta.count(),"same_discovery_pp":100*disc.delta.mean()},
         "Q2_holm_own_possessions_F5_reserved":check_f3})
    logging.info("Compared all chart constants and %d quarter-bearing cards",len(q))


if __name__=="__main__":
    logging.basicConfig(level=logging.INFO)
    main()
