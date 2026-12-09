import type { Metadata } from "next";
import { Suspense } from "react";

import { TeamScreen } from "@/components/team/team-screen";

export const metadata: Metadata = {
  title: "Team",
  description: "One NBA team's season on one strip: every game, who had more rest, and the team's record by rest read against home court.",
};

/** Team (ADR 0017): `/teams?team=<code>&season=<season>`. `/games/team` redirects here. */
export default function TeamPage() {
  return (
    <Suspense fallback={<div className="fc-night fc-team"><div className="fc-lede" aria-busy="true"><h1>Loading the team</h1></div></div>}>
      <TeamScreen />
    </Suspense>
  );
}
