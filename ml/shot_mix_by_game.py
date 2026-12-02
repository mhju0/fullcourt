"""Score each team's shot locations at the previous season's rates. Local computation only."""
import numpy as np
import pandas as pd

from deep_dive_data import DATA

FIELDS = ["GAME_ID", "GAME_EVENT_ID", "SHOT_ZONE_BASIC", "SHOT_TYPE", "SHOT_ATTEMPTED_FLAG", "SHOT_MADE_FLAG"]
BIN = ["zone", "three"]
COUNTS = ["fga", "fgm", "fg3a", "fg3m"]


def zone_counts(season, regular_ids):
    all_teams = []
    for path in sorted((DATA / "shots" / season).glob("*.csv.gz")):
        raw = pd.read_csv(path, usecols=FIELDS, dtype={"GAME_ID": str})
        raw = raw.loc[raw.GAME_ID.isin(regular_ids) & raw.SHOT_ATTEMPTED_FLAG.eq(1)].copy()
        if raw.duplicated(["GAME_ID","GAME_EVENT_ID"]).any():
            raise ValueError(f"Duplicate shot in {path}")
        raw["three"] = raw.SHOT_TYPE.map({"2PT Field Goal":0,"3PT Field Goal":1})
        assert raw.three.notna().all()
        raw["zone"] = raw.SHOT_ZONE_BASIC.fillna("unknown")
        raw["fg3m"] = raw.three * raw.SHOT_MADE_FLAG
        raw = raw.groupby(["GAME_ID", *BIN]).agg(fga=("three","size"), fgm=("SHOT_MADE_FLAG","sum"),
                                                 fg3a=("three","sum"), fg3m=("fg3m","sum")).reset_index()
        raw["team_abbr"] = path.name.split(".")[0]
        if not raw.empty:
            all_teams.append(raw)
    return pd.concat(all_teams,ignore_index=True).rename(columns={"GAME_ID":"external_id"})


def panel_for_years(box, years):
    result, coverage = [], {}
    warmup = years[0]-1
    for year in [warmup,*years]:
        season = f"{year}-{str(year+1)[-2:]}"
        b = box.loc[box.season.eq(season)]
        raw = zone_counts(season,set(b.external_id))
        if year != warmup:
            rated = raw.merge(previous,on=BIN,how="left",validate="many_to_one")
            rated["rate"] = rated.rate.fillna(rated.three.map(fallback))
            assert rated.rate.notna().all()
            rated["expected"] = rated.fga*rated.rate*(1+.5*rated.three)
            row = rated.groupby(["external_id","team_abbr"])[[*COUNTS,"expected"]].sum().reset_index()
            both = b.merge(row,on=["external_id","team_abbr"],suffixes=("_box",""),validate="one_to_one",how="left")
            ok = np.logical_and.reduce([both[c].eq(both[c+"_box"]) for c in COUNTS]) & both.points.eq(both.team_score)
            checked = both.loc[ok].copy()
            checked = checked[checked.groupby("game_id").game_id.transform("size").eq(2)].copy()
            checked["location"] = 100*checked.expected/checked.fga
            checked["actual"] = 100*(checked.fgm+.5*checked.fg3m)/checked.fga
            checked["making"] = checked.actual-checked.location
            pivot = checked.pivot(index="game_id",columns="is_home",values=["location","actual","making"])
            game = pd.DataFrame({c:pivot[c][1]-pivot[c][0] for c in ["location","actual","making"]})
            result.append(game.astype(float))
            coverage[season] = {"regular":b.game_id.nunique(),"both_boxes_match":len(game),
                                "attempts":int(checked.fga.sum())}
        base = raw.groupby(BIN)[["fga","fgm"]].sum()
        previous = (base.fgm/base.fga).rename("rate").reset_index()
        by_type = base.groupby("three").sum()
        fallback = by_type.fgm/by_type.fga
    return pd.concat(result).reset_index(), coverage
