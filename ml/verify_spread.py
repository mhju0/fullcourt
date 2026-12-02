"""Independent spread audit. Does not import either original spread producer."""
import json
import logging
from pathlib import Path

import numpy as np
import pandas as pd
from scipy import stats
import statsmodels.api as sm
from statsmodels.stats.multitest import multipletests
from statsmodels.stats.sandwich_covariance import cov_cluster_2groups

from deep_dive_data import DATA, WORK, frozen_inputs, games, read_boxes, regression, save, sides

FEATURES = ["favorite", "prev_depth", "prev_pace", "prev_tpa", "missing_minutes", "is_b2b"]
LINES = DATA / "odds/codex-audit-20261202/independent-lines.parquet"


def cluster_boot(frame, rng, cluster="date"):
    # The same resampled clusters fit both slopes, with season demeaning at every draw.
    variables = frame[["rest_advantage", "d_strength", "market", "margin"]].to_numpy()
    x, z, m, y = variables.T
    sums = np.column_stack([np.ones(len(x)),x,z,m,y,x*x,z*z,x*z,x*m,z*m,x*y,z*y])
    labels = frame.date if cluster=="date" else frame.season + ":" + frame[cluster].astype(str)
    codes, keys = pd.factorize(labels)
    totals = np.zeros((len(keys),sums.shape[1]))
    np.add.at(totals,codes,sums)
    season_id = pd.factorize(frame.loc[~labels.duplicated(),"season"])[0]

    def solve(weights):
        s = np.zeros((max(season_id)+1,sums.shape[1]))
        np.add.at(s,season_id,totals*weights[:,None])
        n,x,z,m,y,xx,zz,xz,xm,zm,xy,zy = s.T
        a,b,c = [(v - w/n).sum() for v,w in [(xx,x*x),(xz,x*z),(zz,z*z)]]
        u,v = (xm-x*m/n).sum(), (zm-z*m/n).sum()
        w,t = (xy-x*y/n).sum(), (zy-z*y/n).sum()
        return np.array([(c*u-b*v)/(a*c-b*b),(c*w-b*t)/(a*c-b*b)])
    est = solve(np.ones(len(keys)))
    draws = np.array([solve(np.bincount(rng.choice(len(keys),len(keys)),minlength=len(keys))) for _ in range(1000)])
    return {"market":est[0],"actual":est[1],"difference":est[1]-est[0],
            "market_ci":np.quantile(draws[:,0],[.025,.975]).tolist(),
            "actual_ci":np.quantile(draws[:,1],[.025,.975]).tolist(),
            "difference_ci":np.quantile(draws[:,1]-draws[:,0],[.025,.975]).tolist(),("date_clusters" if cluster=="date" else "team_season_clusters"):len(keys)}


def means(s):
    n = len(s)
    m, se = s.mean(), s.std()/np.sqrt(n)
    return {"n":n,"mean":m,"ci95":[m-1.96*se,m+1.96*se]}


def tables(d, rng, orig):
    d = d.sort_values("date",kind="stable")
    e = d[d.band.ne("none")].copy()
    h = regression("residual ~ rest_advantage", d, "rest_advantage")
    h2 = cluster_boot(d,rng)
    s1 = e.loc[e.oriented.ne(0),"oriented"].gt(0)
    ci = stats.binomtest(s1.sum(),len(s1)).proportion_ci()
    s2 = {k:dict(means(x.oriented),cover=x.loc[x.oriented.ne(0),"oriented"].gt(0).mean()) for k,x in e.groupby("band")}
    called = d[d.called.eq(1)]
    q2 = {}
    old = list(orig["Q2"]["features"].values())
    errors = {}
    for name, prior in zip(FEATURES,old,strict=True):
        feat = e.dropna(subset=[name]).copy()
        series = feat[name]
        feat["feature"] = series if name in ["favorite","is_b2b"] else (series-series.mean())/series.std()
        q2[name] = regression("oriented ~ feature + magnitude + C(season)",feat,"feature")
        errors[name] = max(abs(q2[name][k]-prior[k]) for k in ["n","coef","p","se"])
    for row,p,prior in zip(q2.values(),multipletests([r["p"] for r in q2.values()],method="holm")[1],old,strict=True):
        row["p_holm"] = p
        errors["holm_and_intervals"] = max(errors.get("holm_and_intervals",0),abs(p-prior["p_holm"]),
                                           *abs(np.array(row["ci95"])-prior["ci95"]))
    p3 = e.dropna(subset=["prev_poss"]).copy()
    p3["feature"] = (p3.prev_poss-p3.prev_poss.mean())/p3.prev_poss.std()
    strict_pace = regression("oriented ~ feature + magnitude + C(season)",p3,"feature")
    raw_called = d.rest_advantage.round(2).ge(.5)
    return {"H1":h,"H2":h2,"H2_second_seed":cluster_boot(d,np.random.default_rng(72137)),
            "H2_role_bootstrap":{role:cluster_boot(d,np.random.default_rng(72137),role+"_team_id") for role in ["home","away"]},
            "S1":{"covered":s1.sum(),"decided":len(s1),"rate":s1.mean(),"pushes":len(e)-len(s1),"ci95":list(ci)},
            "S2":{"called":means(called.residual),"called_rate":called.loc[called.residual.ne(0),"residual"].gt(0).mean(),
                  "different_calls":int((raw_called!=d.called).sum()),"bands":s2},
            "Q2":q2,"Q2_max_error":errors,"F3_own_possessions":strict_pace}


