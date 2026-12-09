import type { Metadata } from "next";

import { PlayoffsScreen } from "@/components/studies/playoffs-screen";
import { playoffStudy } from "@/lib/playoff-study";

export const metadata: Metadata = {
  title: "Playoffs",
  description: "How NBA home-court teams did in playoff series, by how long each side's previous series ran, from round 2 on. History only.",
};

/** Playoffs (ADR 0017, change 2; D-175): the finding, without the bracket's series picks. */
export default function PlayoffsPage() {
  return <PlayoffsScreen study={playoffStudy()} />;
}
