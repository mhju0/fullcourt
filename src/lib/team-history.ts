/**
 * Season-accurate display branding for NBA teams whose identity changed over time.
 * DB `teams` rows use current abbreviations; this maps (abbrev, season) → labels + logos.
 */

import { NBA_SEASONS, parseSeasonStartYear } from "@/lib/nba-season";

export interface TeamBranding {
  abbreviation: string;
  name: string;
  city: string;
  logoUrl: string;
}

/** ESPN slugs that are not just the lower-cased abbreviation we store. */
const ESPN_SLUGS: Record<string, string> = { NOP: "no", UTA: "utah" };

/**
 * ESPN serves undated logos. Only TeamLogo decides whether a season can show one.
 *
 * The NBA's own CDN publishes a light and a dark variant per team (`primary/L`,
 * `primary/D`) and we were serving the dark one — white ink — on this app's near-white
 * ground: Utah's mark was a single #FCFCFC fill and invisible, Philadelphia's wordmark
 * was white on white. Switching to `primary/L` fixes those two, but not Brooklyn or San
 * Antonio: their marks are #FFFFFF and #C4CED3 in every variant the CDN ships, because
 * those brands genuinely are white and silver. ESPN normalises all 30 to dark-on-light,
 * which is why their scoreboard needs no chip behind a logo, and it is reachable from
 * this app's region and from CI, where cdn.nba.com answers 403.
 */
function espnLogo(displayAbbr: string, ground: "light" | "dark" = "light"): string {
  const slug = ESPN_SLUGS[displayAbbr] ?? displayAbbr.toLowerCase();
  // Resized by ESPN's combiner: the 500px source is ~45 KB for a mark drawn at 20–24px, and
  // 72px (3× the largest use) is ~4 KB. A missing slug still answers 404, so the chip fallback holds.
  // `500-dark` is ESPN's light-on-dark set: the Nets, Spurs and Jazz marks are black in `500`.
  const set = ground === "dark" ? "500-dark" : "500";
  return `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/${set}/${slug}.png&h=72&w=72`;
}

/** Current-era logo for a stored abbreviation, for a light or a dark ground. The one place a logo URL is built. */
export function teamLogoUrl(abbrev: string, ground: "light" | "dark" = "light"): string {
  return espnLogo(abbrev, ground);
}

/** Current-era defaults when no historical rule applies (abbrev = DB / canonical). */
const CURRENT_TEAM_DEFAULTS: Record<string, { name: string; city: string }> = {
  ATL: { name: "Hawks", city: "Atlanta" },
  BOS: { name: "Celtics", city: "Boston" },
  BKN: { name: "Nets", city: "Brooklyn" },
  CHA: { name: "Hornets", city: "Charlotte" },
  CHI: { name: "Bulls", city: "Chicago" },
  CLE: { name: "Cavaliers", city: "Cleveland" },
  DAL: { name: "Mavericks", city: "Dallas" },
  DEN: { name: "Nuggets", city: "Denver" },
  DET: { name: "Pistons", city: "Detroit" },
  GSW: { name: "Warriors", city: "Golden State" },
  HOU: { name: "Rockets", city: "Houston" },
  IND: { name: "Pacers", city: "Indiana" },
  LAC: { name: "Clippers", city: "Los Angeles" },
  LAL: { name: "Lakers", city: "Los Angeles" },
  MEM: { name: "Grizzlies", city: "Memphis" },
  MIA: { name: "Heat", city: "Miami" },
  MIL: { name: "Bucks", city: "Milwaukee" },
  MIN: { name: "Timberwolves", city: "Minnesota" },
  NOP: { name: "Pelicans", city: "New Orleans" },
  NYK: { name: "Knicks", city: "New York" },
  OKC: { name: "Thunder", city: "Oklahoma City" },
  ORL: { name: "Magic", city: "Orlando" },
  PHI: { name: "76ers", city: "Philadelphia" },
  PHX: { name: "Suns", city: "Phoenix" },
  POR: { name: "Trail Blazers", city: "Portland" },
  SAC: { name: "Kings", city: "Sacramento" },
  SAS: { name: "Spurs", city: "San Antonio" },
  TOR: { name: "Raptors", city: "Toronto" },
  UTA: { name: "Jazz", city: "Utah" },
  WAS: { name: "Wizards", city: "Washington" },
};

/**
 * The place name a team is known by ("Utah", "Golden State", "Minnesota", "Indiana"). The stored
 * `teams.city` is the arena's coordinate anchor ("Salt Lake City", "San Francisco") and is never
 * shown as the team's name. An abbreviation with no brand entry keeps its stored city.
 */
export function teamPlaceName(abbreviation: string, storedCity: string): string {
  return CURRENT_TEAM_DEFAULTS[abbreviation.trim().toUpperCase()]?.city ?? storedCity;
}

