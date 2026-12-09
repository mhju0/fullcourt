import type { Metadata } from "next";

import { AbsencesScreen } from "@/components/studies/absences-screen";
import { absenceSeasons } from "@/lib/absences";

export const metadata: Metadata = {
  title: "Absences",
  description: "How a missing best player went with the final margin of NBA games, next to home court and the schedule. A finished study, not a live injury feed.",
};

/** Absences (ADR 0017; D-175). The URL stays `/availability`, the article's slug. */
export default function AbsencesPage() {
  return <AbsencesScreen seasons={absenceSeasons()} />;
}
