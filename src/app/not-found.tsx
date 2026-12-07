import type { Metadata } from "next";
import Link from "next/link";

import { LostStrip } from "@/components/shell/lost-strip";

export const metadata: Metadata = { title: "Page not found" };

/** A clear way back to tonight's games (ADR 0017). */
export default function NotFound() {
  return (
    <section className="fc-lost" aria-labelledby="not-found-title">
      <h1 id="not-found-title">This page isn&apos;t on the schedule.</h1>
      <p className="fc-sub">
        The link may be old, or the address has a typo. Start from tonight&apos;s games, or use Find at the top to
        look up a team, a player or a page.
      </p>
      <LostStrip note="Nothing at this address." />
      <div className="fc-ways">
        <Link className="fc-btn" href="/games">
          Tonight&apos;s games
        </Link>
        <Link className="fc-btn" href="/games/team">
          Teams
        </Link>
      </div>
    </section>
  );
}
