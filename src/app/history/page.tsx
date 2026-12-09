import type { Metadata } from "next";

import { HistoryScreen } from "@/components/history/history-screen";

export const metadata: Metadata = {
  title: "Does rest matter?",
  description: "How often the more-rested NBA team has won since 1985-86, gap by gap, always read against what home teams and visitors win anyway. Not a prediction.",
};

/** Does rest matter? (ADR 0017, D-172). `/analysis` redirects here, and `/home-court` to `#home-court`. */
export default function HistoryPage() {
  return <HistoryScreen />;
}
