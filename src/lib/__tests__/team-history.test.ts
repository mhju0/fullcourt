import { describe, expect, it } from "vitest";
import { CURRENT_TEAM_ABBREVIATIONS, formerAbbreviations, getTeamBranding, teamPlaceName, teamSeasonLabels } from "@/lib/team-history";

describe("getTeamBranding", () => {
  it("OKC in Seattle era → SuperSonics", () => {
    const b = getTeamBranding("OKC", "2005-06");
    expect(b).toEqual({
      abbreviation: "SEA",
      name: "SuperSonics",
      city: "Seattle",
      logoUrl: "https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/sea.png&h=72&w=72",
    });
  });

  it("OKC in Thunder era → Thunder", () => {
    const b = getTeamBranding("OKC", "2010-11");
    expect(b.abbreviation).toBe("OKC");
    expect(b.name).toBe("Thunder");
    expect(b.city).toBe("Oklahoma City");
    expect(b.logoUrl).toBe(
      "https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/okc.png&h=72&w=72"
    );
  });

  it("BKN in New Jersey era → NJN", () => {
    const b = getTeamBranding("BKN", "2000-01");
    expect(b).toEqual({
      abbreviation: "NJN",
      name: "Nets",
      city: "New Jersey",
      logoUrl: "https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/njn.png&h=72&w=72",
    });
  });

  it("BKN in Brooklyn era → Nets", () => {
    const b = getTeamBranding("BKN", "2015-16");
    expect(b.abbreviation).toBe("BKN");
    expect(b.name).toBe("Nets");
    expect(b.city).toBe("Brooklyn");
    expect(b.logoUrl).toBe(
      "https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/bkn.png&h=72&w=72"
    );
  });

  it("MEM in Vancouver era → VAN", () => {
    const b = getTeamBranding("MEM", "1998-99");
    expect(b).toEqual({
      abbreviation: "VAN",
      name: "Grizzlies",
      city: "Vancouver",
      logoUrl: "https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/van.png&h=72&w=72",
    });
  });

  it("MEM in Memphis era → MEM", () => {
    const b = getTeamBranding("MEM", "2005-06");
    expect(b.abbreviation).toBe("MEM");
    expect(b.name).toBe("Grizzlies");
    expect(b.city).toBe("Memphis");
    expect(b.logoUrl).toBe(
      "https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/mem.png&h=72&w=72"
    );
  });

  it("uses the original Charlotte and split-city Hornets names in their own seasons", () => {
    expect(getTeamBranding("CHA", "2001-02")).toMatchObject({ abbreviation: "CHH", city: "Charlotte", name: "Hornets" });
    expect(getTeamBranding("NOP", "2005-06")).toMatchObject({ abbreviation: "NOK", city: "New Orleans/Oklahoma City" });
  });

  it("CHA in Bobcats era → Bobcats", () => {
    const b = getTeamBranding("CHA", "2010-11");
    expect(b.abbreviation).toBe("CHA");
    expect(b.name).toBe("Bobcats");
    expect(b.city).toBe("Charlotte");
    expect(b.logoUrl).toBe(
      "https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/cha.png&h=72&w=72"
    );
  });

  it("CHA in Hornets era → Hornets", () => {
    const b = getTeamBranding("CHA", "2020-21");
    expect(b.abbreviation).toBe("CHA");
    expect(b.name).toBe("Hornets");
    expect(b.city).toBe("Charlotte");
    expect(b.logoUrl).toBe(
      "https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/cha.png&h=72&w=72"
    );
  });

  it("WAS in Bullets era → WSB", () => {
    const b = getTeamBranding("WAS", "1990-91");
    expect(b).toEqual({
      abbreviation: "WSB",
      name: "Bullets",
      city: "Washington",
      logoUrl: "https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/wsb.png&h=72&w=72",
    });
  });

  it("LAL unchanged → Lakers", () => {
    const b = getTeamBranding("LAL", "2005-06");
    expect(b.abbreviation).toBe("LAL");
    expect(b.name).toBe("Lakers");
    expect(b.city).toBe("Los Angeles");
    expect(b.logoUrl).toBe(
      "https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/lal.png&h=72&w=72"
    );
  });

  it("optional fallback overrides the current-era name, not the brand's place name", () => {
    const b = getTeamBranding("LAL", "2024-25", {
      name: "Lakers Custom",
      city: "LA",
    });
    expect(b.name).toBe("Lakers Custom");
    expect(b.city).toBe("Los Angeles");
    expect(b.logoUrl).toContain("/lal.png");
  });

  it("names the brand's place, not the coordinate city stored in teams.city", () => {
    expect(getTeamBranding("GSW", "1995-96", { name: "Warriors", city: "San Francisco" }).city).toBe("Golden State");
    expect(getTeamBranding("UTA", "2024-25", { name: "Jazz", city: "Salt Lake City" }).city).toBe("Utah");
    expect(getTeamBranding("XYZ", "2024-25", { name: "Test", city: "Somewhere" }).city).toBe("Somewhere");
    // Both Los Angeles teams read the same place, in every season.
    expect(getTeamBranding("LAC", "1990-91", { name: "Clippers", city: "Los Angeles" }).city).toBe("Los Angeles");
  });

  it("uses ESPN's own slug where it is not the abbreviation we store", () => {
    // ESPN serves these two under a different name; /nop.png and /uta.png are 404s,
    // which would silently fall back to a tricode chip for two teams.
    expect(getTeamBranding("NOP", "2024-25").logoUrl).toBe(
      "https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/no.png&h=72&w=72"
    );
    expect(getTeamBranding("UTA", "2024-25").logoUrl).toBe(
      "https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/utah.png&h=72&w=72"
    );
  });

  it("historical branding ignores fallback", () => {
    const b = getTeamBranding("OKC", "2005-06", {
      name: "Wrong",
      city: "Wrong",
    });
    expect(b.name).toBe("SuperSonics");
    expect(b.city).toBe("Seattle");
  });
});

