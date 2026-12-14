import { expect, type Locator, type Page, test } from "@playwright/test"

import { REDIRECTS, ROUTES } from "./fixtures/routes"
import { open } from "./fixtures/shell"

/**
 * The 2.0 shell (ADR 0017): the same five tabs on every page, a menu when they no longer fit,
 * Find from every page, the footer, the theme switch, the skip link and the 404.
 * Replaces navigation.spec.ts, page-headers.spec.ts and season-navigation.spec.ts.
 */

const TABS = ["Tonight", "Teams", "League", "Does rest matter?", "Studies"]
/** Under 40rem the header shows each tab's short label (shell-nav.ts `shortLabel`). */
const PHONE_TABS = ["Tonight", "Teams", "League", "History", "Studies"]

test.describe("every page carries the shell", () => {
  for (const route of ROUTES) {
    test(`${route.path}`, async ({ page }) => {
      await open(page, route.path)
      const main = page.getByRole("navigation", { name: "Main", exact: true })
      const phone = (page.viewportSize()?.width ?? 1280) < 640
      await expect(main.getByRole("link")).toHaveText(phone ? PHONE_TABS : TABS, { useInnerText: true })
      const current = main.locator('[aria-current="page"]')
      if (route.tab) await expect(current).toHaveText(route.tab === "History" && !phone ? "Does rest matter?" : route.tab, { useInnerText: true })
      else await expect(current).toHaveCount(0)

      await expect(page.getByRole("button", { name: "Find a team, player or page" })).toBeVisible()
      await expect(page.locator("h1")).toHaveCount(1)
      const footer = page.getByRole("navigation", { name: "More pages" })
      await expect(footer.getByRole("link", { name: "How it's measured" })).toHaveAttribute("href", "/behind-the-data")
      await expect(footer.getByRole("link", { name: "Data status" })).toHaveAttribute("href", "/data-status")
      await expect(footer.getByRole("link", { name: "About", exact: true })).toHaveAttribute("href", "/about")
      await expect(footer.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/about#privacy")
      await expect(page.locator("footer").getByText("FullCourt is an independent project.")).toBeVisible()
    })
  }

  for (const { from, to } of REDIRECTS) {
    test(`${from} lands on ${to}`, async ({ page }) => {
      await page.goto(from)
      await expect(page).toHaveURL(new RegExp(`^https?://[^/]+${to.replace(/\//g, "\\/")}(?:[?#]|$)`))
    })
  }
})

test.describe("tabs and the menu", () => {
  test("a phone shows all five tabs, History in its short form, and no bottom bar", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, "/analysis")
    const main = page.getByRole("navigation", { name: "Main", exact: true })
    await expect(main).toBeVisible()
    await expect(main.locator('[aria-current="page"]')).toHaveText("History", { useInnerText: true })
    await expect(page.locator("summary", { hasText: "Menu" })).toBeHidden()
    const fixedAtBottom = await page.evaluate(() =>
      [...document.querySelectorAll("nav")].filter((n) => getComputedStyle(n).position === "fixed").length,
    )
    expect(fixedAtBottom).toBe(0)
  })

  test("a tab moves the current mark without reloading the page", async ({ page }) => {
    await open(page, "/")
    await page.evaluate(() => ((window as unknown as { kept: boolean }).kept = true))
    await page.getByRole("navigation", { name: "Main", exact: true }).getByRole("link", { name: "League" }).click()
    await expect(page).toHaveURL(/\/league(?:[?#]|$)/)
    await expect(page.getByRole("navigation", { name: "Main", exact: true }).locator('[aria-current="page"]')).toHaveText("League", { useInnerText: true })
    expect(await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)).toBe(true)
  })

  for (const [label, setup] of [
    ["320 px", { width: 320, zoom: false }],
    ["390 px at 200% text", { width: 390, zoom: true }],
  ] as const) {
    test(`at ${label} the menu replaces the tabs and closes after a pick`, async ({ page }) => {
      await page.setViewportSize({ width: setup.width, height: 800 })
      await open(page, "/")
      if (setup.zoom) await page.addStyleTag({ content: "html{font-size:200% !important}" })
      await expect(page.getByRole("navigation", { name: "Main", exact: true })).toBeHidden()
      const summary = page.getByText("Menu", { exact: true })
      await expect(summary).toBeVisible()
      await expect(page.locator(".fc-menu > summary")).toHaveAttribute("aria-label", "Menu, now on Tonight")
      await summary.click()
      const menu = page.getByRole("navigation", { name: "Main menu" })
      await expect(menu.getByRole("link")).toHaveText(TABS, { useInnerText: true })
      await menu.getByRole("link", { name: "Studies" }).click()
      await expect(page).toHaveURL(/\/studies(?:\?|$)/)
      await expect(menu).toBeHidden()
      await expect(page.locator(".fc-menu > summary")).toHaveAttribute("aria-label", "Menu, now on Studies")
    })
  }

  test("the menu closes on Escape, focus back on its button, and on a press outside it", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await open(page, "/")
    const summary = page.locator(".fc-menu > summary")
    const menu = page.getByRole("navigation", { name: "Main menu" })
    await summary.click()
    await expect(menu).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(menu).toBeHidden()
    await expect(summary).toBeFocused()
    await summary.click()
    await expect(menu).toBeVisible()
    await page.locator("main h1").click()
    await expect(menu).toBeHidden()
  })
})

