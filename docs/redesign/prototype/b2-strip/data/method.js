/* b2-strip method articles: "Behind the data" copy, one article per topic.
   Source per article: the real pages under src/app/behind-the-data/<slug>/page.tsx (figures as rendered there).
   Block types: string = paragraph; {h3}; {pre}; {ul}; {note}; {facts:[[label,value,note]]}; {table:{cap,head,rows}}; {link:[text,page,hash]} */
(function () {
  "use strict";
  const T = {};

  T["rest-advantage"] = {
    source: "real:src/app/behind-the-data/rest-advantage/page.tsx",
    group: "rest", nav: "Rest advantage", q: "How is a team's fatigue score built, and how do its results compare with home court?",
    h1: "A team's fatigue score comes from its schedule alone, and the gap between two scores is the rest advantage.",
    sub: "How the score is built, term by term, and how its results compare with home court.",
    keep: "Rested and tired teams also differ in home court and team strength. These win rates do not isolate rest, and they do not predict a single game.",
    sections: [
      { id: "the-score", h: "How the score works", b: [
        "Each team gets a fatigue score from its schedule before tip-off. A higher score means a more tired team. The rest advantage is the gap between the two teams’ scores.",
        { pre: `load  = workload + travel + road
score = load × backToBack
            × altitude × density
        + freshness + overtime
edge  = awayScore − homeScore` },
        "The three loads are added together. Back-to-back, altitude and density multiply that total. Freshness and overtime are added last, and a score never goes below 0. A positive edge means the home team is fresher.",
        "A gap under 0.5 counts as no edge. That covers 8,307 games (17.6% of this sample), which make no rest claim either way.",
      ] },
      { id: "the-terms", h: "Each term and its formula", b: [
        { h3: "Loads: added together" },
        "<b>Workload.</b> Each game in the last 30 days adds load that fades quickly, so last night counts far more than last week. A blowout costs less, because starters usually sit late. The model uses the final margin for this; it does not see who actually played.",
        { pre: `workload = sum of cost, games in
           the last 30 days
cost     = 2.65 × e^(−0.52 × d)
           × blowout
d        = days since that game
blowout  = 1 up to a 15-point margin,
           down to 0.75 at 35+ points` },
        "<b>Travel.</b> Straight-line miles between the arenas a team played in over the last 7 days. Each extra mile adds a little less than the one before. Trips home between road games are not counted, and these are distances, not recorded flights.",
        { pre: `travel = 1.75 × ln(1 + miles / 1000)
miles  = arena to arena, last 7 days` },
        "<b>Road.</b> Each straight road game past the first 2 adds 0.34. Tonight counts if it is a road game. The body-clock charge below is part of this term.",
        { pre: `road = 0.34 × max(0, roadGames − 2)
       + bodyClock` },
        "<b>Body clock.</b> A charge for a road game at least 2 hours from home on the clock. Going east costs more than going west. The charge fades with each game the team has already played in tonight’s time zone, a stand-in for getting used to it. These are assumptions: the <a href=\"@method?topic=time-zones\">time zones study</a> did not find that they improve predictions.",
        { pre: `bodyClock = 0.88 × direction × fade
direction = 1.25 east, 0.85 west
fade      = 1 − gamesInZone ÷ zones
            (never below 0)` },
        { h3: "Multipliers: scale the load" },
        "<b>Back-to-back.</b> Applies when the team played last night. A shorter turnaround raises it. The hours run from one tip-off to the next, so they include the first game itself. Without both tip times it is 1.38.",
        { pre: `backToBack = 1.38
             + 0.02 × (24 − hours)
             range 1.30 to 1.46
hours      = tip-off to tip-off
otherwise  = 1` },
        "<b>Altitude.</b> Applies to a visitor in Denver or Utah, and to both teams at a neutral site at altitude, such as Mexico City. Only tonight’s arena counts.",
        { pre: `altitude = 1.29 at high altitude
           1 everywhere else` },
        "<b>Density.</b> Counts games in 5 recent windows and compares each count with a normal pace and a tough one. Only windows busier than normal add stress. It never exceeds ×1.33.",
        { pre: `density = 1 + 0.058 × stress
stress  = sum of each window's excess
excess  = (games − normal)
          ÷ (tough − normal)
          kept between 0 and 1.15` },
        { table: { cap: "Density windows: games played before tonight", head: ["Window (days before)", "Normal (games)", "Tough (games)"], rows: [["30 days", "11", "18"], ["15 days", "6", "9"], ["12 days", "5", "8"], ["7 days", "3", "5"], ["6 days", "3", "4"]] } },
        { h3: "Adjustments: added last" },
        "<b>Freshness.</b> A credit for a long rest. Nothing for the first 3 days after a game; after that it grows toward −2.0.",
        { pre: `d         = days since last game
freshness = 0 while d ≤ 3, then
            −2.0 × (1 − e^(−(d−3)/3))` },
        "<b>Overtime.</b> Extra load when the team’s previous game went to overtime.",
        { pre: `overtime = +0.5 after one overtime
           +1.0 after two or more` },
      ] },
      { id: "home-court-and-rest", h: "Rest and home court", b: [
        "Rest and home court are tangled together. In 28,117 of the 38,787 games with a measurable gap, the fresher team was the home team. Two terms only apply away from home: road (with its body-clock charge) and altitude. The rest follow the schedule and give no bonus for playing at home.",
        "Home court holds up even when the home team also traveled. In 48.9% of games, both teams arrived from somewhere else (a modeled trip of at least one mile). The average rest edge in those games is 49% smaller, and the home team still won 59.7%. It won 60.1% when it had traveled farther than its opponent, and 58.1% when it traveled in on a back-to-back.",
        "So each rest group is compared with its own venue’s baseline. Home teams win 59.9% of the 47,094 eligible games and road teams 40.1%. A rested home team beats its baseline by +1.2 points and a rested road team by +2.3. Both are small next to the 19.8 points between the two baselines.",
        { table: { cap: "Rested teams against their own venue baseline", head: ["Rested", "Won % (W / G)", "Baseline, same side", "Gap, points"], rows: [
          ["At home", "61.1% (17,182 / 28,117)", "59.9%", "+1.2"], ["On the road", "42.4% (4,527 / 10,670)", "40.1%", "+2.3"],
          ["No gap (8,307 games)", "—", "—", "—"], ["All games since 1985-86 (47,094 games)", "59.9% home", "40.1% road", "—"]] } },
        "These are historical win rates, not the chance of winning a given game. A large rest advantage (5+) is a fatigue-score gap of at least 5, not 5 days of rest. Each game falls into one of three gap sizes: small, medium or large. The <a href=\"@evidence\">history page</a> has the counts by gap size.",
        "The tables here are fixed snapshots of 1985-86 through 2025-26, refreshed with the October 20, 2026 input corrections. They cover completed regular-season games with both fatigue scores and a known home team, without the Orlando bubble, and do not change as new games are played.",
        { h3: "Rested visitors" },
        "The headline only counts a rested team at home, so it includes home court as well as rest. Rested visitors are counted separately. They won 42.4%: better than the road baseline, but still under 50%.",
        { table: { cap: "Rested visitors by gap size, against the 40.1% road baseline", head: ["Rest gap (size)", "Won % (W / G)", "Versus 40.1%, points"], rows: [
          ["All gaps (0.5+)", "42.4% (4,527 / 10,670)", "+2.3"], ["Small 0.5–3", "42.0% (3,752 / 8,926)", "+1.9"], ["Medium 3–5", "44.1% (660 / 1,496)", "+4.0"], ["Large 5+", "46.4% (115 / 248)", "+6.3"]] } },
        "Large road edges are rare: 248 games in 41 seasons. Read that row with caution.",
        "Home court has weakened over time, so the era table compares rested visitors with the road baseline of their own era.",
        { table: { cap: "Rested visitors by era, against each era’s road baseline", head: ["Era", "Won % (W / G)", "Baseline, era", "Gap, points"], rows: [
          ["All seasons", "42.4% (4,527 / 10,670)", "40.1%", "+2.3"], ["Last 10 seasons", "47.7% (1,336 / 2,798)", "43.8%", "+3.9"], ["Last 5 seasons", "49.6% (739 / 1,490)", "44.7%", "+4.9"]] } },
        "Rested visitors climbed from 42.4% to 49.6%. That looks like rest mattering more, but most of it is home court fading: the road baseline rose from 40.1% to 44.7% over the same span. The gap over baseline moved much less, from +2.3 to +4.9 points.",
        "In the last 5 seasons, rested visitors with a medium gap (3–5) won 51.2% of 215 games. So it is not true that rested visitors always lose more often than they win. This is a look back, not a new prediction rule.",
        { h3: "Adding home court to the score" },
        "We also tried adding a 3-point home bonus to the score and letting the combined number call each game. It made a call in 97% of games and matched the result 59.8% of the time, which is worse than calling the home team in all 47,094. It called the road team 1,149 times and was wrong 615 of them.",
      ] },
      { id: "what-each-term-is-worth", h: "What each term adds", b: [
        "<span class=\"chip-ill\">Measured 2026-10-20</span>",
        "The headline calls the rested home team whenever the gap is big enough. Taking a term out changes which games make the cut. Each term was removed in turn and the games recounted, starting from the full model: 61.11% across 28,117 games.",
        "Games that only the back-to-back term calls won 63.55%. For recent workload, that rate is 62.98%. Travel finds far more games on its own than any other term: 5,928, against 3,239 for the next. Those games won 59.1%.",
        { table: { cap: "Each term taken out in turn", head: ["Term", "Found alone (games)", "They won", "If removed, headline (points)"], rows: [
          ["Travel", "5,928", "59.1%", "+0.31"], ["Recent workload (decay)", "3,239", "63.0%", "−0.64"], ["Road segment", "3,130", "58.2%", "+0.36"], ["Back-to-back", "1,572", "63.5%", "−0.32"],
          ["Altitude", "571", "63.8%", "−0.06"], ["Schedule density", "680", "59.3%", "−0.05"], ["Overtime", "246", "61.4%", "−0.05"], ["Freshness", "142", "54.9%", "+0.04"]] } },
        "Removing travel or road raises the headline rate, because the games they add win less often than the model’s overall 61.11%. It also costs coverage. Without travel the model drops 5,928 called games. Those are all dropped calls, including losses, not a count of winning predictions.",
        "Every term stays in place under the evaluation protocol in ADR 0006. The terms multiply each other, so these figures do not add up.",
        "Against the home baseline used everywhere else, the rested home team is +1.2 points, as the <a href=\"@evidence\">history page</a> shows.",
        "A separate out-of-sample fit found travel adds little independent information once the other terms are known. This table answers a different question: which games cross the threshold when travel is included. A change in coverage does not show that travel improves a fitted model.",
      ] },
      { id: "where-the-data-comes-from", h: "Data sources and revisions", b: [
        "Completed seasons come from the NBA’s own feeds. The current season’s schedule and nightly scores come from ESPN. Archived period scores and team minutes confirm historical overtime, and reviewed team records settle conflicts between archives. Arena corrections come from NBA and venue records. Missing tip times and results are left missing, not guessed.",
        "The model tracks the actual arena, the team’s home base and which team was at home as three separate facts. Temporary homes use dated records, such as the Raptors’ season in Tampa and the Hornets’ Katrina-era hosts. A game at an alternate home such as Austin stays a home game, with travel measured to where it was actually played. Cup finals and play-in games count toward workload but are not regular-season results.",
        "Older seasons have less complete inputs. Corrections restore verified overtime and venues, but many older games have no tip time and use the fallback. A 1994 score and a 2024 score are not built from identical information.",
      ] },
      { id: "what-this-cannot-see", h: "Full limitations", b: [
        "The model reads schedules. It knows nothing about the teams playing.",
        { ul: [
          "<b>No injuries, rotations or minutes played.</b> A rested team missing two starters scores the same as a healthy one.",
          "<b>No team quality.</b> The historical groups can differ in strength as well as rest, so their win rates do not isolate a causal rest effect.",
          "<b>No actual itineraries.</b> Mileage follows scheduled arena stops; flights, ground travel and intermediate returns home are not reconstructed.",
          "<b>No load management.</b> A star sitting a back-to-back is exactly the effect this model would want to capture, and it is invisible here.",
          "<b>Playoff games are excluded</b> from regular-season win-rate findings. Played games still belong in the workload history.",
          "<b>The 2019-20 Orlando bubble is left out</b> of these findings, because the travel model was not built for life on one campus. Games before the suspension, and the condensed 2020-21 season, are included."] },
      ] },
      { id: "how-the-model-is-scored", h: "Evaluation protocol and model history", b: [
        "The constants were set by reasoning about the physical effect and reviewed before the backtest ran. None was tuned to raise this win rate, because choosing constants from the test results would overstate how well the model does.",
        "Two changes have been made since, both recorded in ADR 0006. On 2026-08-02 the altitude multiplier went from 1.15 to 1.29, to match altitude’s measured size next to a back-to-back on final margin. That is a different target from the win rates here, though the same historical games were used, so it is not an independent test. On 2026-10-17 a smaller altitude charge for the game after an altitude visit was removed, because it measured no effect.",
        "Research fits keep their original sample, which includes neutral-site and bubble games. The published win rates apply their own exclusions, so the two use different denominators. The October 20, 2026 refresh corrected historical inputs and regenerated these figures, without adopting the research fit’s coefficients. Earlier dated results in ADR 0006 describe earlier inputs.",
      ] },
    ],
    where: [["Tonight, the strip and the answer", "index.html"], ["A team's schedule", "team.html"], ["Does rest matter?, the history", "evidence.html"], ["League, the schedule ranking", "league.html"]],
    sources: ["NBA feeds for completed seasons; ESPN for the current season's schedule and nightly scores", "NBA and venue records for arenas; reviewed team records for archive conflicts", "ml/fatigue_ablation_facts.json (term removal, measured 2026-10-20)", "ADR 0006, the fatigue evaluation protocol"],
  };

  T["schedule-edge"] = {
    source: "real:src/app/behind-the-data/schedule-edge/page.tsx",
    group: "rest", nav: "Schedule edge", q: "How are schedules compared across a season, and what is an edge worth in wins?",
    h1: "A schedule edge counts the games where a team was fresher than its opponent, minus the games where it was more tired.",
    sub: "How each team's schedule is scored for and against it within one season, and what that is worth in wins.",
    keep: "Worth prices the schedule with historical rates. It is not the number of wins a team actually gained.",
    sections: [
      { id: "the-headline", h: "Counting favorable and unfavorable games", b: [
        "Every game has a rest advantage: the gap between the two teams’ fatigue scores. A game is favorable when the opponent is more tired by at least 0.5, and unfavorable when the team is. The season total is one minus the other.",
        { pre: `net = favorable − unfavorable
favorable    gap ≥ 0.5, team fresher
unfavorable  gap ≥ 0.5, team tired
3+ edge      gap ≥ 3, either side` },
        "Played and projected games both count. A game is left out when either team has no earlier game that season, because its fatigue score has nothing to build on. A missing score is not treated as an even game.",
        "Every game is counted once from each side, so the league’s net totals add up to zero. That is a check on the arithmetic, not a finding.",
      ] },
      { id: "what-an-edge-is-worth", h: "What Worth means", b: [
        "Worth turns a schedule into wins. Each game puts the team in one of six groups: fresher, even or more tired, at home or on the road. Each group has a historical win rate. Worth adds up how far each game’s group sits from its venue baseline.",
        { pre: `worth = sum of every game's lift
lift  = (group win % − venue win %)
        ÷ 100` },
        "Worth does not use a team’s actual win record to award wins. It adds historical rest-group lifts for that schedule. Past game margins can affect the fatigue groups through the workload discount for blowouts.",
        { facts: [["Fresher side, at home", "+1.18", "points vs the home baseline"], ["More tired side, at home", "−2.36", "points vs the home baseline"], ["Rest gap vs home court", "18%", "3.5 points against 19.9"]] },
        "At home, going from more tired to fresher moves the win rate by 3.5 points. Going from road to home moves it by 19.9. So rest is worth about 18% of home court. (The rest advantage article gives 19.8, the gap between its two rounded baselines, 59.9% and 40.1%. They are two calculations, so the last digit differs.) These are historical groups, not measured causes.",
        "Season totals are small. Favorable and unfavorable games cancel each other out, and each game moves the total by only a fraction of a win.",
        "Worth includes season openers and leaves out neutral-site games, which have no home baseline. The net counts above still leave out games where either team has no earlier game that season.",
        { note: "Season-opener revision. Worth used to leave out season openers too. That made this page and Season Report disagree by a tenth of a win for the same team." },
      ] },
      { id: "win-total-check", h: "Preseason win totals: no consistent relationship", b: [
        "Did teams with friendlier schedules finish over their preseason win totals? Across 31 seasons of archived totals, not consistently. The correlation between net edge games and finishing over the total is r = +0.0077 across 884 team-seasons.",
        "The archive does not show a consistent relationship between net edge and beating the total. The full table, by net edge, is in the <a href=\"@methods#market\">win-total check</a> on the hub page.",
        "Win totals come from the sportsoddshistory.com archive (hosted at covers.com), 1993-94 through 2025-26. The 1998-99 lockout had no totals. 2019-20 is skipped because it stopped at 63 to 67 games, so no win total could resolve. Teams beat their posted win total 47.9% of the time; 3 landed exactly on it and are left out. Before anything was computed, the archive’s win counts matched this site’s records for all 884 team-seasons.",
      ] },
      { id: "the-thresholds", h: "Thresholds and rest-day limits", b: [
        { facts: [["Counts as an edge", "0.5", "fatigue points, same on every page"], ["Counts as a 3+ edge", "3", "fatigue points: medium and large gaps"], ["Days off capped at", "4", "per team (5 days since the last game)"]] },
        "The 0.5 line is the same one every page uses to decide whether a game has an edge at all. A different line here could count a game as a schedule edge that the games page calls too close to matter.",
        "The days-off cap applies only to the separate net-days-off total. It stops long breaks, such as the All-Star break, from swamping that total. Each team’s days off are capped at 4 before the two are compared. Edge counts and Worth use fatigue scores and are not capped. The fatigue model itself keeps crediting rest past three days.",
      ] },
      { id: "what-else-is-counted", h: "Back-to-backs and dense stretches", b: [
        "The schedule breakdown also compares each team’s back-to-backs and dense stretches with its opponents’. A positive number means the opponents had more of them. These counts come straight from game dates, not fatigue scores, and skip the same opening games as above. NBA Cup finals and other unranked games still add to workload.",
        "A dense-stretch flag goes on the game that ends the stretch, not every game in it. Flagging all three games of a 3-in-4 would count it three times.",
      ] },
      { id: "what-this-cannot-see", h: "Coverage and limitations", b: [
        { ul: [
          "2019-20 is left out of the ranking. Teams played different numbers of games before the bubble, so they had different chances to build an edge.",
          "Rankings compare teams within one season. Schedule length, travel and back-to-back counts change across eras.",
          "Games after a team’s first unplayed date use projected fatigue from the published schedule. That first unplayed date can still use measured history. The page counts projected comparisons; rankings can change as games are played.",
          "In the current NBA Cup format, 80 of each team's 82 games are set in advance. The other two depend on Cup results, so a forward-looking total is incomplete until they are added. A Cup final adds workload but does not count as a regular-season game.",
          "It inherits every limit of the fatigue model: no injuries, no rotations, no team quality.",
          "A favorable schedule is not a prediction. It means more favorable than unfavorable fatigue gaps, nothing about how good the team is.",
          "Worth uses rates pooled since 1985-86. One season's real rates can differ, so Worth does not explain a season's actual record."] },
      ] },
    ],
    where: [["League, the season's schedule ranking", "league.html"], ["A team's season", "team.html"], ["Tonight", "index.html"]],
    sources: ["Fatigue scores from the rest advantage model (see that article)", "Win totals: sportsoddshistory.com archive, hosted at covers.com, 1993-94 to 2025-26", "src/data/win-total-benchmark.json"],
  };

  T["time-zones"] = {
    source: "real:src/app/behind-the-data/time-zones/page.tsx",
    group: "rest", nav: "Time zones", q: "Does playing far east of home on short rest help explain results?",
    h1: "A far-east trip on short rest added no predictive value in a test written down before the analysis.",
    sub: "Does playing far east of home on short rest help explain results? A pre-registered test found it did not improve held-out predictions.",
    keep: "The time-zone terms did not improve predictions. That does not prove the biological effect is zero, and it does not confirm the model's direction multipliers.",
    sections: [
      { id: "what-was-asked", h: "The question tested", b: [
        "The fatigue model already includes time-zone shifts. The weight-fitting work in ADR 0006 tested them as a general effect and found they added no predictive value. This test asks something narrower.",
        "The question: does a visitor do worse at a venue at least 3 clock hours east of its home base, on short rest (it played the night before)? The shift compares home base with tonight’s arena, not with the last game’s, so it says nothing about the actual flight.",
        { facts: [["Threshold", "≥ 3h", "clock shift from home base"], ["Held-out seasons", "16", "19,118 held-out games"], ["Deciding term", "d_east3_short", "455 games in the full sample"]] },
        "Four candidate terms were fixed before the analysis, one of them the deciding term. The protocol was declared on August 18, 2026; the figures were rebuilt on 2026-10-20 from corrected inputs. The sample is every completed regular-season game from 2002-03 on, including neutral-site and bubble games, so it differs from the headline win-rate sample.",
        "<b>How clock displacement was recorded.</b> The export adds a signed clock-shift field. The existing zone count has no sign, and the jet-lag feature mixes direction with time to adjust, so neither separates east from west cleanly. The new field adds no scoring term. The live model already uses direction internally.",
      ] },
      { id: "the-raw-split", h: "Raw clock-displacement comparisons", b: [
        "Before accounting for team strength, visitors playing far west of home lost 61.91% of the time, and those playing far east lost 54.41%. That is a 7.5-point swing around a 58.39% baseline.",
        { table: { cap: "Home team won %, by the visitor’s shift from its home base", head: ["Visitor’s shift", "Games", "Home won %"], rows: [["All games in the era", "28,876", "58.39"], ["East 3h+", "1,634", "54.41"], ["East 3h+, short rest", "455", "53.63"], ["West 3h+", "1,633", "61.91"], ["West 3h+, short rest", "428", "66.59"], ["No long shift", "25,609", "58.42"]] } },
        "This runs against the pre-registered expectation that east would be worse: visitors playing east of home won more often than those playing west. Before blaming or crediting jet lag, the teams and places involved need a look.",
      ] },
      { id: "team-strength-and-geography", h: "Differences in team strength and geography", b: [
        "The east and west groups are different teams in different places. On the mainland, a 3-hour shift usually means Eastern to Pacific time or back, and the home teams in each group had different records. Strength here is each team’s record in earlier games, pulled toward .500 with an eight-game prior. A positive home edge means the home team was the stronger side.",
        { table: { cap: "Home strength edge and home won %, by the visitor’s shift", head: ["Visitor’s shift", "Home edge (strength)", "Home won %"], rows: [["East 3h+", "−0.0285", "54.41"], ["West 3h+", "+0.0220", "61.91"], ["No long shift", "−0.0021", "58.42"]] } },
        "The strength edge flips sign between the groups, and the win rate follows it. So team strength explains the raw 7.5-point swing at least in part. The held-out test below asks whether direction adds anything once strength is accounted for.",
        "0.0% of the deciding term’s games are also altitude games, so this test cannot measure a combined altitude-and-shift effect.",
      ] },
      { id: "held-out-evaluation", h: "Testing on seasons excluded from training", b: [
        "Each season is predicted by a model trained only on earlier seasons, the same walk-forward method as ADR 0006. The baseline has team strength plus four fatigue terms: back-to-back, visiting altitude, prior overtime and density. These research fits do not replace the live model’s constants.",
        { table: { cap: "Held-out fit by model", head: ["Model", "Log loss", "Worth"], rows: [["Strength only", "0.62381", "—"], ["+ four fatigue terms", "0.62114", "+0.00268"], ["+ east/west × short rest", "0.62117", "−0.00003"]] } },
        "Lower log loss is better. Worth is the drop in log loss from adding a row’s terms, so a positive worth helps. The time-zone terms are worth −0.00003, a small step backward. The fit, which could only give the deciding term a cost, set d_east3_short to zero in 16 of 16 seasons.",
        { facts: [["Candidates worth", "−0.00003", "held-out log loss"], ["Every fatigue term", "+0.00254", "refreshed ADR 0006 protocol"], ["Strength alone", "+0.060", "same refreshed fit, ≈ 24× every fatigue term"]] },
      ] },
      { id: "sensitivity", h: "A wider reading of short rest", b: [
        "The protocol defined short rest as “at most one day of rest”. The test read that as playing the night before. Read more widely, to also include one full day off, the short-rest groups grow to 1,464 eastward and 1,344 westward games.",
        "The verdict holds, though the margin changes sign. The four candidates are worth +0.00004, against +0.00268 for the four fatigue terms, and d_east3_short is non-zero in 0 of 16 seasons.",
        "This check sits beside the pre-registered result, not in place of it. Changing the definition after seeing the answer would be picking the test by its answer.",
      ] },
      { id: "overlap-with-existing-terms", h: "Overlap with existing schedule factors", b: [
        "The westward short-rest term, d_west3_short, has a mean weight of 0.1003, non-zero in 16 of 16 seasons, with a coefficient of variation of 0.40. By ADR 0006’s standard, that is stable. Added to the baseline alone, it is worth −0.00002.",
        "But it mostly repeats the back-to-back term. Of its 428 games:",
        { table: { cap: "Overlap of the westward short-rest games with existing terms", head: ["Overlap", "Share %"], rows: [["Visitor on a back-to-back", "100.0"], ["Already carry the back-to-back term", "86.4"], ["Also visiting altitude", "0.0"]] } },
        "Every one of these visitors played the night before. The back-to-back term compares the two teams, so it is zero when both played the night before. That is why not all of these games carry it. A stable weight does not mean an independent effect. Under ADR 0006, what counts is what a term adds beyond the baseline.",
      ] },
      { id: "what-this-does-not-say", h: "What this means for the current model", b: [
        "This test changed no constant in the fatigue model. It also did not confirm the direction multipliers already there:",
        { pre: `eastward multiplier  1.25
westward multiplier  0.85` },
        "The model treats an eastward shift as 1.47× as costly as a westward one. This test is not evidence that the asymmetry is right. It found no added predictive value from direction. The ratified constants stay in the model, unverified by this analysis.",
        "The question and the evaluation rule were written down before the analysis ran. The result is published even though the terms did not help.",
      ] },
      { id: "what-this-cannot-see", h: "Full limitations", b: [
        { ul: [
          "<b>Clock shift stays tied to geography.</b> The strength control does not match otherwise identical trips, and a shift from home base says nothing about the most recent trip.",
          "<b>Rest and direction are calendar facts here.</b> Nothing observes a flight, a departure time, a hotel or anyone's sleep. “Short rest” is a gap between dates.",
          "<b>It cannot rule out a smaller effect.</b> No predictive gain across 16 held-out seasons does not mean the biological effect is zero.",
          "<b>It says nothing about the playoffs.</b> The test is regular-season only, and playoff series have travel and rest patterns this sample does not contain.",
          "<b>It cannot test altitude and long shifts together.</b> 0.0% of the deciding term's games are altitude games.",
          "<b>Each new idea tested on the same games raises the chance of a fluke.</b> New questions need their own declared protocol."] },
      ] },
    ],
    where: [["Tonight, the time-zone mark on a team's strip", "index.html"], ["Does rest matter?, the history", "evidence.html"]],
    sources: ["Every completed regular-season game from 2002-03 on, including neutral-site and bubble games", "ADR 0006, the walk-forward evaluation protocol", "Protocol declared August 18, 2026; figures rebuilt 2026-10-20 from corrected inputs"],
  };

  T["player-shooting"] = {
    source: "real:src/app/behind-the-data/player-shooting/page.tsx",
    group: "studies", nav: "Player shooting", q: "How are rest splits and uncertainty measured?",
    h1: "Shooting by rest compares a player's effective field goal percentage on no rest with two to 29 days off.",
    sub: "Player shooting on no rest compared with two to 29 days off, with shot counts and uncertainty for each split.",
    keep: "A positive split means better shooting with more rest. Opponents, shot choice and why games were missed can also move it.",
    sections: [
      { id: "the-split", h: "The two rest groups", b: [
        "Rest is counted from the player’s own games, not the team’s. A player back after a week away is rested even if the team played last night.",
        { pre: `no rest     played the day before
rested      2 to 29 full days off
rest effect = eFG% rested
            − eFG% no rest` },
        "The table labels the rested group “2+ days rest”; its exact range is two to 29 full days off (three to 30 days since the previous appearance). An appearance counts even with no shot attempt. NBA Cup games count toward rest; the shooting numbers use regular-season shots only.",
        "Left out: games after exactly one day off, and games after 30 or more days off, including season openers and returns from long absences. This is a long-absence filter based on the gap between appearances, not an injury flag. Shorter injury absences can remain in the rested group. Orlando bubble shots are left out too, though bubble games still count toward rest.",
      ] },
      { id: "the-metric", h: "Shooting efficiency: eFG%", b: [
        "Shooting is measured as effective field goal percentage (eFG%). It counts a made three as 1.5 made twos, for the extra point.",
        { pre: `eFG% = 100 × (FGM + 0.5 × 3PM)
             ÷ FGA` },
      ] },
      { id: "how-much-is-noise", h: "Attempts and uncertainty", b: [
        "A rest effect is the difference of two percentages, each from a limited number of shots, so it carries noise. For one-season splits, the study estimates that noise as a standard error:",
        { pre: `SE ≈ √( 2500 ÷ FGA no rest
       + 2500 ÷ FGA rested )` },
        "The shooting table can hide differences smaller than one standard error. That is a rough filter, not a 95% significance test. The 2500 assumes each shot is a 50/50 make, in percentage points. It is an approximation: eFG% weights threes differently, and shots in one game are not fully independent. Fewer shots mean a larger SE.",
        "The table colours a difference only when both rest groups have at least 50 shots; below that it stays grey and the short count is marked. The colour bands are the same in every season, with steps starting at 1, 2.5, 4, 6, 8, 12 eFG points in either direction, so a shade means the same size in a full season as in its first week.",
        { facts: [["Qualified players", "50+", "shots in each rest group"], ["Rest states compared", "0 vs 2–29", "days off between appearances"], ["Metric", "eFG%", "threes weighted 1.5×"]] },
        "Historical seasons come from a verified export. Current-season ESPN observations update separately after fixture and box-score checks. A first observed appearance has no inferred prior-season rest. A current player joins their historical career when the name matches exactly one player who appeared in the last eight seasons; rookies and ambiguous names stay separate. Career estimates use historical seasons only.",
      ] },
      { id: "career-estimates", h: "How career estimates are adjusted", b: [
        "Historical career estimates need at least 150 shots in each rest group. Raw records remain available below that floor. Standard errors use the observed variance of attempts worth zero, one or one-and-a-half eFG makes. A single attempt cannot estimate sampling variation; repeated identical outcomes do not establish certainty.",
        "Each raw gap is then pulled toward the average gap of all eligible players. Noisier gaps are pulled harder. This tames extreme values from small samples. It does not remove differences in opponents, shot selection or why games were missed.",
      ] },
      { id: "what-this-cannot-see", h: "Full limitations", b: [
        { ul: [
          "<b>Shot difficulty.</b> A rested player taking harder shots against a set defence can shoot worse while playing better.",
          "<b>Why a player missed games.</b> An injury and planned rest leave the same gap but not the same recovery.",
          "<b>Preseason and exhibition games</b> are not in the appearance history. When an unknown appearance could change a player's rest group, those shots are dropped from both groups.",
          "<b>Opponent quality and defensive scheme.</b>",
          "<b>Minutes and fatigue within a game.</b> This is about rest before tip-off, not late-game legs.",
          "<b>One season can hold too few shots</b> to tell a real rest pattern from chance. Check the uncertainty and other seasons before reading much into a split."] },
      ] },
    ],
    where: [["Shooting by rest, the study", "shooting.html"], ["All studies", "studies.html"]],
    sources: ["Historical seasons: a verified export of player shots and appearances", "Current season: ESPN observations, updated after fixture and box-score checks", "Regular-season shots only; NBA Cup games count toward rest"],
  };

  T["shot-value"] = {
    source: "real:src/app/behind-the-data/shot-value/page.tsx",
    group: "studies", nav: "Shot value", q: "What is a shot from each place on the floor worth?",
    h1: "Shot value is what a shot from each spot on the floor is worth to a league-average shooter.",
    sub: "A model estimate of shot value at each court location, fitted to league shooting data. Defender position and shooter skill are outside this model.",
    keep: "Every shot from the same cell in the same season gets the same value, whoever shot it and however it was guarded.",
    sections: [
      { id: "what-is-computed", h: "Expected value by court location", b: [
        "The half court is split into one-foot cells. For each cell, the model estimates how often a two and a three go in, then blends them by how often the league shoots each from that cell in that season.",
        { pre: `r3    = threes ÷ all shots in the cell
xeFG% = 100 × [ (1 − r3) × P(two)
              + r3 × 1.5 × P(three) ]` },
        "P(two) and P(three) are make probabilities. The 1.5 is the eFG% credit for the extra point on a three.",
        "xeFG% is the model’s estimate for league-average shooting at a spot. The difference view shows the location model minus the zone baseline, in percentage points. It compares two models, not a team’s shooting with an expectation.",
        "A three can go in less often than a two and still be worth more. The eFG% scale accounts for the extra point.",
      ] },
      { id: "two-surfaces", h: "Comparing the two location models", b: [
        "<span class=\"chip-ill\">Evaluation recorded 2026-07-02</span>",
        "The zone baseline uses the average make rate for each cell’s official zone and distance range. A category missing from training falls back to the overall make rate. The gradient-boosted model uses distance and angle from the basket, so its estimate can change within a zone. It treats the left and right sides as one.",
        { facts: [["Location model", "gbm-v1", "gradient boosting"], ["Baseline", "baseline-zone-v1", "official zone averages"], ["Model's edge", "~1%", "log-loss / Brier"]] },
        "Tested season by season, each season predicted from earlier ones only, the location model improved log loss and Brier score by about one percent over the zone baseline. Those scores measure probability quality. It does not mean one percent more shots called correctly.",
        "The maps use models refitted on every training season, including the seasons shown. They are reference surfaces, not the held-out predictions that were tested. Period is fixed at the training average and home/away at 0.5, so neither varies by cell. New seasons need a separate data and surface update.",
      ] },
      { id: "what-this-is-not", h: "Shot context the model cannot see", b: [
        "The location data has no defender distance, shot clock, touch time or dribbles. A wide-open corner three and a contested one off the dribble get the same value in the same cell and season.",
        "Shot value is what a shot from a spot is worth on average. It cannot say whether one particular shot was a good one.",
      ] },
      { id: "what-this-cannot-see", h: "Full limitations", b: [
        { ul: [
          "Defender distance and contest level.",
          "Shot clock, touch time, dribbles, and whether the shot was assisted.",
          "Shooter skill. Players with different shooting records receive the same expected value from the same cell.",
          "Cell values do not change with the score, the period, or whether the play was a scramble or a set.",
          "Sparse cells rest on few shots. The values are model outputs, not each cell's raw make rate; square size shows how many shots were taken there."] },
      ] },
    ],
    where: [["The shot map", "shot-value.html"], ["All studies", "studies.html"]],
    sources: ["NBA shot charts (nba_api), from 1996-97; used only for expected shot value; no defender or tracking data", "Model evaluation recorded 2026-07-02"],
  };

  T["availability"] = {
    source: "real:src/app/behind-the-data/availability/page.tsx",
    group: "studies", nav: "Availability and absences", q: "How is a missing player's contribution estimated?",
    h1: "Availability cost links the players missing from a game to its final margin, in points, after the game is played.",
    sub: "How missing rotation players relate to final margin. Absences are known only after a game is played, so nothing here forecasts tonight's lineup.",
    keep: "Absences are known only after a game. Nothing here says who plays tonight, and the separate absence effects must not be added together.",
    sections: [
      { id: "what-counts-as-missing", h: "Who counts as a missing player", b: [
        "A missing player is someone in the team’s recent rotation who did not play. The rotation comes from earlier games, because a box score can leave out players who sat.",
        { pre: `rotation  2+ appearances with minutes
          in the team's last 5 games
          this season, averaging
          15+ minutes
missing   in the rotation, but did
          not play tonight` },
        { facts: [["Rotation window", "5 games", "earlier games this season"], ["Rotation threshold", "15 min", "average per appearance"], ["Typical rotation", "8.7", "players, measured"]] },
        "A long absence counts for at most its first four games. After four straight misses, the player no longer has 2 games in the window. A player with fewer recent games can drop out sooner.",
        "The window restarts each season, so a team is measured from its sixth game, and players who left in the off-season never count as missing. The short window follows trades, coaching choices and injuries. It can miss a player whose minutes were already falling before an injury.",
        "A confirmed appearance counts as present even when its minutes are unclear. Games where unclear participation could change the result are left out, which thins older seasons most. An unclear box score is never read as proof of an absence.",
      ] },
      { id: "what-an-absence-is-worth", h: "Estimating a player's missing contribution", b: [
        "Each absence is weighted by Game Score, a one-number summary of a box score. A player’s value is their Game Score average over up to 20 earlier games with minutes (at least five), minus the team’s rotation median.",
        { pre: `GmSc  = PTS + 0.4·FGM − 0.7·FGA
      − 0.4·(FTA − FTM)
      + 0.7·ORB + 0.3·DRB + STL
      + 0.7·AST + 0.7·BLK
      − 0.4·PF − TOV
value = max(0, GmSc average
               − rotation median)` },
        "The average is taken from the player’s last game in the window and ends before it, so that game’s own line is not included. The rotation median stands in for a replacement. A player above it adds positive value; one at or below it adds zero. It does not say who actually took the minutes.",
        "A rotation player without enough earlier games has no estimate and adds no value. They still count toward the rotation size.",
        "Five weightings were tried against the same baseline: minutes, points, raw Game Score, Game Score above replacement, and a simple best-player-out flag. Value above replacement fit best. Minutes alone was the weakest continuous measure. The comparison is in ml/availability_quality.py. It measures fit, not a held-out forecast.",
      ] },
      { id: "turning-that-into-points", h: "Estimating the association with final margin", b: [
        "Each estimate comes from a regression on the final score margin, so results are in points.",
        { pre: `home margin ~ home court
  + strength gap    (home − away)
  + season position (away − home)
  + schedule terms  (away − home)
  + absence value   (away − home)` },
        "Each term is a gap between the teams, so equal values cancel. Team strength is each side’s win rate in earlier games only, pulled toward .500 early in a season so an October record is not taken at face value. It keeps a better team’s edge from being credited to the other side’s absences.",
        "“Best player” is the rotation member with the highest Game Score average. The best-player-out estimate compares one side missing its best player with the other side not missing theirs. It is not a fixed penalty for every star.",
        { facts: [["Games measured", "25,435", "1997-98 through 2025-26"], ["Best player out", "3.03 pts", "t = 16.4"], ["Per point above replacement", "0.28 pts", "t = 20.6"]] },
        "The absence measures overlap heavily. Put in one model together, their estimates swing and one even flips sign. So each figure comes from its own model. Read them as separate answers, and never add them up.",
        "The t-values use plain regression standard errors, not adjusted for the same teams and players appearing again and again. These are observed associations, not proof that an absence caused the change in margin.",
      ] },
      { id: "why-the-schedule-still-counts", h: "Schedule results after accounting for absences", b: [
        "Teams sometimes rest players on the second night of a back-to-back. If that drove the schedule effects, adding absences to the model would shrink them. It barely does:",
        { table: { cap: "Schedule terms alone and with absences in the model", head: ["Term", "Alone, coef.", "With absences, coef.", "Change %"], rows: [["Back-to-back", "1.856", "1.692", "−8.8"], ["Altitude, visitor", "1.734", "1.663", "−4.1"], ["Overtime last game", "0.538", "0.503", "−6.4"], ["Schedule density", "0.283", "0.262", "−7.4"]] } },
        "Each of the four moves by under 9%. Measured absences explain little of the schedule effect here. That does not rule out unmeasured absences, changes in playing time, or other factors.",
      ] },
      { id: "what-this-cannot-see", h: "Full limitations", b: [
        { ul: [
          "<b>It is not a forecast.</b> Who sat is known only after the game. Lineups settle shortly before tip, so nothing here says who will play tonight.",
          "<b>It does not know why a player was out.</b> Injury, load management, suspension and personal reasons are one category here.",
          "<b>It does not know who took the missing minutes.</b> The team's rotation median is a stand-in, not the actual substitute.",
          "<b>Game Score sees little defense</b> and can undervalue a defensive player.",
          "<b>Missing box-score fields are filled with zero</b> for Game Score, which can skew estimates from incomplete records.",
          "<b>Most of what decides a game is not here.</b> Final margins have a standard deviation of 13.9 points. With records, schedule and absences included, the model's error is still 12.6 points.",
          "The margin comparison covers 1997-98 through 2025-26, wherever sources support it. Both teams need usable histories for a game to count.",
          "Coverage varies by season, and some early seasons are thin or missing. Yearly rates describe the games included, not a league-wide trend."] },
      ] },
    ],
    where: [["Absences, the study", "absences.html"], ["All studies", "studies.html"]],
    sources: ["Player box scores from 1996-97 (NBA / hoopR); the study filters them further", "ml/availability_quality.py, the weighting comparison"],
  };

  T["playoffs"] = {
    source: "real:src/app/behind-the-data/playoff-predictions/page.tsx (history parts only)",
    group: "studies", nav: "Playoffs", q: "How are playoff series compared by how long each team's last round ran?",
    h1: "Playoff rest compares how series went after a long or short previous round. FullCourt shows that history and does not pick series.",
    sub: "How series results are grouped by each team's previous round and by days of rest before Game 1. History only.",
    keep: "A pattern in past series is not a cause and not a pick. Series results cannot separate fatigue from team quality.",
    sections: [
      { id: "what-we-show", h: "What FullCourt shows, and what it does not", b: [
        "FullCourt shows how past series went, grouped by how long each team’s last round ran. It does not pick series and shows no series probabilities.",
        "Playoff games are left out of the regular-season win rates. Played playoff games still count toward workload. Round 1 has no earlier round, so none of this applies there.",
      ] },
      { id: "isn-t-that-just-the-better-team", h: "Accounting for team strength", b: [
        "A short previous series can mean a strong team as well as a rested one. To narrow that down, this keeps only teams that closed their own last round early, then splits them by how long their opponent’s last round ran. It narrows the comparison but does not remove differences in team quality.",
        { table: { cap: "Teams that closed their own last round early, by their opponent’s last round", head: ["Opponent’s last round", "Series won %", "Record edge, win % pts"], rows: [["Opponent closed early (74 series)", "68.9", "+8.9"], ["Opponent went long (90 series)", "85.6", "+11.0"]] } },
        "The two groups are 16.7 points apart. Teams facing a long-series opponent also had slightly better records, which muddies the comparison.",
        "A second cut: rounds 2 and later, teams within eight points of each other in regular-season win percentage, with no filter on the team’s own last round. Teams won 53.2% against an opponent that closed early and 67.9% against one that went long (62 and 78 series), a gap of 14.7 points.",
        "For teams that went long themselves, the gap reverses by 6.2 points. So the pattern depends on both teams’ last rounds.",
      ] },
      { id: "days-of-rest", h: "The same question by days of rest", b: [
        "By days of rest before Game 1, rounds 2 and later:",
        { table: { cap: "Home-court team’s series wins, by its rest against the opponent’s", head: ["Home-court team’s rest vs opponent", "Series won %"], rows: [["2 or more days short (67 series)", "65.7"], ["within a day either way (92 series)", "59.8"], ["2 or more days rested (121 series)", "83.5"]] } },
        "What we cannot tell you: whether this is fatigue. A team that needed seven games may also be weaker than its record says. Series results cannot separate the two, and they say nothing about player recovery.",
      ] },
      { id: "how-a-round-is-counted", h: "How a round’s length is counted", b: [
        "“Closed early” means winning the last round within one game of a sweep. “Went long” means two or more games beyond a sweep: game 6 or 7 of a best-of-seven, game 5 of a best-of-five. Grind counts games beyond a sweep, not games played, because 136 of 320 first rounds here were best-of-five. In those, five games is the full distance, not an early close.",
        { pre: `grind = games played − 4  (best of 7)
        games played − 3  (best of 5)` },
        "First rounds were best-of-five through 2001-02.",
      ] },
      { id: "what-this-cannot-see", h: "Full limitations", b: [
        { ul: [
          "Injuries and expected player availability.",
          "Matchups and style. A team built to beat one opponent and not another looks the same in win percentage and seeding.",
          "In-series changes. Coaches adjust rotations and schemes between games; these groups use facts from before the series only.",
          "Roster changes, except as they show up in regular-season results."] },
      ] },
    ],
    where: [["Playoff rest, the study", "playoffs.html"], ["All studies", "studies.html"]],
    sources: ["Playoff series results, with each team's previous round and days of rest before Game 1", "Regular-season win percentage for the second comparison cut"],
  };

  T["officiating"] = {
    source: "real:src/app/behind-the-data/officiating/page.tsx",
    group: "studies", nav: "Officiating", q: "What counts as an error in the NBA's close-game reports?",
    h1: "Officiating counts the errors the NBA itself graded in its Last Two Minute reports.",
    sub: "How we count errors in the NBA's Last Two Minute reports.",
    keep: "These are the NBA's own reviews of selected close-game endings. They cannot measure whole-game accuracy or say which official erred.",
    sections: [
      { id: "the-reviewed-sample", h: "Which games are reviewed", b: [
        "Since 2017–18, the NBA publishes a report for every game within three points at any time in the last two minutes of the fourth quarter or overtime. Each report grades the calls, and the important non-calls, in that stretch. FullCourt shows regular-season reports only.",
        "Reports began on March 2, 2015, so 2014–15 is a partial season. Before 2017–18, a game qualified if it was within five points at the two-minute mark. The NBA has also changed how it presents calls over time, which limits comparisons across eras.",
        "We check that every report in the NBA's archive or season index was collected. We do not check whether that index lists every eligible game.",
        "<a class=\"textlink\" href=\"https://official.nba.com/nba-last-two-minute-reports-frequently-asked-questions/\" rel=\"noopener\">NBA report criteria and definitions <span aria-hidden=\"true\">↗</span></a>",
      ] },
      { id: "counts-and-comparisons", h: "What the verdicts mean", b: [
        { table: { cap: "The four NBA verdicts", head: ["Code", "NBA verdict", "Meaning"], left: true, rows: [["INC", "Incorrect non-call", "A missed call; counted as an error."], ["IC", "Incorrect call", "An incorrect whistle; counted as an error."], ["CC", "Correct call", "A correct whistle; retained in the report."], ["CNC", "Correct non-call", "Correctly allowing play to continue; retained in the report."]] } },
        { pre: `missed-call share = missed calls
                    ÷ all errors
errors per game   = all errors
                    ÷ reviewed games` },
        "An error is an INC or an IC. Ungraded entries stay visible and are not counted as correct. Old labels “Undetectable”, “NCI” and “NCC” are kept separately and left out of error counts; we do not guess what NCI or NCC meant.",
        "<b>Limits of these comparisons.</b> A game with no identified errors is not proof of perfect officiating. A reviewed decision may already reflect replay or a successful challenge. The headline measures the mix of errors, not how accurate the whistle was.",
        "The season strip plots each value on a labeled 50–100% scale. Each season covers different games and different amounts of overtime. These comparisons cannot show a change in referee intent, consistency or whole-game accuracy.",
      ] },
      { id: "browsing-and-sources", h: "Filters, quotations and source links", b: [
        "Team and call-type filters change the game browser only. Chip counts are league-wide errors for the selected season. Picking an error type hides games with no errors; filtering by team alone keeps them.",
        "Call categories keep the NBA's distinctions, with spacing cleaned up and a few labels shortened. Quoted verdicts keep the NBA's wording, without its HTML formatting.",
        "Early reports are PDFs. Their text keeps the NBA's wording, with line breaks removed. Each report records the original PDF link and hash. Video links inside PDFs have not been checked; the source PDF stays available.",
        "Crew names come from verified assignment data. Missing assignments are marked unavailable. Knowing the crew does not tell you which official made a call.",
        "Videos open on the NBA's own pages, which control playback. Team helped/hurt rankings are not shown: the NBA's summary totals disagree with its event-level data, and the event-level fields are incomplete.",
      ] },
      { id: "freshness-and-revisions", h: "Data dates and report revisions", b: [
        { table: { cap: "The two dates shown", head: ["Date shown", "Meaning"], left: true, rows: [["Data through", "The latest reviewed game date."], ["Last successful refresh", "When collection finished for the published snapshot."]] } },
        "A daily job collects new reports for review. The public snapshot changes only after review and deployment, and a failed or partial run leaves it untouched. A report that vanishes from the NBA's index must be reviewed before anything is published.",
        "Raw snapshots and manifests are saved with each refresh. Every published report keeps its source hash in its filename, so a revised report cannot quietly replace the one a page already showed.",
      ] },
      { id: "research-archive", h: "Earlier referee research", b: [
        "The foul-pattern table, timing comparisons and official-player studies use different samples from the Last Two Minute reports. They are in the <a href=\"@method?topic=referees\">archived referee methods</a>.",
      ] },
    ],
    where: [["Close-game reviews", "officiating.html"], ["All studies", "studies.html"]],
    sources: ["The NBA's Last Two Minute reports, regular season, from March 2, 2015", "Crew names from verified assignment data", "NBA report criteria and definitions (official.nba.com)"],
  };

  T["referees"] = {
    source: "real:src/app/behind-the-data/referees/page.tsx",
    group: "archive", nav: "Referees (archive)", q: "How were foul patterns compared across officials' games?",
    h1: "The referee archive compares foul patterns across officials' games and cannot say who made a call.",
    sub: "Archived. How foul patterns are compared across officials' games: season adjustments, sample bars, and tests against random assignment. Calls are credited to the whole crew.",
    keep: "Archived research on how often fouls were called in each official's games. It cannot say who made a call or whether it was right.",
    sections: [
      { id: "results", h: "Where the results are", b: [
        "The results sit beside their chance figures in <a href=\"@methods#referees\">the referee archive on the hub page</a>. This article explains how they were made. No official is named here.",
      ] },
      { id: "the-unit-is-a-crew-s-game", h: "What an official's row represents", b: [
        "Three officials work each game, but the play-by-play does not say who made a call. So every foul is credited to the whole crew.",
        { pre: `each game counts for all 3 officials
  ⇒ a rate includes crewmates' calls
  ⇒ it cannot isolate one official` },
        "Officials rotate partners over time, which softens any one crewmate’s pull. That is not random assignment, so it does not remove every confound. The figures describe games an official worked, not calls they made.",
      ] },
      { id: "where-the-numbers-come-from", h: "The research samples", b: [
        "The studies use saved ESPN play-by-play and box scores, so every test reads the same game records. They are archived studies through 2025-26, not a live officiating feed. The league’s Last Two Minute reports are a separate source.",
        "There are three game counts, because each study needs different inputs and was extracted at a different time. Each reports its own total.",
        { facts: [["Foul mix", "11,952", "needs a box score · 684 excluded"], ["Timing", "12,403", "needs only the play stream"], ["Folklore", "13,114", "plus 913 playoff games"]] },
        "Timing covers more games than the foul mix, because some games have a play stream but no box score. The folklore study covers more than either. It was rebuilt later and keeps games where ESPN lists a standby fourth official, which the earlier extracts dropped. Only the folklore study uses playoff games, and only for its playoff questions.",
      ] },
      { id: "how-a-tendency-is-measured", h: "Comparing foul shares within each season", b: [
        "The rulebook changes, and so does the way games are called. 2015-16 and 2025-26 are different games. So each figure is a gap from the league’s average in the same season. It uses shares of fouls, not counts, wherever game pace could pass for a tendency.",
        { pre: `gap = official's share of foul type
      − league share, same season
bold   when |z| ≥ 2
shown  official has 200+ games` },
        { facts: [["Emphasis bar", "|z| ≥ 2", "two standard errors"], ["Publication bar", "200 games", "minimum sample shown"], ["Officials shown", "74", "of 126 in the data"]] },
        "About one cell in twenty clears |z| ≥ 2 by chance alone. That is roughly 19 of the 370 cells in this table, so a bold cell does not prove an individual tendency, and the page does not lead with a name. Muted cells stay visible. A table of only the striking cells would hand the reader a pattern picked for them.",
      ] },
      { id: "the-window", h: "Why each row uses the latest 200 games", b: [
        "Careers here run from 200 games to more than 600. A z-score bar moves with sample size: an effect that clears |z| ≥ 2 over 700 games may not over 200. Foul patterns also drift over a career.",
        "A pre-registered test split every official with 350+ games into their latest 200 games and everything before. 37 of 312 cells moved beyond |zΔ| ≥ 2 (11.9%), where chance gives about 4.6%. Career averages can hide real change.",
        "So since 2026-08-24, each official is scored on their latest 200 games. Every row has the same sample and the same bar. That bar is harder to clear at 200 games: the table bolds 86 cells, where career totals bolded 120. The career figures are in the same published file.",
        "The same pre-registration tested a season-by-season split. It cleared its bars (11.8% of official-season cells beyond |z| ≥ 2; 75.2% sign agreement within an official). It is left out of the table only because a season axis would make it far larger. The published file keeps those results.",
      ] },
      { id: "the-test-that-carries-the-verdict", h: "Comparing officials with random assignments", b: [
        "Some officials will always clear a bar, so counting them proves nothing. The verdict comes from one question: are officials more spread out than the same games dealt out at random?",
        { pre: `observed  spread of officials' means
null      reshuffle each official's
          games within each season,
          2,000 times
verdict   how often the null spread
          reaches the observed one` },
        "Reshuffling within seasons keeps the era out of it: two officials from different decades cannot look different just because league foul rates changed. And because it is one test, not one per official, it cannot single out a name by luck. Other questions on the page still need their own correction for multiple tests.",
      ] },
      { id: "interpreting-an-extreme-pair", h: "Unusual official-player records and chance", b: [
        "Check enough official-and-player pairs and some records will look extreme by chance. The folklore study compares each record with that expectation. An unusual record alone does not show bias.",
        { table: { cap: "The folklore sweep", head: ["Measure", "Value"], left: true, rows: [["Pairs examined", "689"], ["Minimum shared playoff games", "10"], ["Smallest p expected from chance", "0.00145"], ["The most famous pair", "0.0016"]] } },
        { table: { cap: "Pairs under each cutoff, found against expected by chance", head: ["Cutoff", "Pairs under it, found", "By chance, expected"], rows: [["p < 0.01", "7", "6.9"], ["p < 0.05", "27", "34.5"]] } },
        "With 689 pairs, the smallest p-value chance alone should produce is about 0.00145 (one divided by the number of pairs). The famous pair is less extreme than that. The chance counts are the number of pairs times each cutoff.",
        "These are rough references, not a significance test. They assume independent pairs, and these pairs share games and players. One-sided and two-sided p-values also differ; the sweep is two-sided, so every pair is quoted two-sided too.",
      ] },
      { id: "fixed-before-anything-was-run", h: "Preregistered questions and decision rules", b: [
        "Testing many questions and reporting only the good ones exaggerates the evidence. So the questions and decision rules were written down before any analysis ran.",
        { facts: [["Axes A · B · C", "ADR 0007", "accepted 2026-08-06"], ["Player-level (D)", "Own file", "committed before the playoff data existed"], ["Nulls published", "All of them", "a null ships the page"]] },
        "Two results of that. The Q4 “clutch” question could only run if a broader per-quarter test passed first. It passed; the clutch test then came back null, and that is published. And the five famous claims were named in writing before the playoff data was even fetched, so none was chosen after seeing its result.",
        "Every null is published: player foul rates, player win records, star foul trouble, crowd effects and make-up calls, including tests that missed their evidence bars.",
      ] },
      { id: "what-this-cannot-see", h: "Full limitations", b: [
        { ul: [
          "<b>It cannot attribute a call to an individual.</b> Each figure describes the games an official worked with two crewmates.",
          "<b>It cannot judge whether a call was correct.</b> The figures measure call frequency, not accuracy.",
          "<b>It cannot see before 2015-16.</b> Named officials are available further back, but the play-by-play detail these measures need is not.",
          "<b>It cannot properly test the playoff legends.</b> A pair shares only a handful of playoff games in a career; both eras of the most famous claim fall below this page's minimum for judging a pair.",
          "<b>It cannot undo how a claim was found.</b> A record spotted by scanning past results can only be confirmed on games nobody had seen yet, and there are rarely enough of those.",
          "<b>It cannot separate officiating from changes in how teams play</b> while leading or trailing. The score-state gradient is an association, not a causal estimate."] },
      ] },
    ],
    where: [["The referee archive, on the hub page", "methods.html", "#referees"], ["Close-game reviews", "officiating.html"]],
    sources: ["Saved ESPN play-by-play and box scores, archived through 2025-26", "src/data/referee-timing.json and referee-career-drift.json", "ADR 0007, the preregistered questions and decision rules"],
  };

  T["data-and-limits"] = {
    source: "real:src/app/behind-the-data/data-and-limits/page.tsx",
    group: "sources", nav: "Data and limits", q: "Where does the data come from, how far back does it go, and what is left out?",
    h1: "FullCourt's data runs from 1985-86, coverage varies by field, and some games are left out on purpose.",
    sub: "Data sources, season coverage, exclusions, and known gaps in FullCourt's analyses. Supported seasons: 1985-86 to 2026-27; field coverage varies.",
    keep: "Coverage differs by field and season. A missing input is not evidence that no overtime, travel or other event happened.",
    sections: [
      { id: "coverage", h: "Data sources and coverage", b: [
        "Coverage depends on the field. Each entry gives the source and the earliest season used here. Individual studies filter further.",
        { table: { cap: "Source and earliest season, by field", head: ["Field", "From", "Source", "Note"], left: true, rows: [
          ["Player box scores", "1996-97", "NBA / hoopR", "Through 2025-26. Shooting and Availability each filter this further, so source coverage is not the regression sample."],
          ["Last Two Minute reports", "2014-15", "NBA Official", "Regular-season reports through 2026-27. They cover only selected close-game endings."],
          ["Schedules, scores, results", "1985-86", "NBA feeds; ESPN", "Completed seasons come from NBA feeds; the current season's schedule and nightly scores from ESPN."],
          ["Overtime periods", "1985-86", "ESPN; NBA box scores; reviewed team records", "Period scores and team minutes confirm overtime. Saved NBA box scores and reviewed records settle gaps and conflicts."],
          ["Tip-off times", "Historical coverage varies", "NBA feeds; ESPN", "Without a tip time, the back-to-back multiplier uses its flat value."],
          ["Neutral-site venues", "Historical coverage varies", "ESPN; NBA and venue records", "Known international games use their real arenas. An alternate home arena is not automatically neutral."],
          ["Shot locations", "1996-97", "NBA shot charts (nba_api)", "Used only for Expected Shot Value. No defender or tracking data."]] } },
        "Earlier input coverage remains uneven despite archived corrections. The same formula uses the fields available for each game, so a 1994 score and a 2024 score are not built from identical information.",
      ] },
      { id: "excluded-on-purpose", h: "Exclusion rules and their history", b: [
        "These rules apply to the published regular-season rest findings and schedule comparisons. Research fits can use other samples, and each says which.",
        { table: { cap: "Games left out, and why", head: ["Games", "Rule"], left: true, rows: [
          ["Playoffs", "Left out of regular-season rest win rates. Playoff rest is read separately, as series."],
          ["Orlando bubble", "Left out. The part of 2019-20 before the suspension stays in."],
          ["2019-20 in Schedule Edge", "Whole season left out of the rankings, because teams played unequal schedules."],
          ["Preseason", "Left out. Rotations are not regular-season play."]] } },
        "Playoff results never enter the regular-season win rates. Played playoff games can still add to a team’s workload when they fall inside a window.",
        "The 2019-20 Orlando bubble is left out because every game was at one site: no travel to measure and no home crowd. That covers the games between 30 July and 11 October 2020, not the season. The games played before the 11 March suspension involved normal travel, and they are in.",
        "<span class=\"chip-ill\">Exclusion correction: July 2026</span>",
        "Until 30 July 2026, all of 2019-20 was missing, including the pre-suspension games. The rule was an October-to-April date window. It caught the bubble only by coincidence, and it also dropped valid games from seasons that ran on other dates: the May games of 2020-21, which ended 16 May, and of the 1998-99 lockout season, which ended 5 May. The exclusion now uses the bubble dates directly.",
        "One page still leaves out the whole season. Schedule Edge ranks teams within a season, and teams finished 2019-20 with different numbers of games and different access to the restart. Fewer games mean fewer chances to build an edge, so the totals would not compare.",
        "The lockout seasons stay, for the same reason 2020-21 does: 1998-99 ran 50 games and 2011-12 ran 66, both with normal travel and equal schedules for every team. A shorter season alone does not make schedules incomparable.",
      ] },
      { id: "accuracy-of-the-travel-figure", h: "How travel is estimated", b: [
        "Mileage is the straight-line distance between scheduled arenas. Dated venue records cover temporary homes, alternate homes and international games, so two “home” games in different arenas can still involve travel. The 2020 restart uses one campus location and stays out of the regular-season rest findings.",
        "A season total counts each trip in once, starting from the team’s home base, and leaves out the last trip home. A game’s Mileage covers its recent window. Real flights, bus trips, stops at home and overnight stays are not observed, and the model does not guess them from days off.",
      ] },
      { id: "what-this-site-does-not-do", h: "What each model includes", b: [
        "The regular-season fatigue score uses the schedule only: no team strength or expected lineups. Availability cost uses team strength as a control and finds missing players from completed games.",
        "Historical rest splits are associations. They do not isolate what rest causes, and they do not cover everything needed to forecast a game.",
      ] },
      { id: "known-gaps", h: "Known data gaps", b: [
        { ul: [
          "Some archived box-score fields disagree. Reviewed corrections keep each conflict and the evidence used to settle it.",
          "Known neutral games and alternate home arenas use dated venue corrections. The list is not a full audit of every historical arena; a venue it misses can still use the host team's home base.",
          "Arena locations follow documented moves and temporary homes. Straight-line Mileage does not see the airport, the flight path, overnight stays or trips home in between."] },
      ] },
    ],
    where: [["Data status, what is current", "data-status.html"], ["About and privacy", "about.html"]],
    sources: ["NBA feeds; ESPN; NBA / hoopR; NBA Official; nba_api shot charts (see the table above)", "Dated venue records and reviewed corrections"],
  };

  const GROUPS = [["rest", "Rest and schedule"], ["studies", "Studies"], ["archive", "Archive"], ["sources", "Sources"]];
  const ORDER = ["rest-advantage", "schedule-edge", "time-zones", "player-shooting", "shot-value", "availability", "playoffs", "officiating", "referees", "data-and-limits"];
  const ALIAS = { "playoff-predictions": "playoffs", "playoff-rest": "playoffs", "absences": "availability" };
  window.B2DATA = Object.assign(window.B2DATA || {}, { methodTopics: { source: "real:src/app/behind-the-data/*", topics: T, order: ORDER, groups: GROUPS, alias: ALIAS } });
})();
