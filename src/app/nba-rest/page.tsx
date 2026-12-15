import type { Metadata } from "next";
import Link from "next/link";
import { GuideLink } from "./guide-link";

const title = "NBA rest days, travel and back-to-backs";
const description = "Compare two teams’ rest days and travel before an NBA game. See how to count back-to-backs and read the last seven days of each schedule.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, url: "/nba-rest", siteName: "FullCourt", type: "website", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
  alternates: { canonical: "/nba-rest" },
};

export default function RestGuide() {
  return <article className="fc-night fc-study fc-method">
    <div className="fc-lede">
      <h1>Which NBA team has more rest tonight?</h1>
      <p className="fc-sub">Choose a matchup to see when each team last played, how far it traveled and whether it went to overtime.</p>
      <p className="fc-link-row"><GuideLink className="fc-textlink" href="/">Compare tonight’s games</GuideLink></p>
    </div>
    <section className="fc-panel">
      <h2>How to count rest days</h2>
      <p>A team that plays Monday and Tuesday has zero full days off. That’s a back-to-back. Its Tuesday opponent may have last played on Sunday, with Monday off.</p>
      <p>Look at both teams’ timelines. The same day off can follow a home game or a flight across the country. FullCourt estimates travel between venues. It doesn’t track the team’s actual flight.</p>
    </section>
    <section className="fc-panel">
      <h2>What the schedule misses</h2>
      <p>On December 13, 2026, the Clippers arrived in San Antonio with an estimated 4,269 miles of travel over seven days. The Spurs had a small rest advantage. The game still went to overtime.</p>
      <p className="fc-link-row"><GuideLink className="fc-textlink" href="/?date=2026-12-13">See the December 13 schedule</GuideLink></p>
      <p className="fc-caveat">A single result can’t tell us how much rest mattered. Compare teams at the same venue type and check how many games support each rate. Team strength and injuries also affect the outcome.</p>
      <p className="fc-link-row">
        <Link className="fc-textlink" href="/history">Compare historical win rates</Link>
        <Link className="fc-textlink" href="/behind-the-data/rest-advantage">How FullCourt measures rest</Link>
      </p>
    </section>
  </article>;
}