const find = (page: Page) => page.getByRole("dialog", { name: "Find a team, player or page" })

test.describe("Find", () => {
  test("the button opens it, the start list shows pages, and Escape hands focus back", async ({ page }) => {
    await open(page, "/")
    const button = page.getByRole("button", { name: "Find a team, player or page" })
    await button.click()
    const dialog = page.getByRole("dialog", { name: "Find a team, player or page" })
    await expect(dialog).toBeVisible()
    const input = dialog.getByRole("combobox", { name: "Team, player or page" })
    await expect(input).toBeFocused()
    await expect(dialog.getByRole("option")).toHaveCount(6)
    await expect(dialog.getByRole("option").first()).toContainText("Tonight")
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await expect(button).toBeFocused()
  })

  test("⌘K, Ctrl K and / open it from anywhere on the page", async ({ page }) => {
    await open(page, "/league")
    const dialog = page.getByRole("dialog", { name: "Find a team, player or page" })
    for (const keys of ["Control+k", "Meta+k", "/"]) {
      await page.locator("h1").click()
      await page.keyboard.press(keys)
      await expect(dialog, keys).toBeVisible()
      await page.keyboard.press("Escape")
      await expect(dialog).toBeHidden()
    }
  })

  test("Enter that ends an IME composition does not pick a result", async ({ page }) => {
    await open(page, "/league")
    await page.keyboard.press("Control+k")
    await page.keyboard.type("boston")
    await expect(find(page).getByRole("option").first()).toContainText("Boston Celtics")
    await find(page).getByRole("combobox").evaluate((input) => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, isComposing: true }))
    })
    await expect(page).toHaveURL(/\/league(?:[?#]|$)/)
    await expect(find(page)).toBeVisible()
  })

  test("a team opens from the keyboard", async ({ page }) => {
    await open(page, "/")
    await page.keyboard.press("Control+k")
    await page.keyboard.type("boston")
    const first = find(page).getByRole("option").first()
    await expect(first).toContainText("Boston Celtics")
    await expect(first).toHaveAttribute("aria-selected", "true")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/teams\?team=BOS$/)
    await expect(page.getByRole("dialog")).toBeHidden()
  })

  test("arrow keys move the selection and Enter opens a page", async ({ page }) => {
    await open(page, "/")
    await page.keyboard.press("Control+k")
    await page.keyboard.type("how it was built")
    await expect(find(page).getByRole("option")).toHaveCount(1)
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/about#how-it-was-built$/)
    await expect(page.locator("h1")).toBeVisible()
  })

  test("player names load on first use, keyed by id, and a click opens the player", async ({ page }) => {
    const requests: string[] = []
    page.on("request", (r) => requests.push(new URL(r.url()).pathname))
    await open(page, "/")
    expect(requests).not.toContain("/data/player-search.json")
    await page.getByRole("button", { name: "Find a team, player or page" }).click()
    await page.keyboard.type("jokic")
    const option = find(page).getByRole("option", { name: /Nikola Joki/ })
    await expect(option).toContainText("Player")
    expect(requests).toContain("/data/player-search.json")
    const ids = await find(page).getByRole("option").evaluateAll((nodes) => nodes.map((n) => n.id))
    expect(new Set(ids).size).toBe(ids.length)
    await option.click()
    // The player's own Shooting page, keyed by id (D-167).
    await expect(page).toHaveURL(/\/shooting\?player=nba%3A203999$/)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Nikola Jokić’s career gap /, { timeout: 30_000 })
  })

  test("says plainly when nothing matches", async ({ page }) => {
    await open(page, "/")
    await page.keyboard.press("Control+k")
    await page.keyboard.type("zzzz-no-such-thing")
    await expect(page.getByText('Nothing matches "zzzz-no-such-thing".', { exact: false })).toBeVisible()
    await expect(find(page).getByRole("option")).toHaveCount(0)
  })
})

