import { describe, expect, it } from "vitest";

import { fold, PAGE_ITEMS, playerItems, search, seasonSpan, statusText, TEAM_ITEMS } from "@/lib/find-search";
import { currentTab, FIND_PAGES, SHELL_TABS } from "@/lib/shell-nav";
import { resolveTheme, THEME_SCRIPT, THEME_STORAGE_KEY } from "@/lib/theme";

describe("the five tabs", () => {
  it("are Tonight, Teams, League, History and Studies, in that order", () => {
    expect(SHELL_TABS.map((t) => t.shortLabel ?? t.label)).toEqual(["Tonight", "Teams", "League", "History", "Studies"]);
  });

  it("mark the tab a route belongs to", () => {
    const cases: [string, string | undefined][] = [
      ["/", "tonight"],
      ["/game", "tonight"],
      ["/teams", "teams"],
      ["/league", "league"],
      ["/history", "history"],
      ["/studies", "studies"],
      ["/explore", undefined],
      ["/shooting", "studies"],
      ["/shot-value", "studies"],
      ["/shot-quality", "studies"],
      ["/officiating", "studies"],
      ["/behind-the-data", undefined],
      ["/about", undefined],
      ["/games-extra", undefined],
    ];
    for (const [path, key] of cases) expect(currentTab(path)?.key, path).toBe(key);
  });

  it("link to pages Find also lists", () => {
    const pages = new Set(FIND_PAGES.map((p) => p.href));
    for (const tab of SHELL_TABS) expect(pages.has(tab.href), tab.href).toBe(true);
  });
});

describe("Find", () => {
  const players = playerItems({
    fields: ["name", "team", "firstYear", "lastYear", "id"],
    players: [
      ["Nikola Jokić", "DEN", 2015, 2025, "nba:203999"],
      ["Tony Mitchell", "DET", 2013, 2013, "nba:203183"],
      ["Tony Mitchell", "MIL", 2013, 2013, "nba:203502"],
    ],
  });

  it("lists every team and page once", () => {
    expect(TEAM_ITEMS).toHaveLength(30);
    expect(new Set(PAGE_ITEMS.map((p) => p.href)).size).toBe(PAGE_ITEMS.length);
  });

  it("folds case and accents", () => {
    expect(fold("Jokić")).toBe("jokic");
    expect(search("JOKIC", players).items.map((i) => i.name)).toEqual(["Nikola Jokić"]);
  });

  it("keys players by id, so two players with one name stay two results", () => {
    const tonys = search("tony mitchell", players).items;
    expect(tonys.map((i) => i.id)).toEqual(["nba:203183", "nba:203502"]);
  });

  it("opens each player's own Shooting page by id, never by the shared name (D-167)", () => {
    const tonys = search("tony mitchell", players).items;
    expect(tonys.map((i) => i.href)).toEqual(["/shooting?player=nba%3A203183", "/shooting?player=nba%3A203502"]);
  });

  it("puts a name that starts with the query before one that only contains it", () => {
    const names = search("bos", players).items.map((i) => i.name);
    expect(names[0]).toBe("Boston Celtics");
  });

  it("finds a team by its code and a page by a keyword", () => {
    expect(search("okc", null).items[0].name).toBe("Oklahoma City Thunder");
    expect(search("referees", null).items.map((i) => i.href)).toContain("/officiating");
  });

  it("shows a start list before anything is typed", () => {
    expect(search("  ", null).items.map((i) => i.href)).toEqual([
      "/",
      "/teams",
      "/league",
      "/history",
      "/studies",
      "/shooting",
    ]);
  });

  it("says when player names are still loading and when nothing matches", () => {
    const none = search("zzzz", null);
    expect(statusText("zzzz", none, false)).toBe("Loading player names…");
    expect(statusText("zzzz", none, true)).toMatch(/^Nothing matches "zzzz"/);
    expect(statusText("bos", search("bos", null), false)).toMatch(/Player names are still loading\.$/);
  });

  it("writes season spans as seasons", () => {
    expect(seasonSpan(2013, 2013)).toBe("2013-14");
    expect(seasonSpan(2015, 2025)).toBe("2015-16 to 2025-26");
  });
});

describe("the theme", () => {
  it("follows the device unless a theme is pinned", () => {
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme(null, false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("nonsense", true)).toBe("dark");
  });

  function runScript(stored: string | null, deviceDark: boolean, storageThrows = false) {
    const attrs = new Map<string, string>();
    const documentElement = {
      setAttribute: (k: string, v: string) => attrs.set(k, v),
      removeAttribute: (k: string) => attrs.delete(k),
    };
    const localStorage = {
      getItem: (k: string) => {
        if (storageThrows) throw new Error("blocked");
        return k === THEME_STORAGE_KEY ? stored : null;
      },
    };
    const matchMedia = () => ({ matches: deviceDark });
    new Function("document", "localStorage", "window", "matchMedia", THEME_SCRIPT)(
      { documentElement },
      localStorage,
      { matchMedia },
      matchMedia,
    );
    return Object.fromEntries(attrs);
  }

  it("sets the theme before paint from the pin or the device", () => {
    expect(runScript(null, true)).toEqual({ "data-theme": "dark" });
    expect(runScript(null, false)).toEqual({ "data-theme": "light" });
    expect(runScript("light", true)).toEqual({ "data-theme": "light", "data-theme-choice": "light" });
    expect(runScript("dark", false, true)).toEqual({ "data-theme": "light" });
  });
});
