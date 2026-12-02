# 2026 NBA Cup schedule and FullCourt fatigue audit

Snapshot collected Dec. 2, 2026, around 12:52–12:55 p.m. KST (Dec. 1, 10:52–10:55 p.m. ET). All game dates and tips below use Eastern Time. The audit uses FullCourt source at `65553838`, the live API, a read-only production database snapshot, and current NBA and ESPN schedule feeds.

**FullCourt is missing all 26 newly announced regular-season fixtures.** The database and live Schedule Edge API show 1,200 of the season’s 1,230 regular-season games. Adding the 26 confirmed fixtures changes the projected rest edge in **201 of 228** already-scheduled games from Dec. 12 through Jan. 10. The largest change is **4.08 fatigue points**. The fatigue model itself already handles these games. The operational gap is fixture ingestion and the recalculation that follows it.

## Schedule reconciliation

| Stage | Confirmed by the league | FullCourt at snapshot |
| --- | --- | --- |
| Group play | 60 finals on Oct. 30 and Nov. 6, 13, 20, 24, 25 and 27 | All 60 served as final with both fatigue sides. Each matchup, final score, scheduled UTC tip and overtime count matches NBA.com, including the one group-stage overtime game. |
| Quarterfinals | 2 games Dec. 4 and 2 games Dec. 5 | All 4 missing |
| Two regular-season games for each of the 22 teams eliminated in group play | 7 games Dec. 6, 4 on Dec. 7 and 11 on Dec. 10 | All 22 missing |
| Semifinals | Both on Dec. 8 per the Dec. 1 update. Teams, tips and hosts depend on quarterfinal results and seeding. | Both pending |
| Quarterfinal losers | One regular-season fixture for the two eliminated teams in each conference. Exact dates, matchups, tips and venues remain unconfirmed. | Both pending |
| Championship | Dec. 11 at 8 p.m. ET, Hinkle Fieldhouse, Indianapolis. Finalists pending. | No identified fixture |