describe("formerAbbreviations", () => {
  it("lists every other code a franchise played under in the seasons with data", () => {
    expect(formerAbbreviations("OKC")).toEqual(["SEA"]);
    expect(formerAbbreviations("NOP")).toEqual(["NOH", "NOK"]);
    expect(formerAbbreviations("WAS")).toEqual(["WSB"]);
  });

  it("is empty when the code never changed, including a rebrand that kept it", () => {
    expect(formerAbbreviations("BOS")).toEqual([]);
    expect(formerAbbreviations("CHA")).toEqual(["CHH"]);
  });
});

describe("teamPlaceName", () => {
  // The stored `teams.city` of every franchise (scripts/seed_teams.py), the arena's coordinate anchor.
  const STORED: Record<string, string> = {
    BOS: "Boston", BKN: "Brooklyn", NYK: "New York", PHI: "Philadelphia", TOR: "Toronto",
    CHI: "Chicago", CLE: "Cleveland", DET: "Detroit", IND: "Indianapolis", MIL: "Milwaukee",
    ATL: "Atlanta", CHA: "Charlotte", MIA: "Miami", ORL: "Orlando", WAS: "Washington",
    DEN: "Denver", MIN: "Minneapolis", OKC: "Oklahoma City", POR: "Portland", UTA: "Salt Lake City",
    GSW: "San Francisco", LAC: "Los Angeles", LAL: "Los Angeles", PHX: "Phoenix", SAC: "Sacramento",
    DAL: "Dallas", HOU: "Houston", MEM: "Memphis", NOP: "New Orleans", SAS: "San Antonio",
  };

  it("names the four teams whose arena city is not their name by the team's place", () => {
    expect(teamPlaceName("UTA", "Salt Lake City")).toBe("Utah");
    expect(teamPlaceName("GSW", "San Francisco")).toBe("Golden State");
    expect(teamPlaceName("MIN", "Minneapolis")).toBe("Minnesota");
    expect(teamPlaceName("IND", "Indianapolis")).toBe("Indiana");
  });

  it("gives every current franchise its brand place, never an arena-only city", () => {
    expect(Object.keys(STORED).sort()).toEqual([...CURRENT_TEAM_ABBREVIATIONS].sort());
    for (const abbr of CURRENT_TEAM_ABBREVIATIONS) {
      const place = teamPlaceName(abbr, STORED[abbr]);
      expect(place).toBe(getTeamBranding(abbr, "2026-27").city);
      expect(["Salt Lake City", "San Francisco", "Minneapolis", "Indianapolis"]).not.toContain(place);
    }
  });

  it("keeps the stored city for an abbreviation it does not know", () => {
    expect(teamPlaceName("XYZ", "Somewhere")).toBe("Somewhere");
  });
});

describe("teamSeasonLabels", () => {
  it("names a team as it was that season", () => {
    expect(teamSeasonLabels("OKC", "2005-06", "Thunder", "Oklahoma City")).toEqual({ name: "SuperSonics", city: "Seattle" });
    expect(teamSeasonLabels("BKN", "2005-06", "Nets", "Brooklyn")).toEqual({ name: "Nets", city: "New Jersey" });
  });

  it("names a current team by its place, never its arena city", () => {
    expect(teamSeasonLabels("UTA", "2026-27", "Jazz", "Salt Lake City")).toEqual({ name: "Jazz", city: "Utah" });
    expect(teamSeasonLabels("GSW", "2026-27", "Warriors", "San Francisco")).toEqual({ name: "Warriors", city: "Golden State" });
  });
});
