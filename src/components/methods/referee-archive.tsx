import Link from "next/link";

import timingData from "@/data/referee-timing.json";
import driftData from "@/data/referee-career-drift.json";
import type { RefereeTiming } from "@/lib/referee-timing";

const timing: RefereeTiming = timingData;
const rows = [
  { label: "Home and away shooting fouls", ...timing.homeAway.shooting },
  { label: "Home and away personal fouls", ...timing.homeAway.personal },
  { label: "Home and away loose-ball fouls", ...timing.homeAway.looseBall },
  { label: "Home and away offensive fouls", ...timing.homeAway.offensive },
  { label: "Home and away technical fouls", ...timing.homeAway.technical },
  { label: "First-quarter whistle volume", ...timing.byQuarter.q1 },
  { label: "Second-quarter whistle volume", ...timing.byQuarter.q2 },
  { label: "Third-quarter whistle volume", ...timing.byQuarter.q3 },
  { label: "Fourth-quarter whistle volume", ...timing.byQuarter.q4 },
  { label: "Last two minutes", ...timing.lateWindow },
];
const { drift } = driftData;

export function RefereeArchive({ hub = false }: { hub?: boolean }) {
  return <section className="fc-panel" id={hub ? "referees" : "archive"} aria-labelledby="referee-archive-title">
    <h2 id="referee-archive-title">Referee research archive</h2>
    <p>Across {timing.gamesCovered.toLocaleString("en-US")} regular-season games from <span className="fc-nb">{timing.firstSeason}</span> through <span className="fc-nb">{timing.lastSeason}</span>, the analysis compares timing and home-away differences. The play-by-play credits whole crews, so these records cannot establish an official’s bias.</p>
    <p>Every game credits all three officials because the play-by-play does not identify who made each call. None of this is a fairness claim.</p>
    <div className="fc-stbl" tabIndex={0} role="region" aria-label="Archived referee checks and chance expectations, scrolls sideways">
      <table>
        <caption>Officials who stood out in each check, out of {timing.eligibleOfficials}</caption>
        <thead><tr><th scope="col">Check</th><th scope="col">Stood out</th><th scope="col">Chance alone</th></tr></thead>
        <tbody>
          {rows.map((row) => <tr key={row.label}><th scope="row">{row.label}</th><td>{row.observed}</td><td>About {row.expected}</td></tr>)}
          <tr>
            <th scope="row">Career versus recent form <small>{drift.officialsTested} officials, {drift.cells} cells</small></th>
            <td><span data-fc-rate="" data-fc-n={drift.cells}>{drift.sharePct}%</span> ({drift.beyond} cells)</td>
            <td><span data-fc-rate="" data-fc-n={drift.cells}>{drift.chancePct}%</span> (about {Math.round(drift.cells * drift.chancePct / 100)} cells)</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p className="fc-caveat">Late-game variation does not exceed the chance expectation. The test cannot determine whether officials collectively pass up calls or whether any individual call was correct. These figures cannot isolate an individual’s contribution.</p>
    <p>For shooting and personal fouls, more officials crossed the home-away threshold than expected by chance. The figures describe crews and games, and crew assignment and team behaviour limit what can be attributed to an individual.</p>
    <p className="fc-link-row">
      {hub ? <Link href="/behind-the-data/referees#archive" className="fc-textlink">Read the archived referee methods</Link> : null}
      <Link href="/officiating" className="fc-textlink">Close-game officiating reviews</Link>
    </p>
  </section>;
}