The [Dec. 1 NBA Cup schedule](https://www.nba.com/news/emirates-nba-cup-key-dates-schedule?lid=x8qnl4yqrmyp) and [Dec. 8 NBA game pages](https://www.nba.com/games?date=2026-12-08) agree on both semifinals. The [older NBA rules page](https://www.nba.com/news/nba-cup-101) still gives Dec. 8 and/or 9 for the semifinals and multiple possible dates for the losers’ games. The [Dec. 9 NBA slate](https://www.nba.com/games?date=2026-12-09) is currently empty, so this audit leaves the losers’ dates open. The semifinal cards carry NBA IDs `0022601229` and `0022601230` with placeholder tips. The championship card carries NBA ID `0062600001` and a confirmed tip. The [NBA’s season release](https://pr.nba.com/2026-27-nba-regular-season-schedule) explains the two originally open slots per team.

The NBA and ESPN schedule feeds agree on all 26 identified fixtures by ET date, home and away sides, scheduled UTC tip and status. IDs are unique within each feed. Every confirmed fixture is at a team venue. Adding this batch would give 22 teams their full 82 games and leave Atlanta, Boston, Dallas, Detroit, Memphis, Philadelphia, Portland and San Antonio at 81. The two semifinals and two losers’ games bring the schedule to **1,230 regular-season fixtures**. The final is an additional physical game for the two finalists. [NBA regular-season rules](https://www.nba.com/news/nba-cup-101)

## What the fatigue model sees

Group play, quarterfinals, semifinals and the replacement games are regular-season inputs and targets. The championship contributes prior workload for both finalists at a neutral venue. It is excluded from regular-season game counts, standings, evaluation samples and the regular-season Games schedule. The venue resolver has a date-specific Hinkle entry using coordinates 39.84349, −86.167705. Both finalists’ travel is calculated through Indianapolis. [Game eligibility](../../src/lib/db/queries.ts) · [Venue resolver](../../src/lib/neutral-venues.ts) · [Hinkle Fieldhouse venue record](https://www.visitindy.com/directory/hinkle-fieldhouse-at-butler-university/)

An added game changes the previous opponent, venue and tip used to compute recovery between games, back-to-backs and turnaround hours. It can also change consecutive away games, schedule density, travel legs and decayed workload. The model uses a seven-day window for scored travel legs and a 30-day prior-game window for workload. Scheduled prior games carry their known timing and venue. The model uses actual overtime and point margin after a game is final. [Scoring model](../../src/lib/fatigue.ts) · [Prior-game inputs](../../src/lib/fatigue-recent-games.ts)

The guard starts with Dec. 5 targets because Dec. 4 is the first possible preceding Cup game. It can extend through Jan. 10 based on the Dec. 11 final. For known non-finalists it uses Jan. 9. The guard currently requires a valid identified championship fixture even for a team already eliminated, so adding the 26 fixtures alone would still leave Games fatigue and rest comparisons withheld throughout the applicable window. It also requires a complete team schedule and fresh stored/published values. [Cup readiness implementation](../../src/lib/cup-fatigue-readiness.ts) · [D-146](../DECISIONS.md#d-146--cup-계산-보류-경기-전-전적과-연장-표기-2026-10-26)

## Replay of the 26 confirmed games

The replay runs the shipped scorer twice, first with the stored schedule and then with the 26 confirmed fixtures inserted in memory. The baseline replay reproduces all 456 stored fatigue scores for the 228 comparison fixtures. Both runs use the same production team locations, played scores and overtime, and the same projections for future games. It excludes the unresolved semifinals, losers’ games and championship. The comparison estimates what the data update changes. It does not estimate wins or a causal effect on performance. Positive rest edge means the home team has the lower fatigue score.

| Existing fixtures | Games | Team-side scores changed | Game rest edges changed | Changed home/away/even classification | Crossed the 3-point edge threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| Dec. 12–13 | 14 | 23 of 28 | 14 | 6 | 2 |
| Dec. 12–Jan. 10 | 228 | 377 of 456 | 201 | 25 | 10 |

The last changed edge from this batch alone is on Jan. 9. Twenty-five classification changes move between a favored side and even at FullCourt’s 0.50 threshold. Seven raw differentials change sign, with no direct home-to-away or away-to-home reversals at that threshold. [Rest-advantage classification](../../src/lib/rest-advantage-evidence.ts)

| Existing game | Stored schedule replay | Confirmed fixtures replay | What moved |
| --- | ---: | ---: | --- |
| Dec. 13, LAC at SAS | SAS +0.65 | SAS +4.73 | The Clippers’ previous game moves from Dec. 2 to Dec. 10. Their seven-day game count goes from 0 to 2 and estimated travel from 1,209 to 4,269 miles. San Antonio still has one unresolved regular-season game. |
| Dec. 12, ORL at PHI | PHI +0.34 | PHI +3.40 | Orlando goes from 0 to 2 games in seven days. Its most recent game moves to Dec. 10. Philadelphia still has one unresolved regular-season game. |

The championship can add meaningful fatigue on top of the 26-fixture replay. For example, in a hypothetical Dec. 8 Atlanta and Dallas semifinal-win scenario, inserting an Atlanta–Dallas final at Hinkle raises Atlanta’s Dec. 12 fatigue at Portland from 2.61 to 6.65 and turns it into a back-to-back. Dallas’s Dec. 14 fatigue hosting Milwaukee rises from 0.00 to 2.35. This sensitivity calculation isolates the championship. The bracket outcome, semifinal tip times, overtime and final margin are unknown.

## Where the live product differs

| Surface | Readback | Finding |
| --- | --- | --- |
| Games by date | Dec. 4–11 returned empty arrays. All 8 games on Dec. 12 were marked pending for both teams and withheld the rest edge. | Confirmed December fixtures are absent from storage. The guard is withholding downstream scores. [Dec. 4 API](https://fullcourt.fyi/api/games/2026-12-04) · [Dec. 12 API](https://fullcourt.fyi/api/games/2026-12-12) |
| Games by team | Atlanta and the Clippers each returned 80 games. The inspected Dec. 12/13 entries withheld the edge. | Both the first-round and eliminated-team paths show the missing calendar slots. [Atlanta API](https://fullcourt.fyi/api/games/team?season=2026-27&team=ATL) · [Clippers API](https://fullcourt.fyi/api/games/team?season=2026-27&team=LAC) |
| Season Report | 1,200 stored regular-season fixtures, 305 finals through Dec. 1 ET and zero completed games missing fatigue. | The December omissions have no effect on already-played rest calculations. The final-game sample grows when eligible fixtures are played and collected. [Season Report API](https://fullcourt.fyi/api/season-report?season=2026-27) |
| Schedule Edge / Schedule Disparity | Provisional, 30 fixtures missing, 889 projected games with scores. | The endpoint reads stored fatigue and derives rest/density from the partial schedule without applying the Games readiness guard. Its provisional flag is accurate, and its projected totals still reflect the missing fixtures. The 81/82 candidate passes rankability’s spread tolerance, so importing the confirmed 26 alone would leave this publication issue in place. [Schedule Edge API](https://fullcourt.fyi/api/schedule-disparity?season=2026-27) · [Schedule Edge implementation](../../src/lib/schedule-disparity-server.ts) |

The daily ESPN sync updates games by ET date and teams. It never inserts a missing fixture. The most recent verified scheduled run was green and refreshed 49 games from the existing schedule. The manual source workflow is explicitly blocked. An in-memory preflight with the production identities found zero ID and fixture collisions for the 26 additions, but the current ESPN seeder rejects the interim 81/82 split. The routine projection stage fills missing scores, while the daily fatigue refresh covers the next 14 days. Adding fixture rows needs a separate refresh of existing affected projections if they are to agree immediately through Jan. 10. [Daily workflow](https://github.com/mhju0/fullcourt/actions/runs/46621459875) · [ESPN score sync](../../scripts/sync_scores_espn.ts) · [ESPN seed contract](../../scripts/seed_upcoming_season_espn.ts) · [Projection runner](../../scripts/project_fatigue.ts)

## All 26 confirmed fixtures

The scores below are projections from the replay, with home and away inputs known at the snapshot. An edge of less than 0.50 in either direction is even. Dec. 4 quarterfinals are the only confirmed fixtures with a back-to-back team in this replay. Atlanta has 24 hours between scheduled tips and San Antonio 25½ hours. [NBA Dec. 4](https://www.nba.com/games?date=2026-12-04) · [Dec. 5](https://www.nba.com/games?date=2026-12-05) · [Dec. 6](https://www.nba.com/games?date=2026-12-06) · [Dec. 7](https://www.nba.com/games?date=2026-12-07) · [Dec. 10](https://www.nba.com/games?date=2026-12-10)

| Date ET | Tip ET | Away at home | NBA ID | ESPN ID | Home fatigue | Away fatigue | Projected edge |
| --- | --- | --- | --- | --- | ---: | ---: | --- |
| Dec 4 | 7:00 PM | PHI at ATL | `0022601202` | `401909450` | 6.83 | 4.72 | PHI +2.11 |
| Dec 4 | 9:30 PM | SAS at DAL | `0022601203` | `401909451` | 2.97 | 7.74 | DAL +4.77 |
| Dec 5 | 7:30 PM | BOS at DET | `0022601201` | `401909452` | 0.96 | 3.95 | DET +2.99 |
| Dec 5 | 10:00 PM | MEM at POR | `0022601204` | `401909453` | 1.55 | 5.33 | POR +3.78 |
| Dec 6 | 3:30 PM | PHX at HOU | `0022601205` | `401937096` | 0.00 | 2.06 | HOU +2.06 |
| Dec 6 | 5:00 PM | MIL at UTA | `0022601206` | `401937097` | 2.72 | 2.06 | MIL +0.66 |
| Dec 6 | 6:00 PM | ORL at CLE | `0022601207` | `401937098` | 2.11 | 2.73 | CLE +0.62 |
| Dec 6 | 6:00 PM | WAS at NYK | `0022601208` | `401937099` | 1.78 | 3.11 | NYK +1.33 |
| Dec 6 | 7:00 PM | LAL at OKC | `0022601210` | `401937101` | 1.95 | 2.99 | OKC +1.04 |
| Dec 6 | 7:00 PM | LAC at MIN | `0022601209` | `401937100` | 3.16 | 3.70 | MIN +0.54 |
| Dec 6 | 9:00 PM | SAC at DEN | `0022601211` | `401937102` | 2.82 | 2.03 | SAC +0.79 |
| Dec 7 | 7:00 PM | MIA at IND | `0022601212` | `401937103` | 1.40 | 1.95 | IND +0.55 |
| Dec 7 | 7:30 PM | CHA at TOR | `0022601213` | `401937104` | 2.34 | 0.67 | CHA +1.67 |
| Dec 7 | 8:00 PM | BKN at CHI | `0022601214` | `401937105` | 0.00 | 1.60 | CHI +1.60 |
| Dec 7 | 8:00 PM | GSW at NOP | `0022601215` | `401937106` | 1.54 | 1.93 | Even (+0.39) |
| Dec 10 | 7:00 PM | NYK at CHA | `0022601216` | `401937107` | 1.85 | 1.32 | NYK +0.53 |
| Dec 10 | 7:00 PM | CHI at ORL | `0022601217` | `401937108` | 1.72 | 1.89 | Even (+0.17) |
| Dec 10 | 7:00 PM | IND at WAS | `0022601218` | `401937109` | 1.76 | 2.26 | WAS +0.50 |
| Dec 10 | 7:30 PM | NOP at BKN | `0022601219` | `401937110` | 2.18 | 2.02 | Even (-0.16) |
| Dec 10 | 7:30 PM | CLE at MIA | `0022601220` | `401937111` | 2.63 | 1.62 | CLE +1.01 |
| Dec 10 | 8:00 PM | TOR at MIL | `0022601221` | `401937112` | 2.07 | 2.63 | MIL +0.56 |
| Dec 10 | 9:00 PM | OKC at PHX | `0022601222` | `401937113` | 1.82 | 0.91 | OKC +0.91 |
| Dec 10 | 10:00 PM | MIN at SAC | `0022601225` | `401937116` | 1.43 | 3.09 | SAC +1.66 |
| Dec 10 | 10:00 PM | UTA at LAL | `0022601224` | `401937115` | 1.60 | 1.70 | Even (+0.10) |
| Dec 10 | 10:00 PM | DEN at GSW | `0022601223` | `401937114` | 3.35 | 2.05 | DEN +1.30 |
| Dec 10 | 10:30 PM | HOU at LAC | `0022601226` | `401937117` | 2.34 | 2.09 | Even (-0.25) |

## Remaining work

- Before the Dec. 4 games, the first operational priority is fixture ingest. The confirmed batch can be staged against a dedicated partial-season contract, or applied through another approved path that validates fixture identities and preserves existing rows. No production data was written during this audit.
- Once the quarterfinals resolve, confirm and reconcile both semifinal fixtures and the two quarterfinal-loser games. After the semifinals, add the identified neutral championship as workload context and verify that the final never increments the regular-season denominator.
- Refresh projections for impacted dates, verify them through Jan. 10, and check the Games schedule by date and team, Schedule Edge, and the regular-season report. The standings and played-game samples should transition only as finals are recorded. Schedule Edge needs its own incomplete-input handling if it is expected to withhold the same projections as Games.

The local replay, identity preflight and source readbacks are in the ignored `.local/cup-audit-2026-12-02/` directory. The focused Cup readiness, NBA Cup placeholder, physical-workload, Schedule Edge context and season-seed suites passed 48 tests across five files.
