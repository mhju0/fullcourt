import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

import type { PlayerRestPayload } from "../src/lib/player-rest"
import { open, sidewaysOverflow, smallTargets, type Theme } from "./fixtures/shell"

/**
 * Shooting by rest and More studies (ADR 0017, PR 9; D-165, D-167, D-173): the career list with
 * its filters in the URL, one page per player keyed by id, and the five study tiles. Replaces
 * shooting, shooting-current-season and shooting-early-season (and the Shooting checks in e2e/legacy).
 */

const h1 = (page: Page) => page.getByRole("heading", { level: 1 })
const rows = (page: Page) => page.getByTestId("player-row")
const LIST = "No player stands out from luck."

// Two seasons for one player, one season-only player in the season under way.
const historical: PlayerRestPayload = {
  generated: "2026-10-23", names: ["Test Player"], teams: ["BOS"], playerIds: ["nba:1"],
  seasons: [
    [0, 2024, 0, 24, 70, 1000, 50, 200, 48, 300, 52, 1000, 192, 312, 2000, 384, 624],
    [0, 2025, 0, 25, 70, 1000, 50, 200, 46, 300, 54, 1000, 184, 324, 2000, 368, 648],
  ],
  shrunk: [[0, 4, 1.2, 0.4]],
}
const early: PlayerRestPayload = {
  ...historical, names: [...historical.names, "Current Player"], playerIds: ["nba:1", "espn:9"], seasonOnlyPlayers: [1], overlayYears: [2026],
  seasons: [...historical.seasons, [1, 2026, 0, 26, 1, 1, 150, 0, 0, 0, 0, 3, 0, 0, 9, 0, 0]],
  publications: { "2026-27": { season: "2026-27", through: "2026-10-22", observedGames: 16, expectedGames: 16, missingGameIds: [] } },
}

async function playerExport(page: Page, data: PlayerRestPayload | "error" = historical) {
  await page.route("**/api/player-rest", (route) => data === "error"
    ? route.fulfill({ status: 500, json: { error: "Unavailable" } })
    : route.fulfill({ json: data }))
}

test.describe("routes", () => {
  test("/explore redirects to More studies and keeps its query", async ({ request }) => {
    const res = await request.get("/explore?from=nav", { maxRedirects: 0 })
    expect(res.status()).toBe(307)
    expect(res.headers().location).toBe("/studies?from=nav")
  })

  test("the Studies tab is current on Studies and on Shooting", async ({ page }) => {
    for (const path of ["/studies", "/shooting"]) {
      await page.goto(path)
      await expect(page.getByRole("navigation").getByRole("link", { name: "Studies" }).first()).toHaveAttribute("aria-current", "page")
    }
  })
})

test.describe("More studies", () => {
  test("five questions, each a figure with its count, each opening its study", async ({ page }) => {
    await page.goto("/studies")
    await expect(h1(page)).toHaveText("Five things the record shows.")
    const tiles = page.locator(".fc-tile")
    await expect(tiles).toHaveCount(5)
    const hrefs = await tiles.evaluateAll((els) => els.map((el) => el.getAttribute("href")))
    expect(hrefs).toEqual(["/shooting", "/playoffs", "/availability", "/shot-value", "/officiating"])
    for (const tile of await tiles.all()) {
      await expect(tile.getByRole("heading", { level: 2 })).toHaveText(/\?$/)
      await expect(tile.locator(".fc-n")).not.toBeEmpty()
    }
    // Every rate on a tile carries its count; no tile shows odds or a pick.
    for (const rate of await page.locator("[data-fc-rate]").all()) await expect(rate).toHaveAttribute("data-fc-n", /^\d+$/)
    await expect(page.locator("main")).not.toContainText(/odds|probabilit|\bpick\b/i)
  })

  test("the shooting tile reads the published players, not a sample", async ({ page }) => {
    await page.goto("/studies")
    const tile = page.locator('[data-study="shooting"]')
    await expect(tile.locator(".fc-k")).toContainText(/\d+ higher.*\d+ lower.*\d+ about the same/)
    await expect(tile.locator(".fc-n")).toContainText(/\d{4}-\d{2} · \d+ players with 50\+ shots in both rest groups/)
  })
})

