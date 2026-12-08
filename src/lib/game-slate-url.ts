import { browsableSeasons, seasonLabelForDateKey } from "@/lib/nba-season";

export function readSlateUrl(search: string, fallbackSeason: string, todayKey: string) {
  const params = new URLSearchParams(search);
  const rawDate = params.get("date");
  const parsed = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? new Date(`${rawDate}T12:00:00Z`) : null;
  const date = parsed && Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === rawDate
    ? rawDate : null;
  const seasons = browsableSeasons(todayKey);
  const requestedSeason = params.get("season");
  // An explicit season preserves exceptional calendars such as the 2020 bubble.
  const inferredSeason = date ? seasonLabelForDateKey(date) : fallbackSeason;
  const season = requestedSeason && seasons.includes(requestedSeason)
    ? requestedSeason : seasons.includes(inferredSeason) ? inferredSeason : fallbackSeason;
  const startYear = Number(season.slice(0, 4));
  const dateYear = date ? Number(date.slice(0, 4)) : null;
  return { season, date: dateYear === startYear || dateYear === startYear + 1 ? date : null };
}

/**
 * The address for a night on Tonight. The date alone names its season, so `season` is written
 * only when the date cannot imply it (the 2020 bubble); tonight itself is a bare `/`. Old links
 * that carry both still read, through {@link readSlateUrl}, and are rewritten to the short form.
 */
export function slateUrl(href: string, season: string, date: string | null, todayKey?: string): URL {
  const url = new URL(href);
  if (url.searchParams.has("date") && url.searchParams.get("date") !== date) {
    url.searchParams.delete("game");
    if (url.hash.startsWith("#game-")) url.hash = "";
  }
  if (!date) {
    url.searchParams.delete("date");
    return url;
  }
  const implied = seasonLabelForDateKey(date) === season;
  if (implied) url.searchParams.delete("season");
  else url.searchParams.set("season", season);
  if (implied && date === todayKey) url.searchParams.delete("date");
  else url.searchParams.set("date", date);
  return url;
}
