"""Run the registered family in order: discovery, commit, then holdout. No network or database."""
import argparse
import hashlib
import json
import logging
from pathlib import Path
import subprocess

import numpy as np
import pandas as pd
from statsmodels.stats.multitest import multipletests

from deep_dive_data import DATA, digest, frozen_inputs, games, read_boxes, regression, save, sides
from previous_minutes_live import live_games
from shot_mix_by_game import panel_for_years

CONTROLS = "d_strength + home_is_b2b + away_is_b2b + C(home_team_id) + C(away_team_id) + C(season)"
IDS = ["homecoming","road_sequence","schedule_density","overtime_turnaround","altitude_turnaround","shot_mix","previous_minutes"]
PROTOCOL = "1aea7bb8"


def model(d, effect, target="margin", extra=""):
    formula = f"{target} ~ {effect} + {CONTROLS}" + extra
    result = regression(formula,d,effect)
    result.update({"formula":formula,"term":effect,"home_win_pct":100*d.margin.gt(0).mean(),
                   "first_date":d.date.min(),"last_date":d.date.max(),
                   "exposure_positive":int(d[effect].gt(0).sum()), "exposure_negative":int(d[effect].lt(0).sum())})
    return result


def historic_minutes(g, b, start, stop):
    odds = pd.read_parquet(DATA/"odds/codex-audit-20261202/independent-lines.parquet",columns=["game_id","close_spread"])
    e = g[g.season.between(start,stop) & g.band.ne("none")].merge(odds,on="game_id",validate="one_to_one")
    e["tired_id"] = np.where(e.ra.gt(0),e.away_team_id,e.home_team_id)
    e = e.merge(b[["game_id","team_id","prev5min","median5min"]].rename(columns={"team_id":"tired_id"}),
                on=["game_id","tired_id"],validate="one_to_one",how="left")
    e["oriented"] = (e.margin+e.close_spread)*np.sign(e.ra)
    return e, {"eligible_edges":len(e),"edges_with_close":int(e.oriented.notna().sum())}


def minutes_model(e,cov):
    d = e.dropna(subset=["oriented","prev5min","median5min"]).copy()
    d["heavy"] = d.prev5min.gt(d.median5min).astype(int)
    d["magnitude"] = d.ra.abs()
    formula = "oriented ~ heavy + magnitude + C(season)"
    out = regression(formula,d,"heavy")
    out.update({"formula":formula,"term":"heavy","exposure_positive":int(d.heavy.sum()),"coverage":cov,
                "first_date":d.date.min(),"last_date":d.date.max(),
                "group_means":{str(k):float(v.oriented.mean()) for k,v in d.groupby("heavy")}})
    return out


def run(stage):
    pin = frozen_inputs()
    f = sides()
    g = games(f)
    g = g[g.publishable.eq(1) & g.neutral_site.eq(0) & g.d_strength.notna()].copy()
    years = list(range(2002,2018) if stage=="discovery" else range(2018,2026))
    d = g[g.season.str[:4].astype(int).isin(years)].copy()
    d["return_home"] = d.home_prior_road.ge(4).astype(int)
    d["away_margin"] = -d.margin
    d["late_road"] = d.away_road_streak.ge(4).astype(int)
    d["four_in_six_diff"] = d.away_is_4in6-d.home_is_4in6
    home_ot,away_ot = d.home_prior_ot.gt(0).astype(int),d.away_prior_ot.gt(0).astype(int)
    d["ot_diff"] = away_ot-home_ot
    d["ot_on_b2b_diff"] = away_ot*d.away_is_b2b-home_ot*d.home_is_b2b
    d["altitude"] = d.away_alt_mult.gt(1.1).astype(int)
    d["high_on_b2b"] = d.altitude*d.away_is_b2b
    d["per_five_rest"] = d.ra/5
    result = {
        "homecoming":model(d,"return_home"),
        "road_sequence":model(d[d.away_road_streak.eq(1) | d.late_road.eq(1)],"late_road","away_margin"),
        "schedule_density":model(d,"four_in_six_diff"),
        "overtime_turnaround":model(d,"ot_on_b2b_diff",extra=" + ot_diff"),
        "altitude_turnaround":model(d,"high_on_b2b",extra=" + altitude" if d.groupby("home_team_id").altitude.nunique().max()>1 else "")}
    result["road_sequence"]["stored_streak_differs_from_fixtures"] = int(d.away_road_streak.ne(d.away_physical_streak).sum())
    b = read_boxes(f)
    shot,coverage = panel_for_years(b,years)
    shot = d.merge(shot,on="game_id",validate="one_to_one")
    loc = model(shot,"per_five_rest","location")
    loc["same_games_actual"] = model(shot,"per_five_rest","actual")
    loc["same_games_making"] = model(shot,"per_five_rest","making")
    loc["coverage"] = coverage
    assets = sorted(p for yr in [years[0]-1,*years] for p in (DATA/"shots"/f"{yr}-{str(yr+1)[-2:]}").glob("*.csv.gz"))
    loc["shot_cache_sha256"] = hashlib.sha256("".join(f"{p}:{digest(p)}\n" for p in assets).encode()).hexdigest()
    loc["eligible_before_shot_check"] = len(d)
    result["shot_mix"] = loc
    if stage=="discovery":
        minutes = minutes_model(*historic_minutes(g,b,"2007-08","2023-24"))
    else:
        e,cov = live_games()
        minutes = minutes_model(e,cov)
        minutes["previously_seen_2024_26"] = minutes_model(*historic_minutes(g,b,"2024-25","2025-26"))
        minutes["exclude_disputed_game"] = minutes_model(e[e.game_id.ne(118918)],cov)["coef"]
    result["previous_minutes"] = minutes
    adjusted = multipletests([result[k]["p"] for k in IDS],method="holm")[1]
    for k,p in zip(IDS,adjusted,strict=True):
        path = Path(f"ml/{k}_study_facts.json")
        item = result[k]
        item["p_holm_seven"] = float(p)
        data = {"study":k,"registered_commit":PROTOCOL,"historical_provenance":pin}
        if path.exists():
            data = json.loads(path.read_text())
        if stage=="holdout":
            committed = json.loads(subprocess.check_output(["git","show",f"HEAD:{path}"]))
            if committed["discovery"] != data.get("discovery"):
                raise ValueError(f"Discovery is not frozen for {k}")
        if stage=="discovery" and "holdout" in data and item != data.get(stage):
            raise ValueError("Discovery changed after holdout. Use a separate research record.")
        data[stage] = item
        if "holdout" in data:
            a,brow = data["discovery"],data["holdout"]
            data["replicated"] = bool(max(a["p_holm_seven"],brow["p_holm_seven"])<.05 and a["coef"]*brow["coef"]>0)
        save(path,data)
        logging.info("%s %s: %d games, %.4f, Holm p %.4g",stage,k,item["n"],item["coef"],p)


if __name__=="__main__":
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("stage",choices=["discovery","holdout"])
    run(cli.parse_args().stage)