test.describe("the theme", () => {
  test("follows the device until the footer pins one, and Match device hands it back", async ({ page }) => {
    await open(page, "/games", "dark")
    const footer = page.locator("footer")
    await footer.getByRole("button", { name: "Light theme" }).click()
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light")
    await page.reload({ waitUntil: "load" })
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light")
    // Pinned, every browser-bar tag shows the pinned colour, the dark-media one included.
    await expect(page.locator('meta[name="theme-color"]')).toHaveCount(2)
    for (const meta of await page.locator('meta[name="theme-color"]').all()) await expect(meta).toHaveAttribute("content", "#f2f6f4")
    await footer.getByRole("button", { name: "Match device" }).click()
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
    expect(await page.evaluate(() => localStorage.getItem("fc-theme"))).toBeNull()
    // Following the device again, the browser bar gets back its light and dark pair.
    await expect(page.locator('meta[name="theme-color"][media*="dark"]')).toHaveAttribute("content", "#0c1515")
    await expect(page.locator('meta[name="theme-color"][media*="light"]')).toHaveAttribute("content", "#f2f6f4")
  })

  test("is set before the first paint, so the page never flashes the other theme", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("fc-theme", "dark"))
    await page.emulateMedia({ colorScheme: "light" })
    await page.goto("/games", { waitUntil: "commit" })
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    expect(background).toBe("rgb(12, 21, 21)")
  })
})

test.describe("the way in and the way back", () => {
  test("the first Tab lands on a skip link that moves focus into the page", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "Safari does not Tab to links unless the reader turns that on")
    await open(page, "/")
    await page.keyboard.press("Tab")
    const skip = page.getByRole("link", { name: "Skip to content" })
    await expect(skip).toBeFocused()
    await expect(skip).toBeVisible()
    await page.keyboard.press("Enter")
    await expect.poll(() => page.evaluate(() => document.activeElement?.id ?? "")).toBe("main")
  })

  test("the wordmark goes to Tonight", async ({ page }) => {
    await open(page, "/league")
    await page.getByRole("link", { name: "FullCourt home" }).click()
    await expect(page).toHaveURL(/^https?:\/\/[^/]+\/(?:\?|$)/)
  })

  test("a missing page answers 404 and leads back to tonight's games", async ({ page }) => {
    const response = await open(page, "/does-not-exist")
    expect(response?.status()).toBe(404)
    await expect(page.locator("h1")).toHaveText("This page isn't on the schedule.")
    await expect(page).toHaveTitle(/Page not found/)
    await page.getByRole("link", { name: "Tonight's games" }).click()
    await expect(page).toHaveURL(/^https?:\/\/[^/]+\/(?:\?|$)/)
  })
})

const paintOf = (el: Locator) =>
  el.evaluate((n) => {
    const cs = getComputedStyle(n);
    return `${cs.color} | ${cs.backgroundColor} | ${cs.textDecorationThickness}`;
  });

async function answersThePointer(page: Page, el: Locator) {
  await el.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const rest = await paintOf(el);
  await el.hover();
  await expect.poll(() => paintOf(el)).not.toBe(rest);
}

test("the method link visibly answers the pointer", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "a touch screen has no hover")
  await page.goto("/history");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 60_000 });
  await answersThePointer(page, page.locator("main").locator('a[href^="/behind-the-data"]').first());
});

test("the footer's links visibly answer the pointer", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "a touch screen has no hover")
  await page.goto("/history");
  const footer = page.getByRole("navigation", { name: "More pages" });
  await answersThePointer(page, footer.getByRole("link", { name: "Data status", exact: true }));
  await answersThePointer(page, footer.getByRole("link", { name: "How it's measured", exact: true }));
});
