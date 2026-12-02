"""Independently reconstruct the two archives. Detailed comparisons stay in the odds cache."""
from collections import Counter
from datetime import date
from pathlib import Path
import json
import logging
import re

import numpy as np
from openpyxl import load_workbook
import pandas as pd

from deep_dive_data import DATA, WORK, classify, digest, frozen_inputs, save, sides
from spread_summary_cache import CACHE, cached, comparison_sample

ODDS = DATA / "odds"
KEY = ["date", "home", "away"]
CITIES = """Atlanta ATL,Boston BOS,Brooklyn BKN,NewJersey BKN,Charlotte CHA,Chicago CHI,Cleveland CLE,
Dallas DAL,Denver DEN,Detroit DET,GoldenState GSW,Houston HOU,Indiana IND,LAClippers LAC,LALakers LAL,
Memphis MEM,Miami MIA,Milwaukee MIL,Minnesota MIN,NewOrleans NOP,NewYork NYK,OklahomaCity OKC,Seattle OKC,
Orlando ORL,Philadelphia PHI,Phoenix PHX,Portland POR,Sacramento SAC,SanAntonio SAS,Toronto TOR,Utah UTA,Washington WAS"""
ALIASES = dict(pair.strip().split() for pair in CITIES.split(","))
ESPN = {"GS": "GSW", "NY": "NYK", "NO": "NOP", "WSH": "WAS", "SA": "SAS", "UTAH": "UTA"}


