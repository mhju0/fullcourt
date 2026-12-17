import { expect, test } from "@playwright/test";

test("body and formula text use the bundled fonts rather than their fallback", async ({ page }) => {
  await page.goto("/behind-the-data/rest-advantage");
  await expect(page.locator(".reference-contents")).toHaveAttribute("open", "");
  await page.getByRole("button", { name: "Expand technical detail", exact: true }).click();
  await page.evaluate(() => document.fonts.ready);
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument");
  for (const [selector, family, bundled] of [["main h1", /^(Georgia|Times New Roman|Times|Liberation Serif|Tinos|DejaVu Serif)$/i, false], ["main .fc-sub", /^Geist$/i, true], ["main pre", /^Geist\s*Mono$/i, true]] as const) {
    const { nodeId } = await session.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    const { fonts } = await session.send("CSS.getPlatformFontsForNode", { nodeId });
    expect(fonts.some(font => font.isCustomFont === bundled && family.test(font.familyName) && font.glyphCount > 0)).toBe(true);
    expect(fonts.some(font => /Arial/i.test(font.familyName))).toBe(false);
  }
  const preloads = page.locator('link[rel="preload"][as="font"]');
  await expect(preloads).toHaveCount(2);
  for (const href of await preloads.evaluateAll(nodes => nodes.map(node => (node as HTMLLinkElement).href))) {
    expect(new URL(href).origin).toBe(new URL(page.url()).origin);
  }
  await session.detach();
});

// UI audit 2026-12-15, finding 4: text drawn in the fallback face took an extra line, then lost it
// when Geist arrived. Scores before the fix: 0.20 on Availability at 390, 0.17 on Playoffs at 1440.
for (const [path, width] of [["/availability", 390], ["/playoffs", 1440], ["/officiating", 390]] as const) {
  test(`${path} holds still at ${width}px when the fonts arrive late`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      const w = window as unknown as { __shift: number };
      w.__shift = 0;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!entry.hadRecentInput) w.__shift += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    let fonts = 0;
    await page.route("**/*.woff2", async route => {
      fonts++;
      await new Promise(done => setTimeout(done, 1_500));
      await route.continue();
    });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    expect(fonts).toBeGreaterThan(0);
    expect(await page.evaluate(() => (window as unknown as { __shift: number }).__shift)).toBeLessThan(0.05);
  });
}