test.describe("the list", () => {
  test("careers since 1996-97 against luck, each figure with its shots", async ({ page }) => {
    await page.goto("/shooting")
    await expect(h1(page)).toHaveText(LIST)
    await expect(page.locator(".fc-hero svg[role=img]")).toHaveAttribute("aria-label", /players beyond two margins|beyond two margins/)
    await expect(page.getByRole("status").filter({ hasText: /of [\d,]+ players\. Showing 50\./ })).toBeVisible()
    await expect(rows(page)).toHaveCount(50)
    for (const rate of await page.locator(".fc-players [data-fc-rate]").all()) await expect(rate).toHaveAttribute("data-fc-n", /^\d+$/)
  })

  test("finds an accented name typed without its accents, and writes the filters into the URL", async ({ page }) => {
    await page.goto("/shooting")
    await page.getByLabel("Find a player or team").fill("jokic")
    await page.getByRole("button", { name: "Apply" }).click()
    await expect(page).toHaveURL(/\/shooting\?q=jokic/)
    await expect(rows(page)).toHaveCount(1)
    await expect(rows(page).first().getByRole("link")).toHaveText("Nikola Jokić")
    await page.getByRole("link", { name: "Clear all" }).click()
    await expect(page).toHaveURL(/\/shooting(#sh-h)?$/)
    await expect(rows(page)).toHaveCount(50)
  })

  test("the team filter narrows to one franchise, old codes folded in", async ({ page }) => {
    await page.goto("/shooting?team=OKC&vol=all")
    await expect(page.getByRole("combobox", { name: /^Team/ })).toHaveValue("OKC")
    const teams = await rows(page).locator(".fc-pnm small").allInnerTexts()
    expect(teams.length).toBeGreaterThan(0)
    for (const t of teams) expect(t).toMatch(/\b(OKC|SEA)\b/)
  })

  test("best and worst judge only players with enough shots, ahead of small samples", async ({ page }) => {
    for (const sort of ["best", "worst"]) {
      await page.goto(`/shooting?team=BOS&sort=${sort}&vol=all&n=400`)
      await expect(rows(page).first()).toBeVisible()
      const thin = await rows(page).evaluateAll((els) => els.map((el) => el.classList.contains("fc-thin")))
      const firstThin = thin.indexOf(true)
      expect(firstThin).toBeGreaterThan(0)
      expect(thin.slice(firstThin).every(Boolean)).toBe(true)
      // Players with a group under 20 shots have no difference to sort, so they are left out.
      await expect(rows(page).locator('[data-l="Difference, points"] > [data-fc-missing]')).toHaveCount(0)
    }
  })

  test("Show 50 more adds the next players and keeps the place in the URL", async ({ page }) => {
    await page.goto("/shooting")
    await page.getByRole("link", { name: "Show 50 more" }).click()
    await expect(page).toHaveURL(/n=100#r50$/)
    await expect(rows(page)).toHaveCount(100)
  })

  test("no match says so and offers the way back", async ({ page }) => {
    await page.goto("/shooting?q=zzzzqq")
    await expect(page.locator("main")).toContainText('No player matches "zzzzqq"')
    await expect(page.getByRole("link", { name: "Clear all filters" })).toHaveAttribute("href", "/shooting#sh-h")
  })
})

test.describe("one player", () => {
  test("a player page by id: seasons, career and the numbers", async ({ page }) => {
    await page.goto("/shooting?player=nba%3A2544")
    await expect(h1(page)).toHaveText(/^LeBron James’s career gap with 2\+ days off vs\. no rest: .+ percentage points\.$/)
    await expect(page.locator('[aria-labelledby="pd-h"] p').first()).toHaveText(/^LeBron James shot higher with 2\+ days off in \d+ of \d+ seasons and lower in \d+/)
    await expect(page.locator(".fc-sx-plot[role=img]")).toHaveAttribute("aria-label", /^LeBron James, rested minus no rest/)
    await expect(page.locator(".fc-pcell")).toHaveCount(3)
    await expect(page.getByRole("region", { name: "LeBron James by season" }).locator("tbody tr")).not.toHaveCount(0)
    await expect(page.getByRole("link", { name: "All players" })).toHaveAttribute("href", "/shooting")
  })

  test("a list name opens that player's page", async ({ page }) => {
    await page.goto("/shooting?q=lebron")
    await rows(page).first().getByRole("link", { name: "LeBron James" }).click()
    await expect(page).toHaveURL(/\/shooting\?player=nba%3A2544$/)
    await expect(h1(page)).toHaveText(/^LeBron James’s career gap /)
  })

  test("two players who share a name keep two pages (D-167)", async ({ page }) => {
    await page.goto("/shooting?player=nba%3A203183")
    await expect(h1(page)).toHaveText(/^Tony Mitchell /)
    const firstTable = await page.locator(".fc-stbl tbody").innerText()
    await page.goto("/shooting?player=nba%3A203502")
    await expect(h1(page)).toHaveText(/^Tony Mitchell /)
    expect(await page.locator(".fc-stbl tbody").innerText()).not.toBe(firstTable)
    // An old name link still works: a shared name asks which one.
    await page.goto("/shooting?player=Tony+Mitchell")
    await expect(h1(page)).toHaveText("2 players are named Tony Mitchell.")
    const links = page.locator(".fc-pickone a")
    await expect(links).toHaveCount(2)
    expect(await links.evaluateAll((els) => els.map((el) => el.getAttribute("href")).sort()))
      .toEqual(["/shooting?player=nba%3A203183", "/shooting?player=nba%3A203502"])
  })

  test("a unique old name link opens the player", async ({ page }) => {
    await page.goto("/shooting?player=Stephen+Curry")
    await expect(h1(page)).toHaveText(/^Stephen Curry’s career gap with 2\+ days off vs\. no rest: .+ percentage points\.$/)
  })

  test("an unknown player says so and offers a search", async ({ page }) => {
    await page.goto("/shooting?player=Nobody+Here")
    await expect(h1(page)).toHaveText("We have no player named Nobody Here.")
    await expect(page.getByRole("link", { name: 'Search for "Nobody Here"' })).toHaveAttribute("href", "/shooting?q=Nobody%20Here#sh-h")
  })
})

test.describe("states", () => {
  test("a group under 20 shots shows a dash, never a rate", async ({ page }) => {
    await playerExport(page, { ...historical, seasons: [[0, 2025, 0, 25, 70, 1000, 50, 19, 60, 300, 52, 1000, 192, 312, 2000, 384, 624]] })
    await page.goto("/shooting?vol=all")
    const row = rows(page).first()
    await expect(row.locator('[data-l="No rest"] [data-fc-missing]')).toBeVisible()
    await expect(row.locator('[data-l="Difference, points"] [data-fc-missing]')).toBeVisible()
    await expect(row.locator('[data-l="2+ days off"] [data-fc-rate]')).toHaveAttribute("data-fc-n", "300")
  })

  test("early in a season the current season stays out of careers and says so", async ({ page }) => {
    await playerExport(page, early)
    await page.goto("/shooting?vol=all")
    await expect(rows(page)).toHaveCount(1)
    await expect(page.locator("main")).toContainText("2026-27 is not in these career figures yet. After 16 games")
    await page.goto("/shooting?player=espn%3A9")
    await expect(h1(page)).toHaveText("Current Player has no season with enough shots in both groups.")
    await expect(page.locator("main")).toContainText("there is no career line yet")
  })

  test("a joined player's season under way shows in the table as so far", async ({ page }) => {
    await playerExport(page, { ...early, names: historical.names, playerIds: ["nba:1"], seasonOnlyPlayers: [],
      seasons: [...historical.seasons, [0, 2026, 0, 26, 1, 1, 150, 0, 0, 0, 0, 3, 0, 0, 9, 0, 0]] })
    await page.goto("/shooting?player=nba%3A1")
    await expect(page.locator(".fc-stbl tbody tr").first()).toContainText("so far")
    await expect(page.locator(".fc-sub").first()).toContainText("so far")
  })

  test("a failed load says so and retries", async ({ page }) => {
    let fail = true
    await page.route("**/api/player-rest", (route) => route.fulfill(fail ? { status: 500, json: { error: "Unavailable" } } : { json: historical }))
    await page.goto("/shooting")
    await expect(page.getByText("The player figures did not load")).toBeVisible()
    fail = false
    await page.getByRole("button", { name: "Try again" }).click()
    await expect(rows(page)).toHaveCount(1)
  })

  test("while loading, the page is named and busy", async ({ page }) => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    await page.route("**/api/player-rest", async (route) => { await gate; await route.fulfill({ json: historical }) })
    await page.goto("/shooting")
    await expect(h1(page)).toHaveText("Shooting by rest")
    await expect(page.locator(".fc-shooting[aria-busy=true]")).toBeVisible()
    release()
    await expect(rows(page)).toHaveCount(1)
  })
})

test.describe("in both themes", () => {
  for (const theme of ["light", "dark"] as Theme[]) {
    for (const path of ["/studies", "/shooting?player=nba%3A2544", "/shooting?player=Tony+Mitchell"]) {
      test(`${path} passes axe and keeps 44 px targets in ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 })
        await open(page, path, theme)
        await expect(h1(page)).toBeVisible()
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([])
        expect(await smallTargets(page)).toEqual([])
        expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0)
      })
    }
  }
})
