import type { Metadata } from "next";

import { OfficiatingStudy } from "@/components/studies/officiating-study";
import { loadOfficiatingPublication } from "@/lib/officiating-publication-server";
import { defaultNbaSeason, formatEasternTimestamp } from "@/lib/nba-season";
import { summarizeSeasons } from "@/lib/officiating";

export const metadata: Metadata = {
  title: "Close-game reviews",
  description: "Explore missed calls and wrong whistles in the NBA’s Last Two Minute reports, by season, team, and game.",
};
export const revalidate = 60;

type Query = Record<string, string | string[] | undefined>;

export default async function OfficiatingPage({ searchParams }: { searchParams?: Promise<Query> } = {}) {
  const [{ seasons, publication }, query] = await Promise.all([loadOfficiatingPublication(), searchParams]);
  const param = (key: string) => {
    const value = query?.[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  };
  return (
    <OfficiatingStudy
      seasons={summarizeSeasons(seasons)}
      currentSeason={defaultNbaSeason()}
      requested={param("season")}
      game={param("game")}
      team={param("team").toUpperCase()}
      category={param("type")}
      page={param("n")}
      errorsOnly={param("plays") === "errors"}
      checkedAt={formatEasternTimestamp(publication.checkedAt)}
      refreshFailed={publication.status === "failed"}
    />
  );
}