def sensitivities(g):
    base = g[g.publishable.eq(1) & g.neutral_site.eq(0)].copy()
    out = {}
    for title,d in {"ordinary":base, "retain_neutral_ex_bubble":g[g.publishable.eq(1)],
                    "all_regular_including_bubble":g,"drop_both_pandemic_seasons":base[~base.season.isin(["2019-20","2020-21"])]}.items():
        out[title] = regression("residual ~ rest_advantage",d,"rest_advantage")
    out["franchise_fixed_effects"] = regression("residual ~ rest_advantage + C(home_team_id) + C(away_team_id) + C(season)",
                                                base,"rest_advantage")
    for name, group in base.groupby(pd.cut(base.close_spread.abs(),[-1,3,7,12,np.inf]),observed=True):
        out["abs_spread_"+str(name)] = regression("residual ~ rest_advantage",group,"rest_advantage")
    paired = base.dropna(subset=["open_spread"]).assign(opener=lambda d:d.margin+d.open_spread,
                                                        movement=lambda d:d.close_spread-d.open_spread)
    for y in ["opener","residual","movement"]:
        out["paired_"+y] = regression(y+" ~ rest_advantage",paired,"rest_advantage") if len(paired) else None
    fit = sm.OLS(base.residual,sm.add_constant(base.rest_advantage)).fit()
    hc = pd.factorize(base.season+":"+base.home_team_id.astype(str))[0]
    ac = pd.factorize(base.season+":"+base.away_team_id.astype(str))[0]
    cov,home,away = cov_cluster_2groups(fit,hc,ac)
    for k,c in [("home_team_season",home),("away_team_season",away),("crossed_home_away_team_season",cov)]:
        se = float(np.sqrt(c[1,1]))
        out[k] = {"n":len(base),"coef":fit.params.iloc[1],"se":se,"ci95":[fit.params.iloc[1]+i*1.96*se for i in [-1,1]]}
    rng = np.random.default_rng(20261203)
    groups = list(base.groupby("season").indices.values())
    x = base.rest_advantage.to_numpy()
    y = (base.residual-base.residual.mean()).to_numpy()
    divisor = ((x-x.mean())**2).sum()
    perm = []
    for _ in range(999):
        xx = x.copy()
        for group in groups:
            xx[group] = rng.permutation(x[group])
        perm.append(xx @ y / divisor)
    null = np.array(perm)
    out["placebo"] = {"draws":len(null),"median":np.median(null),"null95":np.quantile(null,[.025,.975]).tolist(),
                      "observed":fit.params.iloc[1],"p_randomization":(1+sum(abs(null)>=abs(fit.params.iloc[1])))/1000}
    return out