def sbr_archive():
    records, flags, conflicts, dates, aliases = [], [], [], {}, Counter()
    symbols = Counter()
    for file in sorted((ODDS / "sbr-wayback-20230123").glob("*.xlsx")):
        season = re.search(r"\d{4}-\d{2}", file.name).group()
        book = load_workbook(file, read_only=True, data_only=True)
        it = iter(book.active.values)
        header = next(it)
        rows = [dict(zip(header, row)) for row in it if row[0] is not None]
        assert len(rows) % 2 == 0
        year = int(season[:4])
        previous = None
        for row in rows:
            month, day = divmod(int(row["Date"]), 100)
            if previous == 12 and month == 1:
                year += 1
            row["key"] = str(date(year, month, day))
            previous = month
        dates[season] = [rows[0]["key"], rows[-1]["key"], len(rows)//2]
        for i in range(0, len(rows), 2):
            a, h = rows[i:i+2]
            assert (a["VH"], h["VH"]) in {("V", "H"), ("N", "N"), ("V", "N"), ("N", "H")}
            row = {"home": ALIASES[h["Team"].replace(" ", "")], "away": ALIASES[a["Team"].replace(" ", "")],
                   "hs": h["Final"], "vs": a["Final"], "season_sbr": season}
            for side in [a,h]:
                aliases[(season,side["Team"],ALIASES[side["Team"].replace(" ","")])] += 1
            if h["key"] != a["key"]:
                conflicts.append([season, i, a["key"], h["key"], row["away"], row["home"]])
            for kind in ["Open", "Close"]:
                pair = []
                for team in [a, h]:
                    token = str(team[kind]).strip().casefold()
                    if token in {"pk", "p", "pick"}:
                        symbols[(kind, token)] += 1
                        pair.append(0.)
                    else:
                        try:
                            pair.append(float(token))
                        except ValueError:
                            symbols[(kind, token)] += 1
                            pair.append(np.nan)
                candidates = [k for k, x in enumerate(pair) if x < 70]
                totals = [x for x in pair if x >= 70]
                s = np.nan if len(candidates) != 1 else pair[candidates[0]] * [1, -1][candidates[0]]
                t = totals[0] if len(totals) == 1 else np.nan
                reason = []
                if len(candidates) != 1:
                    reason.append(["neither below 70", "", "both below 70"][len(candidates)])
                if abs(s) > 25:
                    reason.append("spread above 25")
                if any(x < 150 for x in totals):
                    reason.append("total below 150")
                if reason:
                    flags.append([season, i+2, a["key"], row["away"], row["home"], kind,
                                  str(a[kind]), str(h[kind]), ", ".join(reason)])
                row[kind] = s
                row[kind+"Total"] = t
            for n, quarter in enumerate(["1st", "2nd", "3rd", "4th"], 1):
                row[f"home_q{n}"], row[f"away_q{n}"] = h[quarter], a[quarter]
            records.extend(dict(row, date=d) for d in set([a["key"], h["key"]]))
        book.close()
    pd.DataFrame(flags, columns=["season","excel_row","date","away","home","column","visitor_value","home_value","flags"]).to_csv(CACHE/"sbr-exceptions.csv", index=False)
    return pd.DataFrame(records), {"source_ranges": dates, "exception_count_by_flag": dict(Counter(
        item for r in flags for item in r[-1].split(", "))), "exception_fields": len(flags), "date_conflicts": conflicts,
        "tokens": {"/".join(k): v for k, v in symbols.items()},
        "mapped_franchise_rows": {name: sum(n for (s,t,_),n in aliases.items() if t==name)
                                  for name in ["Seattle","NewJersey","Charlotte","NewOrleans"]}}


def modern_archive():
    folder = ODDS / "hoopr-betting-lines-20261202"
    odds = pd.read_parquet(folder/"closing_lines_odds_api.parquet")
    cols = ["game_id","start_date","home_abbreviation","away_abbreviation","home_score","away_score"]
    schedule = pd.concat([pd.read_parquet(f, columns=cols) for f in folder.glob("nba_schedule_*.parquet")])
    m = odds.merge(schedule.drop_duplicates("game_id"), on="game_id", how="left", validate="one_to_one")
    day = pd.to_datetime(m.start_date, utc=True).dt.tz_convert("America/New_York").dt.strftime("%Y-%m-%d")
    # Verify the full schedule crosswalk with the same ET date helper as the site's board.
    known = m.start_date.notna()
    et = classify(pd.DataFrame({"game_id":m.loc[known,"game_id"],"instant":m.loc[known,"start_date"],
          "season":"", "game_type":"regular","date":day[known],"home_score_load":0,"away_score_load":0,"neutral_site":0}))
    assert et.et_date.eq(et.date).all()
    m = m.assign(date=day, home=m.home_abbreviation.replace(ESPN), away=m.away_abbreviation.replace(ESPN))
    nonpick = odds[odds.home_point.notna() & odds.home_point.ne(0)]
    return m.rename(columns={"game_id":"espn_id"}), {
        "n":len(odds),"known_et_keys":int(known.sum()),"nonpick":len(nonpick),
        "favorite_sign_disagreements":int((nonpick.home_point.lt(0)!=nonpick.home_favorite).sum()),
        "other_field_is_negative_home_point":int(nonpick.home_team_spread.eq(-nonpick.home_point).sum())}


def check_sample(frame):
    details = []
    for event in comparison_sample(reserves=True):
        if sum(pd.notna(r["espn_close"]) for r in details) >= 20:
            break
        row = frame.loc[frame.espn_id.eq(event)].iloc[0]
        doc = cached(event)
        odds = next((p for p in (doc or {}).get("pickcenter",[]) if "draft" in p["provider"]["name"].lower()), {})
        points = odds.get("pointSpread",{}).get("home",{})
        close = pd.to_numeric(points.get("close",{}).get("line"), errors="coerce")
        recap = (doc or {}).get("article") or {}
        team = {s["homeAway"]:s for s in (doc or {}).get("header",{}).get("competitions",[{}])[0].get("competitors",[])}
        matches = all(ESPN.get(t["team"]["abbreviation"], t["team"]["abbreviation"])==row[side]
                      and float(t["score"])==row["actual_"+side] for side,t in team.items()) and len(team)==2
        details.append({"espn_id":event,"date":row.date,"home":row.home,"away":row.away,"source_close":row.home_point,
                        "espn_open":points.get("open",{}).get("line"), "espn_close":close,
                        "sign_agrees":bool(np.sign(row.home_point)==np.sign(close)), "verified_fixture":matches,
                        "recap_type":recap.get("type"),"recap":recap.get("headline"),"recap_id":recap.get("gameId")})
    d = pd.DataFrame(details)
    d.to_csv(CACHE/"twenty-sign-checks.csv", index=False)
    return {"ids":d.espn_id.tolist(),"labeled_closes":int(d.espn_close.notna().sum()),"sign_agree":int(d.sign_agrees.sum()),
            "fixtures_match":int(d.verified_fixture.sum()),"recaps":int(d.recap_type.eq("Recap").sum()),
            "exact_lines":int(d.source_close.eq(d.espn_close).sum()),
            "median_abs_diff":float((d.source_close-d.espn_close).abs().median())}


def compare_historical_recaps(frame):
    fixtures = pd.read_csv(DATA/"referee/games.csv", usecols=["event_id","date_et","home_abbr","away_abbr"])
    fixtures = fixtures.rename(columns={"date_et":"date","home_abbr":"home","away_abbr":"away"})
    for side in ["home","away"]:
        fixtures[side] = fixtures[side].replace(ESPN)
    shared = frame[frame.season.le("2021-22") & frame.close_spread.notna()].merge(
        fixtures.drop_duplicates(KEY,keep=False), on=KEY, validate="one_to_one")
    cases = []
    tried = 0
    for game in shared.sort_values("event_id").sample(frac=1,random_state=711).itertuples():
        tried += 1
        source = DATA / "officials" / f"ev-{game.event_id}.json"
        if not source.exists():
            continue
        data = json.loads(source.read_bytes())
        odds = next((x for x in data.get("pickcenter",[]) if x["provider"]["name"]=="consensus"),None)
        recap = data.get("article") or {}
        if not odds or odds.get("spread") is None or not recap.get("headline"):
            continue
        sides = data["header"]["competitions"][0]["competitors"]
        fixture = all(ESPN.get(t["team"]["abbreviation"],t["team"]["abbreviation"])==getattr(game,t["homeAway"])
                      and int(t["score"])==getattr(game,"actual_"+t["homeAway"]) for t in sides)
        espn_home = abs(odds["spread"])*(-1 if odds["homeTeamOdds"].get("favorite") else 1)
        cases.append({"event":game.event_id,"season":game.season,"away":game.away,"home":game.home,
                      "sbr":game.close_spread,"consensus":espn_home,"provider_label":odds.get("details"),
                      "recap":recap["headline"],"fixture_ok":fixture,"same_sign":np.sign(game.close_spread)==np.sign(espn_home)})
        if len(cases)==20:
            break
    result = pd.DataFrame(cases)
    result.to_csv(CACHE/"sbr-twenty-recaps.csv",index=False)
    return {"examined":tried,"with_consensus_and_recap":len(result),"same_sign":int(result.same_sign.sum()),
            "fixture_ok":int(result.fixture_ok.sum()),"events":result.event.tolist()}


def main():
    provenance = frozen_inputs()
    sbr, sbr_stats = sbr_archive()
    hp, hp_stats = modern_archive()
    f = sides()
    f = f[f.game_type.eq("regular") & f.season.ge("2007-08")]
    base = f[f.is_home.eq(1)][["game_id","date","season","neutral_site","team_abbr","team_score","opp_score"]].rename(
        columns={"team_abbr":"home","team_score":"actual_home","opp_score":"actual_away"})
    base = base.merge(f[f.is_home.eq(0)][["game_id","team_abbr"]].rename(columns={"team_abbr":"away"}),validate="one_to_one")
    df = base.merge(sbr.drop_duplicates(KEY,keep=False),on=KEY,how="left",validate="one_to_one").merge(
        hp.drop_duplicates(KEY,keep=False),on=KEY,how="left",validate="one_to_one")
    ok_s = df.actual_home.eq(df.hs) & df.actual_away.eq(df.vs)
    ok_h = df.actual_home.eq(pd.to_numeric(df.home_score)) & df.actual_away.eq(pd.to_numeric(df.away_score))
    old = df.season.le("2021-22")
    df["close_spread"] = df.Close.where(ok_s).where(old,df.home_point.where(ok_h))
    df["open_spread"] = df.Open.where(ok_s & old)
    df["found"] = df.hs.notna().where(old,df.home_score.notna())
    df["bad"] = df.found & ~ok_s.where(old,ok_h)
    df["open_total"] = df.OpenTotal.where(ok_s & old)
    df["close_total"] = df.CloseTotal.where(ok_s).where(old,df.over_under.where(ok_h))
    for c in [f"{side}_q{i}" for side in ["home","away"] for i in range(1,5)]:
        df[c] = df[c].where(ok_s)
    orig = pd.read_csv(ODDS/"closing_lines.csv")
    cols = ["close_spread","open_spread","close_total",*[f"{s}_q{q}" for s in ["home","away"] for q in range(1,5)]]
    x, y = df.set_index("game_id")[cols].sort_index(), orig.set_index("game_id")[cols].sort_index()
    pd.testing.assert_index_equal(x.index,y.index)
    differences = {c:int((~(x[c].eq(y[c]) | (x[c].isna() & y[c].isna()))).sum()) for c in cols}
    df[["game_id",*cols,"open_total"]].to_parquet(CACHE/"independent-lines.parquet",index=False)
    homes = df[df.neutral_site.eq(0)]
    mismatch = homes[homes.bad][["date","home","away","actual_home","actual_away","hs","vs"]]
    mismatch.to_csv(CACHE/"score-mismatches.csv",index=False)
    overlap = df.loc[df.season.isin(["2020-21","2021-22"]) & ok_s & ok_h & df.neutral_site.eq(0)]
    dif = (overlap.Close-overlap.home_point).abs().dropna()
    rates = {}
    for season,g in homes.groupby("season"):
        rates[season] = {"eligible":len(g),"found":int(g.found.sum()),"bad":int(g.bad.sum()),
                         "close":int(g.close_spread.notna().sum()),"pct":round(100*g.close_spread.notna().mean(),2)}
    report = json.loads(Path("ml/spread_join_report.json").read_text())
    fields = dict(eligible="eligible",found="row_found",bad="score_mismatch",close="with_close_spread",pct="matched_pct")
    rates_match = all(r[k]==report["seasons"][s][v] for s,r in rates.items() for k,v in fields.items())
    save("ml/spread_source_audit_facts.json", {
        "provenance":provenance,"sbr":sbr_stats,"hoopr":hp_stats,"per_season":rates,"all_rates_match":rates_match,
        "canonical_column_differences":differences,"mismatches":len(mismatch),"historical_sign_check":compare_historical_recaps(df),
        "duplicate_keys":dict(sbr=int(sbr.duplicated(KEY).sum()),hoopr=int(hp.duplicated(KEY).sum())),
        "overlap":{"n":len(dif),"median_absolute":float(dif.median()),"within_1":int(dif.le(1).sum()),
                   "share_within_1":float(dif.le(1).mean())},"espn_20":check_sample(df),
        "raw_sha256":{p.name:digest(p) for p in sorted((ODDS/"sbr-wayback-20230123").glob("*.xlsx"))}
                      | {p.name:digest(p) for p in sorted((ODDS/"hoopr-betting-lines-20261202").glob("*.parquet"))}})
    logging.info("All season counts match: %s. Overlap %d; score exclusions %d", rates_match, len(dif), len(mismatch))


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    main()
