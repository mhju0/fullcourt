import type { Metadata } from "next";

import { StudiesScreen } from "@/components/studies/studies-screen";
import { summarizeSeasons, type ReviewSeason } from "@/lib/officiating";
import { loadOfficiatingPublication } from "@/lib/officiating-publication-server";
import { loadPlayerRestPublication } from "@/lib/player-rest-publication-server";
import { absenceFacts, officiatingFacts, playoffFacts, shootingFacts } from "@/lib/studies";

export const metadata: Metadata = {
  title: "More studies",
  description: "Five things the NBA record shows: shooting by rest, playoff series, missing stars, shot value and the league's close-game reviews.",
};

export const revalidate = 60;

/** More studies (ADR 0017, D-173). `/explore` redirects here. */
export default async function StudiesPage() {
  const [shooting, officiating] = await Promise.all([
    loadPlayerRestPublication().catch(() => null),
    loadOfficiatingPublication().then(({ seasons }) => summarizeSeasons(seasons as ReviewSeason[])).catch(() => null),
  ]);
  return (
    <StudiesScreen facts={{
      shooting: shootingFacts(shooting),
      playoffs: playoffFacts(),
      absences: absenceFacts(),
      officiating: officiating ? officiatingFacts(officiating) : null,
    }} />
  );
}
