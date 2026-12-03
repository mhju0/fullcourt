"use client"

import { Bar, lazyContent } from "@/components/lazy-content"

export const GameWorkloadPanelLazy = lazyContent(
  () => import("@/components/game-workload-panel").then((m) => m.GameWorkloadPanel),
  () => <Bar className="h-11 w-full" />
)
