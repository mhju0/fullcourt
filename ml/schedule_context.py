"""Descriptive examples for the owner mocks. No outcome modeling."""
import logging

import pandas as pd

from deep_dive_data import WORK, frozen_inputs, games, save, sides


def main():
    provenance = frozen_inputs()
    f = sides()
    g = games(f)
    eligible = g[g.publishable.eq(1)]
    team = f[f.game_id.isin(eligible.game_id)].copy()
    context = {}
    for year in ["2015-16","2024-25","2025-26"]:
        part = team[team.season.eq(year)]
        tally = part.groupby("team_abbr").agg(games=("game_id","size"),b2b=("is_b2b","sum"),dense=("is_4in6","sum"))
        if len(tally)!=30 or not tally.games.eq(82).all():
            raise ValueError(f"Incomplete fixtures: {year}")
        context[year] = {"b2b_median":float(tally.b2b.median()),"dense_median":float(tally.dense.median()),
                         "teams":tally.astype(int).to_dict("index")}
    matchup = eligible[eligible.season.eq("2025-26") & eligible.neutral_site.eq(0)].sort_values(["date","game_id"])
    examples = []
    for count,choose in [(1,matchup.ra.ge(5)),(1,matchup.ra.le(-3)),(1,matchup.ra.abs().lt(.5))]:
        for row in matchup[choose & matchup.date.ge("2026-01-01")].head(count).itertuples():
            stats = []
            for side in ["away","home"]:
                s = f[(f.game_id.eq(row.game_id)) & f.is_home.eq(int(side=="home"))].iloc[0]
                stats.append({"team":s.team_abbr,"score":float(s.score),"b2b":bool(s.is_b2b),"four_in_six":bool(s.is_4in6),
                              "rest_days":int(s.rest_days)-1,"miles":round(float(s.travel_miles_7)),"altitude":bool(s.alt_mult>1.1)})
            examples.append({"id":row.game_id,"date":row.date,"teams":stats,"gap":row.ra,"band":row.band})
    calendars = {}
    for abbr in ["CLE","GSW","NYK"]:
        slate = team[team.team_abbr.eq(abbr) & team.date.between("2026-03-01","2026-03-14")]
        dates = []
        for r in slate.itertuples():
            opp = f[(f.game_id.eq(r.game_id)) & ~f.team_id.eq(r.team_id)].iloc[0].team_abbr
            dates.append({"date":r.date,"opp":opp,"home":bool(r.is_home),"days_off":int(r.rest_days)-1,
                          "b2b":bool(r.is_b2b),"dense":bool(r.is_4in6)})
        calendars[abbr] = dates
    series = {}
    for season in ["2023-24","2024-25","2025-26"]:
        finals = g[g.season.eq(season) & g.game_type.eq("finals")].sort_values("date")
        first = finals.iloc[0]
        entrants = []
        for abbr in [first.away_team_abbr,first.home_team_abbr]:
            prior=f[(f.team_abbr.eq(abbr)) & f.season.eq(season) & f.game_type.eq("playoffs") & f.date.lt(first.date)].iloc[-1]
            entrants.append({"team":abbr,"last_round_date":prior.date,"days_off":(pd.Timestamp(first.date)-pd.Timestamp(prior.date)).days-1})
        series[season]={"game_one":first.date,"teams":entrants}
    save("ml/schedule_context_facts.json",{"provenance":provenance,"season_counts":context,"game_examples":examples,
                                          "march_2026_calendars":calendars,"finals":series})
    logging.info("Three complete schedule comparisons, three matchup examples and three Finals openers")


if __name__=="__main__":
    logging.basicConfig(level=logging.INFO)
    main()