def hand_checks(d, panel):
    rows = []
    for _,g in d.dropna(subset=["prev_depth","missing_minutes"]).sample(n=5,random_state=2412).iterrows():
        team = panel[(panel.team_id==g.tired_id) & (panel.season==g.season) & panel.fga.notna()]
        past = team[team.date.lt(g.date)].sort_values("date").tail(10)
        season = g.season[:4]
        pb = pd.read_csv(DATA/f"shooting/player_boxscores_{season}.csv",usecols=["game_id","side","minutes"],dtype=str)
        depth = []
        for r in past.itertuples():
            raw = pb.loc[pb.game_id.eq(r.external_id) & pb.side.eq(r.side),"minutes"].dropna()
            seconds = sorted([int(m)*60+int(s) for m,s in (t.split(":") for t in raw)],reverse=True)
            depth.append(sum(seconds[7:])/sum(seconds))
        assert abs(np.mean(depth)-g.prev_depth)<1e-9
        assert abs((past.fg3a/past.fga).mean()-g.prev_tpa)<1e-10
        paired = panel[panel.game_id.isin(past.game_id)].groupby("game_id").poss.mean()
        assert abs(paired.mean()-g.prev_pace)<1e-9
        rows.append({"id":g.game_id,"external_id":g.external_id,"date":g.date,"tired":int(g.tired_id),
                     "side":"away" if g.ra>0 else "home","previous_ids":past.game_id.tolist(),
                     "last_date":past.date.max(),"depth":g.prev_depth,"pace":g.prev_pace,"three_rate":g.prev_tpa,
                     "missing":g.missing_minutes,"rest":g.ra,"margin":g.margin})
    return rows


def main():
    pin = frozen_inputs()
    f = sides()
    game = games(f)
    ff = f[f.game_type.eq("regular")].copy()
    grp = ff.groupby(["team_id","season"])
    assert not ff.duplicated(["team_id","date"]).any()
    ff["strength"] = (grp.won.cumsum()-ff.won+4)/(grp.cumcount()+8)
    s = ff.pivot(index="game_id",columns="is_home",values="strength")
    sdiff = s[1]-s[0]
    strength_error = (game.set_index("game_id").d_strength-sdiff).abs().max()
    pan = read_boxes(f)
    g = game.merge(pd.read_parquet(LINES), on="game_id",validate="one_to_one")
    g = g[g.close_spread.notna() & g.rest_advantage.notna()].copy()
    g["residual"] = g.margin+g.close_spread
    g["market"] = -g.close_spread
    g["magnitude"] = g.ra.abs()
    orient = np.where(g.ra>0,1,-1)
    g["oriented"] = orient*g.residual
    g["favorite"] = (orient*g.close_spread<0).astype(int)
    g["tired_id"] = np.where(orient>0,g.away_team_id,g.home_team_id)
    av = pd.read_csv(DATA/"availability_by_game.csv")
    bcols = ["game_id","team_id","prev_depth","prev_pace","prev_poss","prev_tpa","is_b2b"]
    g = g.merge(pan[bcols].rename(columns={"team_id":"tired_id"}),validate="one_to_one",how="left",on=["game_id","tired_id"])
    g = g.merge(av.rename(columns={"team_id":"tired_id"}),validate="one_to_one",how="left",on=["game_id","tired_id"])
    orig = json.loads(Path("ml/spread_results.json").read_text())
    out = {"frozen_inputs":pin,"strength_max_abs_diff":strength_error,
           "max_rest_gap_rounding_diff":(g.ra-g.rest_advantage).abs().max(),"nonneutral_unpublishable":int(
               (g.neutral_site.eq(0) & g.publishable.eq(0)).sum()), "regular_matched_sides":int(pan.fga.notna().sum()),
           "box_score_disagreements":int((pan.fga.notna() & pan.points.ne(pan.team_score)).sum())}
    rng = np.random.default_rng(20261202)
    for k,subset in [("discovery",g[g.season.lt("2024-25")]),("holdout",g[g.season.ge("2024-25")])]:
        d = subset[subset.neutral_site.eq(0) & subset.publishable.eq(1)].copy()
        out[k] = tables(d,rng,orig[k])
        out[k]["sensitivity"] = sensitivities(subset)
        if k=="discovery":
            out["five_box_checks"] = hand_checks(d[d.band.ne("none")],pan)
    save("ml/spread_verification_facts.json",out)
    logging.info("Replicated discovery n=%d, slope=%.6f",out["discovery"]["H1"]["n"],out["discovery"]["H1"]["coef"])


if __name__=="__main__":
    logging.basicConfig(level=logging.INFO)
    main()
