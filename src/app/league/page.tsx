import type { Metadata } from "next";
import { Suspense } from "react";

import { LeagueScreen } from "@/components/league/league-screen";

export const metadata: Metadata = {
  title: "League",
  description: "Every NBA team's schedule in one season, friendliest first: rest edges, travel, time zones and worth in wins, and the season so far read against home court. Not a prediction.",
};

/** League (ADR 0017): `/league?season=<season>`. `/schedule` redirects here, and `/season` to `#so-far`. */
export default function LeaguePage() {
  return (
    <Suspense fallback={<div className="fc-night fc-league"><div className="fc-lede" aria-busy="true"><h1>Loading the league</h1></div></div>}>
      <LeagueScreen />
    </Suspense>
  );
}