/**
 * The name and place a team went by in `season` ("Seattle SuperSonics" in 2005-06, "Utah Jazz"
 * now), from its stored abbreviation, name and arena city. Links keep the stored abbreviation.
 */
export function teamSeasonLabels(abbreviation: string, season: string, storedName: string, storedCity: string): { name: string; city: string } {
  const brand = getTeamBranding(abbreviation, season, { name: storedName, city: teamPlaceName(abbreviation, storedCity) });
  return { name: brand.name, city: brand.city };
}

/** The thirty current franchises, by the abbreviation every season's games are stored under. */
export const CURRENT_TEAM_ABBREVIATIONS: readonly string[] = Object.freeze(Object.keys(CURRENT_TEAM_DEFAULTS));

function currentBranding(
  abbrev: string,
  fallback?: { name: string; city: string }
): TeamBranding {
  const defaults = CURRENT_TEAM_DEFAULTS[abbrev];
  const name = fallback?.name ?? defaults?.name ?? abbrev;
  // The brand's place name wins over `teams.city`, which is a coordinate anchor: it reads
  // "San Francisco" for Golden State and "Salt Lake City" for Utah.
  const city = defaults?.city ?? fallback?.city ?? "";
  return {
    abbreviation: abbrev,
    name,
    city,
    logoUrl: espnLogo(abbrev),
  };
}

/**
 * Returns display abbreviation, name, city, and logo for `currentAbbreviation` in `season`
 * (e.g. `"2005-06"`). Uses historical labels where the franchise rebranded or relocated;
 * otherwise current branding. Optional `fallback` overrides the name on the current-era path, and
 * supplies the city only for an abbreviation with no brand entry.
 *
 * The URL is not evidence that a mark belongs to this season.
 */
export function getTeamBranding(
  currentAbbreviation: string,
  season: string,
  fallback?: { name: string; city: string }
): TeamBranding {
  const abbr = currentAbbreviation.trim().toUpperCase();
  const startYear = parseSeasonStartYear(season);

  // New Jersey Nets → Brooklyn (2012-13+)
  if (abbr === "BKN" && startYear >= 1985 && startYear <= 2011) {
    return {
      abbreviation: "NJN",
      name: "Nets",
      city: "New Jersey",
      logoUrl: espnLogo("NJN"),
    };
  }

  // Seattle SuperSonics → Oklahoma City (2008-09+)
  if (abbr === "OKC" && startYear >= 1985 && startYear <= 2007) {
    return {
      abbreviation: "SEA",
      name: "SuperSonics",
      city: "Seattle",
      logoUrl: espnLogo("SEA"),
    };
  }

  // Vancouver Grizzlies → Memphis (2001-02+)
  if (abbr === "MEM" && startYear >= 1995 && startYear <= 2000) {
    return {
      abbreviation: "VAN",
      name: "Grizzlies",
      city: "Vancouver",
      logoUrl: espnLogo("VAN"),
    };
  }

  // New Orleans franchise (NOH / NOK / Pelicans)
  if (abbr === "NOP") {
    if (startYear >= 2002 && startYear <= 2004) {
      return {
        abbreviation: "NOH",
        name: "Hornets",
        city: "New Orleans",
        logoUrl: espnLogo("NOH"),
      };
    }
    if (startYear >= 2005 && startYear <= 2006) {
      return {
        abbreviation: "NOK",
        name: "Hornets",
        city: "New Orleans/Oklahoma City",
        logoUrl: espnLogo("NOK"),
      };
    }
    if (startYear >= 2007 && startYear <= 2012) {
      return {
        abbreviation: "NOH",
        name: "Hornets",
        city: "New Orleans",
        logoUrl: espnLogo("NOH"),
      };
    }
  }

  // The original Hornets used CHH. The schedule still resolves through CHA.
  if (abbr === "CHA" && startYear >= 1988 && startYear <= 2001) {
    return { abbreviation: "CHH", name: "Hornets", city: "Charlotte", logoUrl: espnLogo("CHH") };
  }

  // Charlotte Bobcats → Hornets (2014-15+)
  if (abbr === "CHA" && startYear >= 2004 && startYear <= 2013) {
    return {
      abbreviation: "CHA",
      name: "Bobcats",
      city: "Charlotte",
      logoUrl: espnLogo("CHA"),
    };
  }

  // Washington Bullets → Wizards (1997-98+)
  if (abbr === "WAS" && startYear >= 1985 && startYear <= 1996) {
    return {
      abbreviation: "WSB",
      name: "Bullets",
      city: "Washington",
      logoUrl: espnLogo("WSB"),
    };
  }

  return currentBranding(abbr, fallback);
}

/** The other codes a franchise played under in the seasons with data: OKC → SEA. */
export function formerAbbreviations(currentAbbreviation: string): string[] {
  const current = currentAbbreviation.trim().toUpperCase();
  const codes = new Set(NBA_SEASONS.map((season) => getTeamBranding(current, season).abbreviation));
  codes.delete(current);
  return [...codes].sort();
}
