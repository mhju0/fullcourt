import type { Metadata } from "next";

import { TonightScreen } from "@/components/nights/tonight-screen";

export const metadata: Metadata = {
  title: "NBA games tonight · Rest days and travel",
  alternates: { canonical: "/" },
  description: "Tonight's NBA games: which team is more rested and why, with what history says against home court. Any night, past or coming.",
};

/** Tonight (ADR 0017): `/` answers "who's more rested tonight, and why". `/games` redirects here. */
export default function TonightPage() {
  return <TonightScreen />;
}
