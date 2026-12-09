import type { Metadata } from "next";
import { Suspense } from "react";

import { ShootingScreen } from "@/components/studies/shooting-screen";

export const metadata: Metadata = {
  title: "Shooting by rest",
  description: "Every NBA player's shooting with 2+ days off against no rest since 1996-97, with each figure's shot count, and one page per player.",
};

/** Shooting by rest (ADR 0017, change 9; D-167, D-173): the list, and `?player=<id>` for one player. */
export default function ShootingPage() {
  return (
    <Suspense fallback={<div className="fc-night fc-shooting" aria-busy="true"><div className="fc-lede"><h1>Shooting by rest</h1></div></div>}>
      <ShootingScreen />
    </Suspense>
  );
}
