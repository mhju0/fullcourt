/** Replay game 118918 on the frozen snapshot, masking only its visitor's prior final. */
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { FATIGUE_RECENT_LOOKBACK_DAYS, scoreGameFatigue, type FatigueTeam } from "../src/lib/fatigue";
import { neutralizeIfUnplayed, rowToRecentGame } from "../src/lib/fatigue-recent-games";
import { formatEasternDateKey } from "../src/lib/nba-season";

interface Game {
  id: number; external_id: string; date: string; status: string; tip_off_utc: string;
  home_team_id: number; away_team_id: number; home_score: number | null; away_score: number | null;
  overtime_periods: number | null; neutral_site: boolean; neutral_venue_city: string | null;
}
interface Snapshot {
  games: Game[];
  teams: (Omit<FatigueTeam, "altitudeFlag"> & {altitude_flag: boolean})[];
  fatigue: {game_id: number; team_id: number; score: string; computed_at: string}[];
}
const snapshot: Snapshot = JSON.parse(readFileSync(".local/cup-ingest-2026-12-02/prod-2026-27.json","utf8"));
const target = snapshot.games.find(g => g.id === 118918)!;
const previous = snapshot.games.find(g => g.id === 118915)!;
const teams = new Map(snapshot.teams.map(t => [t.id, {...t, altitudeFlag:t.altitude_flag}]));
const et = (g: Game) => g.date.slice(0,10);
assert.equal(et(previous), formatEasternDateKey(new Date(previous.tip_off_utc)));
const cutoff = new Date(et(target) + "T00:00:00Z");
cutoff.setUTCDate(cutoff.getUTCDate()-FATIGUE_RECENT_LOOKBACK_DAYS);

function history(teamId: number, mask: boolean) {
  return snapshot.games.filter(g => g.status === "final" && et(g) < et(target)
    && et(g) >= cutoff.toISOString().slice(0,10) && [g.home_team_id,g.away_team_id].includes(teamId))
    .sort((a,b) => et(a).localeCompare(et(b))).map(g => {
      const h = teams.get(g.home_team_id)!;
      const a = teams.get(g.away_team_id)!;
      return rowToRecentGame(neutralizeIfUnplayed({
        date:et(g), homeTeamId:h.id, awayTeamId:a.id, homeAbbr:h.abbreviation, awayAbbr:a.abbreviation,
        homeLat:h.latitude, homeLon:h.longitude, awayLat:a.latitude, awayLon:a.longitude,
        homeAltitude:h.altitudeFlag, awayAltitude:a.altitudeFlag, neutralSite:g.neutral_site,
        neutralVenueCity:g.neutral_venue_city, tipOffUtc:new Date(g.tip_off_utc), overtimePeriods:g.overtime_periods ?? 0,
        homeScore:g.home_score, awayScore:g.away_score, status:mask && g.id === previous.id ? "live" : g.status
      }),teamId);
    });
}
function replay(mask: boolean) {
  return scoreGameFatigue({
    game:{date:et(target),tipOffUtc:new Date(target.tip_off_utc),neutralSite:target.neutral_site,neutralVenueCity:target.neutral_venue_city},
    homeTeam:teams.get(target.home_team_id)!, awayTeam:teams.get(target.away_team_id)!,
    homeRecentGames:history(target.home_team_id,mask),awayRecentGames:history(target.away_team_id,mask)
  });
}
const played = replay(false);
const projected = replay(true);
const stored = snapshot.fatigue.filter(r => r.game_id === target.id);
assert.equal(projected.away.score, Number(stored.find(r=>r.team_id === target.away_team_id)?.score));
assert.deepEqual(played.home,projected.home);
const priorEvent = previous.external_id.replace("espn-","");
const summary = JSON.parse(readFileSync(`ml/data/odds/codex-audit-20261202/${priorEvent}.json`,"utf8"));
interface Play {wallclock?:string;period?:{number:number};clock?:{displayValue:string}}
const plays: Play[] = summary.plays;
const stamp = new Date(stored[0].computed_at).getTime();
const lastAtCalculation = plays.filter(p=>p.wallclock && Date.parse(p.wallclock)<=stamp).at(-1);
console.log(JSON.stringify({target:target.id, prior:previous.id, priorEvent, computedAt:stored[0].computed_at,
  priorTip:previous.tip_off_utc,targetTip:target.tip_off_utc,priorEnd:plays.at(-1)?.wallclock,
  periodAtCalculation:lastAtCalculation?.period?.number,clockAtCalculation:lastAtCalculation?.clock?.displayValue,
  priorAbsoluteMargin:Math.abs(previous.home_score! - previous.away_score!),home:played.home.score,
  awayStored:projected.away.score,awayPlayed:played.away.score,decayStored:projected.away.decayLoadScore,
  decayPlayed:played.away.decayLoadScore}, null,2));
