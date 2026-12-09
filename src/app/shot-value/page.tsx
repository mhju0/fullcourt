import type { Metadata } from "next";
import { Suspense } from "react";

import { ShotValueScreen } from "@/components/shot-value/shot-value-screen";

export const metadata: Metadata = {
  title: "Shot value",
  description: "Where NBA shots come from and what each spot on the floor is worth, from a zone average and a location model, season by season.",
};

/** Shot value (ADR 0017, change 11; D-174). `/shot-quality` redirects here. */
export default function ShotValuePage() {
  return (
    <Suspense fallback={<div className="fc-night fc-shotvalue" aria-busy="true"><div className="fc-lede"><h1>Shot value</h1></div></div>}>
      <ShotValueScreen />
    </Suspense>
  );
}
