"""Compare displayed statistical figures in the original Markdown and HTML with their unrounded facts."""
import json
import logging
from pathlib import Path
import re
import subprocess

from deep_dive_data import save

ORIGINAL = "e8d6d0ef:docs/research/2026-12-02-spread-results.md"
ARCHIVE = Path(".local/spread-research-2026-12-02/report.html")
TOKEN = re.compile(r"[+−-]?\d+(?:,\d{3})*(?:\.\d+)?")


def triple(result, key="coef"):
    return [result[key], *result["ci95"]]


def main():
    document = subprocess.check_output(["git", "show", ORIGINAL], text=True).splitlines()
    web = ARCHIVE.read_text().splitlines()
    research = json.loads(Path("ml/spread_results.json").read_text())
    audit = json.loads(Path("ml/spread_report_audit_facts.json").read_text())
    join = json.loads(Path("ml/spread_join_report.json").read_text())
    q, h = [research[k]["Q1"] for k in ("discovery", "holdout")]
    d3, h3 = [research[k]["Q3"] for k in ("discovery", "holdout")]
    record = []

    def check(place, displayed, raw):
        numbers = TOKEN.findall(displayed)
        if len(numbers) != len(raw):
            raise ValueError(f"{place}: got {numbers}, expected {raw}")
        for token, exact in zip(numbers, raw, strict=True):
            decimals = len(token.partition(".")[2])
            value = float(token.replace("−", "-").replace(",", ""))
            target = round(exact, decimals)
            record.append({"location": place, "printed": token, "exact": exact,
                           "direct_round": target, "agrees": target == value})

    def md(line, vals):
        cells = document[line-1].strip("|").split("|")
        check(f"Markdown {line}", " ".join(cells[1:]), vals)

    for line, variant in [(34, "H1"), (36, "H2"), (37, "H3")]:
        if variant=="H1":
            vals = [v for group in (q,h) for v in (*triple(group["H1"]),group["H1"]["p"])]
        elif variant=="H2":
            vals = [v for group in (q,h) for v in (group["H2"]["difference_margin_minus_market"],*group["H2"]["difference_ci95"])]
        else:
            vals = triple(q["H3"])
        md(line, vals)
    md(35, [v for group in (q,h) for v in (group["H2"]["market_slope"], group["H2"]["margin_slope"])])
    md(38, [100*q["S1"]["cover_rate"],*[100*x for x in q["S1"]["ci95"]],q["S1"]["decided"],100*h["S1"]["cover_rate"],h["S1"]["decided"]])
    md(39, triple(q["robustness"]["open_line"]))
    md(40, triple(q["robustness"]["abs_spread_le_15"])+triple(h["robustness"]["abs_spread_le_15"]))
    md(41, [v["coef"] for v in q["S3"].values()]+[0])
    df, hf = [research[k]["Q2"]["features"] for k in ("discovery", "holdout")]
    for i, (name, item) in enumerate(df.items()):
        other = hf[name]
        if i==0:
            assert item["p_holm"] < .001
        md(61+i, triple(item)+[.001 if i==0 else item["p_holm"]]+(triple(other) if i in (0,3) else [other["coef"]]))

    box = d3["tired_team_stat_vs_own_prev10"]
    stats = ["efg","tp_pct","ft_rate","oreb_rate","opp_efg"]
    def box_val(s, group):
        cells = box["all_team_games"][s] if group=="baseline" else box["by_edge"][s][group]
        return 100*cells["mean"]
    for i,group in enumerate(["baseline","small","medium","large"]):
        md(83+i, [box_val(s,group) for s in stats])
    for i,stat in enumerate(["opp_efg","ft_rate","oreb_rate","efg","tp_pct","tov_rate"]):
        index = next(j for j,s in enumerate(web) if '<td>'+["Opponent effective FG%","Free-throw rate","Offensive rebound rate","Own effective FG%","Three-point %","Turnover rate"][i]+'</td>' in s)
        cells = re.findall(r'<td class="n">(.*?)</td>',web[index])
        check(f"HTML {index+1}", " ".join(cells), [box_val(stat,g) for g in ["small","medium","large","baseline"]])

    for name in ("small","medium","large","called"):
        label = "Rested team at home (the site's headline group)" if name=="called" else name.title()+" ("
        index = next(j for j,s in enumerate(web) if "<tr><td>"+label in s)
        cells = re.findall(r'<td class="n">(.*?)</td>',web[index])
        arm = q["S2"]["called_mean_R"] if name=="called" else q["S2"]["by_edge"][name]
        rate = q["S2"]["called_cover_rate"] if name=="called" else arm["cover_rate"]
        check(f"HTML {index+1}", " ".join(cells), [arm["n"],*triple(arm,"mean"),100*rate])

    def prose(lines, text, expected):
        check(lines, text, expected)
    def web_numbers(containing, expected):
        index = next(j for j,s in enumerate(web) if containing in s)
        vals = re.findall(r'<span class="num">(.*?)</span>',web[index])
        check(f"HTML {index+1}", " ".join(vals), expected)
    def decimals(line):
        return " ".join(re.findall(r"[+−-]?\d+\.\d+",document[line-1]))
    price = d3["b2b_price_vs_cost"]
    favourite=d3["favourite_residual_context"];minutes=d3["tired_top5_prev_minutes_leak_free"]
    star=d3["tired_star_out"]
    for ln,vals in [(11,triple(q["H1"])),(12,[q["H1"]["p"],100*q["S1"]["cover_rate"]]),
                    (14,triple(q["robustness"]["open_line"])),(48,triple(d3["H1_odds_api_seasons_only"])),
                    (51,[price["market"]["coef"],price["market"]["ci95"][0]]),
                    (52,[price["market"]["ci95"][1],*triple(price["actual"]),price["residual"]["coef"]]),
                    (69,triple(favourite["no_edge_games"],"mean")),
                    (70,[favourite[n]["mean"] for n in ["edge_rested_is_favourite","edge_tired_is_favourite"]]),
                    (96,[d3["total_residual_vs_abs_rest"]["coef"]]),(97,d3["total_residual_vs_abs_rest"]["ci95"]),
                    (100,triple(minutes["above_median"],"mean")+triple(minutes["at_or_below"],"mean")),
                    (103,[v["mean"] for v in h3["tired_top5_prev_minutes_leak_free"].values()]),
                    (105,triple(star["star_out"],"mean")+[star["star_in"]["mean"]])]:
        prose(f"Markdown {ln}", decimals(ln), vals)
    shares=audit["quarter"]["groups"]
    prose("Markdown 93",document[92].split("shares ")[1],shares["large"]["percent"]+shares["no_edge"]["percent"])
    web_numbers("The closing spread already prices rest.",triple(q["H1"])+[100*q["S1"]["cover_rate"]])
    web_numbers("The opening line does not.", [q["robustness"]["open_line"]["coef"]])
    web_numbers("1,000 resamples", [q["H2"]["difference_margin_minus_market"],*q["H2"]["difference_ci95"],*triple(price["residual"])])
    web_numbers("Favourites miss the close", [favourite[key]["mean"] for key in ["no_edge_games","edge_rested_is_favourite","edge_tired_is_favourite"]])
    web_numbers("Tired teams that take many threes", [list(df.values())[3]["coef"]])
    web_numbers("For large edges, the rested side",shares["large"]["percent"])
    web_numbers("When the tired team's top five",triple(minutes["above_median"],"mean")+[minutes["at_or_below"]["mean"]])
    web_numbers("Not related: rest", [d3["total_residual_vs_abs_rest"]["coef"],star["star_out"]["mean"]])
    for line,key in [(23,"median"),(24,"rates")]:
        row=document[line-1]
        if key=="median":
            val=re.search(r"median (\d+) minutes",row)[1]
            check(f"Markdown {line}",val,[join["odds_api_snapshot_minutes_before_tip"]["median"]])
        if key=="rates":
            v=[float(item["matched_pct"]) for season,item in join["seasons"].items() if "2007-08" <= season <= "2025-26"]
            check(f"Markdown {line}",row.split("Join |")[1],[min(v),max(v),sum(item["score_mismatch"] for item in join["seasons"].values())])
    overlap = join["overlap_2020_22"]
    counts = re.search(r"(\d[\d,]*) games", document[24])[1]
    check("Markdown 25", counts + " " + decimals(25), [overlap["games"],overlap["median_abs_diff"],100*overlap["share_within_1pt"]])
    sanity = audit["season_sanity"]
    endpoints = [sanity[k]["mean_home_close"] for k in ["2007-08","2025-26","2020-21"]]
    check("Markdown 26 seasonal spreads", " ".join(re.findall(r"−[0-9.]+",document[25])),endpoints)
    check("Markdown 12 discovery n", re.search(r"over ([\d,]+) games",document[11])[1], [q["H1"]["n"]])
    web_numbers("Reliability checks:", [overlap["median_abs_diff"],100*overlap["share_within_1pt"],*endpoints])
    web_numbers("Breaking even at standard", [100*110/210])
    for label,txt in [("2007-08 to 2021-22","sbr"),("2022-23 to 2025-26","odds")]:
        index = next(i for i,l in enumerate(web) if "<tr><td>"+label in l)
        reported = re.search(r'<td class="n">([^<]+)',web[index])[1]
        rates = [v["matched_pct"] for yr,v in join["seasons"].items() if ("2007-08"<=yr<="2021-22" if txt=="sbr" else "2022-23"<=yr<="2025-26")]
        check(f"HTML {index+1} match range",reported,[min(rates),max(rates)])
    for index,values in [(96,[q["H2"]["market_slope"],q["H2"]["margin_slope"]]),
                         (97,[price["market"]["coef"],price["actual"]["coef"]])]:
        line = next((i for i,l in enumerate(web) if ('id="priceA"' if index==96 else 'id="priceB"') in l and "aria-label" in l))
        label = re.search(r'aria-label="([^"]+)"',web[line])[1]
        check(f"HTML {line+1} figure label", label,values)
    mismatches=[r for r in record if not r["agrees"]]
    save("ml/spread_claim_ledger_facts.json", {"base_commit":ORIGINAL.split(":")[0],"numeric_instances":len(record),
         "mismatches":mismatches, "checked":record})
    logging.info("Checked %d displayed statistical values; %d rounding discrepancies",len(record),len(mismatches))


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    main()
