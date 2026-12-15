import type { Metadata } from "next";
import { Suspense } from "react";

import { GameScreen } from "@/components/nights/game-screen";

export const metadata: Metadata = {
  title: "Game",
  description: "One NBA game: which team is more rested and why, each team's days off and last 7 days, and what history says against home court.",
};

/** Game (ADR 0017): `/game?id=<id>`, or the first game of the night with no id. */
export default function GamePage() {
  return (
    <Suspense fallback={<div className="fc-night"><div className="fc-lede" aria-busy="true"><h1>Loading the game</h1></div></div>}>
      <GameScreen />
    </Suspense>
  );
}
