# Follow a team through its next two weeks

**Owner discussion · December 3, 2026.** Make the team the place a fan starts, the player the place they can go deeper, and the streak the reason they might come back for the next game. Of the original 24 concepts, I would pursue these three together and leave the others in the backlog.

## What the closing spread tells us

The spread is an outside estimate of the home team’s final scoring margin. In 20,209 games, a five-point FullCourt rest advantage corresponded to about **1.50 points in the closing benchmark** and **1.72 points in actual margin**, after adjusting both estimates for pregame strength and season. The adjusted difference was about **0.22 points**, with a 95% interval of roughly **−0.13 to +0.56**. The later 2,450 games were less precise.

That is good evidence that the close already reflects much of the schedule information captured by your score. It cannot tell us whether a bookmaker uses your formula, whether every coefficient is right, or what happened to a particular player. Rest still helps explain why two teams arrived in different circumstances. I would stop treating the closing margin as the product’s target and use the schedule to tell fans what happened and what is coming. [Independent estimates](../../ml/spread_verification_facts.json)

## 1. Start with one team. Compare a second team when it matters.

The first screen I would build on is **By Team**. Pick Houston and see the next fourteen days on one Eastern calendar. Each game shows its opponent, venue, full days off and consecutive-night status. Selecting an opponent adds its schedule alongside Houston’s for those same dates. On a phone, show paired rows for each date. A fan can answer “Who played last night?” without first learning the fatigue formula. Pending Cup fixtures keep their TBD state.

This is the smallest next step. The existing game explanation can open from each matchup. It also gives the player project a home: tapping the team opens its rotation. I would defer a separate league comparison dashboard until fans actually use the second-team control. [Two-week calendar mock](http://127.0.0.1:8774/mocks/calendar.html)

## 2. Invest in player minutes before designing a power rating

**The first player question is “Who absorbed the minutes?”** On March 31, 2026, Houston beat New York 111–94. Jabari Smith Jr. played **39:04**, Amen Thompson **38:51**, and Kevin Durant **34:31**. Three player rows tell a fan something the team score cannot. These are recorded minutes for NBA game 0022501102 in the local 2025–26 player boxes.

Build the first prototype around a single team’s rotation. Show minutes in each of the last five team fixtures, the player’s season median minutes per appearance, and team minutes played in the preceding seven days by each individual. Let a fan open a player and see every contributing game. Keep DNP, missing box and zero recorded minutes distinct. Use a stable player ID and preserve team membership on the game date so a trade does not move old appearances to the new club. Include overtime when checking the team’s minute total.

The archive already contains season player boxes and rosters from 1996–97 through 2025–26. Start with one completed season locally. Check player identity, team totals and missing games before budgeting for daily ingestion or a production database. The fresh minutes study tested a team-level closing residual. Its null result leaves the descriptive rotation question wide open. [Data inventory](2026-12-02-data-inventory.md) · [Minutes study](2026-12-02-previous-minutes.md)

**Give ratings a separate brief.** A workload rank can answer “Who played the most?” A player power rating needs a basketball target. My preferred first target is a player’s *expected contribution per 100 possessions*, with recent playing time shown separately. Box scores alone make defense and teammate effects difficult to distinguish. Start by asking whether a simple, minutes-qualified box-score estimate beats a season-average benchmark on future games. Only consider an adjusted impact model after possession and lineup coverage passes an audit. Show uncertainty and shrink small samples. A 39-minute night is an observation about workload, and on its own says little about player quality.

## 3. Give fans a streak they can open and check

**Houston had won three straight home meetings with New York through the end of 2025–26.** The run began after an 88–108 loss on December 31, 2022.

| Houston home game | Result |
| --- | --- |
| February 12, 2024 | Houston 105–103 |
| November 4, 2024 | Houston 109–97 |
| March 31, 2026 | Houston 111–94 |

Those are the last three eligible home meetings at that historical cutoff. “Can Houston make it four?” would have been a fair preview for the next qualifying meeting. The intervening road meetings do not advance or break this particular streak. Refresh through the latest completed game before writing a present-tense headline. Source: stored final team-sides in `ml/data/fatigue_features.csv`, filtered with `publishableGames()`, excluding neutral venues.

Start with three fixed definitions: consecutive head-to-head wins at a specified venue, wins on the second night of a back-to-back, and road games making at least half of field-goal attempts. For shooting use combined makes divided by attempts within each game and apply the threshold before rounding. A missing box makes the streak unknown across that game. Show the dates, last break, how often the condition held across the full eligible sample, and the next qualifying fixture if confirmed. Let fans explore shorter or ended runs as well. Searching many teams and conditions will surface coincidences; a real sequence makes a good story without supplying the odds of an encore.

## What the owner approved

All eight recommendations were accepted on December 3: keep the existing historical sources; use the close for the aggregate benchmark and paired endpoints for movement; end the current collection at the freeze; keep odds offline; retain the research for owner review; close the minutes replication and register any disjoint follow-up in advance; preserve the recorded projection and design an as-of fidelity check; review the game explanation first. The player and streak directions are the next scope discussion. [Decision record](2026-12-02-proposed-decisions.md)

**My recommendation for the next prototype:** Houston’s two-week calendar, one expandable rotation table, and one streak with its full game list. The question for the next discussion is whether tapping a player should first explain their changing role or compare them with peers. I would start with the role, because a fan can verify the answer game by game.

## Houston prototype

[Open the interactive Houston team page](http://127.0.0.1:8774/mocks/houston-team.html). Its two-week calendar begins March 30, 2026 and supports comparison with all eight opponents in that window. It uses the final schedule as played. Player and streak histories stop on March 29. Houston’s 74 regular-season player boxes through that date reconcile to the corresponding team minutes, including overtime, within the tolerance for rounding individual durations to seconds. The rotation lists 13 players with a recent box entry and a recorded Houston appearance that season. Players open to the last five team games and a full season-to-date log. The Knicks card shows the two previous home wins and the loss that preceded them.
