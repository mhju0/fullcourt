import type { Metadata } from "next";
import Link from "next/link";

import { RefereeArchive } from "@/components/methods/referee-archive";
import { WinTotalCheck } from "@/components/methods/win-total-check";
import { BEHIND_THE_DATA_SECTIONS } from "@/lib/behind-the-data-sections";
import { GAP_RANGES, NEUTRAL_REST_ADVANTAGE_THRESHOLD, gapRangeSpan } from "@/lib/rest-advantage-evidence";

export const metadata: Metadata = {
  title: "How it’s measured",
  description: "How FullCourt's findings are calculated, where the data comes from, and what each analysis can tell you.",
};

const questions: Record<string, string> = {
  "rest-advantage": "What goes into the fatigue score?",
  "schedule-edge": "How are favorable schedules compared?",
  "time-zones": "What did the time-zone tests find?",
  "player-shooting": "How are rest splits and uncertainty measured?",
  "shot-value": "What is a shot from each location worth?",
  availability: "How is a missing player's contribution estimated?",
  playoffs: "How are series compared by previous round length and days off?",
  officiating: "What counts as an error in the NBA's reports?",
  referees: "How are foul patterns compared across officials’ games?",
  "data-and-limits": "Where does the data come from, and what is left out?",
};
const groups = [
  { title: "Rest and schedule", topics: ["rest-advantage", "schedule-edge", "time-zones"] },
  { title: "Studies", topics: ["player-shooting", "shot-value", "availability", "playoffs", "officiating"] },
  { title: "Archive", topics: ["referees"] },
  { title: "Sources", topics: ["data-and-limits"] },
];
const factors = [
  ["Games in the last 30 days", "Games add load that fades with time off. Last night counts more than last week."],
  ["Travel", "Distance is measured between arenas over the last seven days."],
  ["A back-to-back", "Shorter turnarounds between tip-offs add more load."],
  ["A crowded stretch", "Schedules denser than the usual pace add load."],
  ["Altitude", "A visitor in Denver or Utah carries extra load. At a neutral site at altitude, both teams do."],
  ["Road trip length", "Each road game in a row past the first two adds a little more."],
  ["Time zones", "The time-zone term depends on the distance and direction from home and the games already played in that zone."],
  ["Overtime", "Overtime in the last game adds load."],
  ["A blowout discount", "Lopsided games count for less."],
  ["A freshness bonus", "Extended time off reduces the load."],
];

export default function BehindTheDataPage() {
  return <div className="fc-night fc-study fc-method">
    <div className="fc-lede">
      <h1>How the rest reading is built.</h1>
      <p className="fc-sub">See how each finding is calculated, where the data comes from, and what it can tell you.</p>
    </div>
    <figure className="fc-method-gap" aria-label="Rest gap in load points: under 0.5 about even, 0.5 to 3 a bit more rested, 3 to 5 clearly more rested, 5 or more much more rested">
      <div aria-hidden="true"><i /><i /><i /><i /></div>
      <figcaption>Rest gap, in load points. Zero means equal.</figcaption>
    </figure>
    <details className="fc-more">
      <summary>On this page</summary>
      <div>
        <ul className="fc-method-list">
          <li><a className="fc-textlink" href="#articles">The topic articles</a></li>
          <li><a className="fc-textlink" href="#factors">What goes into a team’s load</a></li>
          <li><a className="fc-textlink" href="#gap">From load to gap</a></li>
          <li><a className="fc-textlink" href="#measured">Measured and projected</a></li>
          <li><a className="fc-textlink" href="#how-to-read-any-number-here">How to read the figures</a></li>
          <li><a className="fc-textlink" href="#the-market-check">The win-total check</a></li>
          <li><a className="fc-textlink" href="#referees">The referee archive</a></li>
        </ul>
      </div>
    </details>
    <section className="fc-panel" id="articles" aria-labelledby="method-articles">
      <h2 id="method-articles">The topic articles</h2>
      <nav aria-label="Reference sections">
        {groups.map(({ title, topics }) => <div className="fc-method-group" key={title}>
          <h3>{title}</h3>
          <ul className="fc-method-list">{topics.map((topic) => {
            const item = BEHIND_THE_DATA_SECTIONS.find(({ href }) => href === `/behind-the-data/${topic}`)!;
            return <li key={topic}><Link className="fc-textlink" href={item.href}>{item.title}</Link><p>{questions[topic]}</p></li>;
          })}</ul>
        </div>)}
      </nav>
    </section>
    <section className="fc-panel" id="factors" aria-labelledby="method-factors">
      <h2 id="method-factors">What goes into a team’s load</h2>
      <dl className="fc-method-factors">{factors.map(([label, description]) => <div key={label}><dt>{label}</dt><dd>{description}</dd></div>)}</dl>
      <p className="fc-link-row"><Link className="fc-textlink" href="/behind-the-data/rest-advantage#the-terms">Read each term and its formula</Link></p>
    </section>
    <section className="fc-panel" id="gap" aria-labelledby="method-gap">
      <h2 id="method-gap">From load to gap</h2>
      <p>Rest advantage is the gap between the two teams’ fatigue scores.</p>
      <dl className="fc-method-factors">
        <div><dt>About even</dt><dd>Under {NEUTRAL_REST_ADVANTAGE_THRESHOLD}</dd></div>
        {GAP_RANGES.map((range) => <div key={range.key}><dt>{{ small: "A bit more rested", medium: "Clearly more rested", large: "Much more rested" }[range.key]}</dt><dd>{gapRangeSpan(range)}</dd></div>)}
      </dl>
    </section>
    <section className="fc-panel" id="measured" aria-labelledby="method-measured">
      <h2 id="method-measured">Measured and projected</h2>
      <p>Past games use the recorded schedule and results. Before a game, a rest reading uses the published schedule. It can change as games are played or rescheduled.</p>
    </section>
    <section className="fc-panel" id="how-to-read-any-number-here" aria-labelledby="method-limits">
      <h2 id="method-limits">How to read the figures</h2>
      <p>Historical comparisons can reflect both home court and team strength. FullCourt does not name a winner before a game.</p>
      <p className="fc-caveat">Read percentages with their sample sizes and comparison baseline. Where a study uses uncertainty styling, its legend explains the threshold. Each method explains its evaluation and limitations.</p>
      <p className="fc-link-row"><Link className="fc-textlink" href="/behind-the-data/data-and-limits">Data sources and season coverage</Link><Link className="fc-textlink" href="/data-status">Data status</Link></p>
    </section>
    <WinTotalCheck />
    <RefereeArchive hub />
  </div>;
}
