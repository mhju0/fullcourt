"""Prior minutes and closing residual for the frozen 2026–27 holdout."""
import json
import re

import numpy as np
import pandas as pd

from deep_dive_data import classify, digest
from spread_summary_cache import SNAPSHOT, cached

ESPN = {"GS":"GSW","NO":"NOP","WSH":"WAS","SA":"SAS","UTAH":"UTA","NY":"NYK"}


def line(value):
    if value is None:
        return np.nan
    return 0. if value.upper() in {"PK","PICK","EVEN"} else float(value.replace("−","-"))


def live_games():
    snap = json.loads(SNAPSHOT.read_bytes())
    teams = {t["id"]:t["abbreviation"] for t in snap["teams"]}
    scores = {(r["game_id"],r["team_id"]):float(r["score"]) for r in snap["fatigue"]}
    fixtures, history = [], []
    for game in snap["games"]:
        if game["game_type"] != "regular" or game["status"] != "final":
            continue
        gid = game["id"]
        event = int(game["external_id"].split("-")[-1])
        doc = cached(event) or {}
        comp = (doc.get("header",{}).get("competitions") or [{}])[0]
        box = {t["team"]["id"]:t for t in doc.get("boxscore",{}).get("players",[])}
        sides = {t["homeAway"]:t for t in comp.get("competitors",[])}
        valid = len(sides)==2 and comp.get("status",{}).get("type",{}).get("completed",False)
        for side,t in sides.items():
            abbr = t["team"]["abbreviation"]
            valid &= (ESPN.get(abbr,abbr)==teams[game[side+"_team_id"]] and int(t["score"])==game[side+"_score"])
        odds = next((b for b in doc.get("pickcenter",[]) if "draft" in b["provider"]["name"].lower()),{})
        pts = odds.get("pointSpread",{})
        close,opp = [line(pts.get(k,{}).get("close",{}).get("line")) for k in ["home","away"]]
        clean_close = close if valid and close==-opp else np.nan
        date = game["date"][:10]
        fixtures.append({"game_id":gid,"date":date,"instant":comp.get("date",""),"season":game["season"],
                         "game_type":"regular","neutral_site":int(game["neutral_site"]),
                         "home_score_load":scores[gid,game["home_team_id"]],"away_score_load":scores[gid,game["away_team_id"]],
                         "home_team_id":game["home_team_id"],"away_team_id":game["away_team_id"],
                         "close":clean_close,"matched_summary":valid,"margin":game["home_score"]-game["away_score"]})
        for side in ["home","away"]:
            total = np.nan
            info = sides.get(side,{})
            sheet = box.get(info.get("team",{}).get("id"),{}).get("statistics",[])
            if valid and sheet:
                table = sheet[0]
                m,p = [table["labels"].index(k) for k in ["MIN","PTS"]]
                played = [ath["stats"] for ath in table["athletes"] if ath.get("stats")]
                if played and all(re.fullmatch(r"\d+(?::\d{2})?",a[m] or "") for a in played):
                    values = [sum(float(n)/60**i for i,n in enumerate(a[m].split(":"))) for a in played]
                    # ESPN reports rounded whole minutes. Check both minutes and player scoring.
                    target = 240+25*(game["overtime_periods"] or 0)
                    if abs(sum(values)-target)<=len(values) and sum(int(a[p]) for a in played)==game[side+"_score"]:
                        total = sum(sorted(values,reverse=True)[:5])
            history.append({"game_id":gid,"date":date,"team_id":game[side+"_team_id"],"top5":total})
    g = classify(pd.DataFrame(fixtures))
    g["matched_summary"] &= g.et_date.eq(g.date)
    g.loc[~g.matched_summary,"close"] = np.nan
    h = pd.DataFrame(history).sort_values(["team_id","date"])
    h.loc[~h.game_id.isin(g.loc[g.matched_summary,"game_id"]),"top5"] = np.nan
    grp = h.groupby("team_id")
    h["prev5min"] = grp.top5.shift()
    h["median5min"] = grp.top5.transform(lambda s:s.shift().expanding(min_periods=5).median())
    g["tired_id"] = np.where(g.ra.gt(0),g.away_team_id,g.home_team_id)
    g["oriented"] = (g.margin+g.close)*np.sign(g.ra)
    g = g.merge(h.rename(columns={"team_id":"tired_id"}),on=["game_id","tired_id","date"],validate="one_to_one")
    coverage = {"frozen_finals":len(g),"snapshot_sha256":digest(SNAPSHOT),"matched_fixture":int(g.matched_summary.sum()),
                "number_of_complete_side_boxes":int(h.top5.notna().sum()),"labeled_close":int(g.close.notna().sum())}
    e = g[g.publishable.eq(1) & g.neutral_site.eq(0) & g.band.ne("none")].copy()
    coverage["eligible_edges"] = len(e)
    coverage["edges_with_close"] = int(e.oriented.notna().sum())
    return e,coverage
