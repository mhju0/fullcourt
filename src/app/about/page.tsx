import type { Metadata } from "next";
import Link from "next/link";

import { HowItWasBuilt } from "@/components/methods/how-it-was-built";
import { PrivacyNotice } from "@/components/methods/privacy-notice";

export const metadata: Metadata = {
  title: "About FullCourt and privacy",
  description: "Rest, fatigue and schedule research for NBA fans, with comparison groups, sample sizes and limitations beside the results.",
};

export default function AboutPage() {
  return <div className="fc-night fc-study fc-method">
    <div className="fc-lede">
      <h1>FullCourt helps NBA fans compare rest, travel and workload, then examine what happened.</h1>
      <p className="fc-sub">Start with a game or a player, and follow a finding back to its sample and sources.</p>
    </div>
    <p className="fc-link-row">
      <a className="fc-textlink" href="#how-it-was-built">How it was built</a>
      <a className="fc-textlink" href="#privacy">Privacy</a>
    </p>
    <section className="fc-panel" aria-labelledby="about-purpose">
      <h2 id="about-purpose">Look at the schedule behind the game</h2>
      <p className="fc-caveat">Home court and team strength matter too. These historical comparisons describe patterns. They do not establish that rest caused a win.</p>
      <p className="fc-link-row">
        <Link className="fc-textlink" href="/">Find a game</Link>
        <Link className="fc-textlink" href="/shooting">Look up a player</Link>
      </p>
    </section>
    <section className="fc-panel" aria-labelledby="about-author">
      <h2 id="about-author">Created by Michael Ju</h2>
      <p>FullCourt is a public research and software project. Every result needs a sample and a comparison, so the methods and the engineering are published beside the findings.</p>
      <p className="fc-link-row">
        <Link className="fc-textlink" href="/behind-the-data">Read the methods</Link>
        <a className="fc-textlink" href="https://github.com/mhju0">Michael on GitHub</a>
      </p>
    </section>
    <HowItWasBuilt />
    <PrivacyNotice />
  </div>;
}
