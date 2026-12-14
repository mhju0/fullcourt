import { defineConfig, devices } from "@playwright/test";

/**
 * Opt-in mobile audit: the accessibility, layout, answer-first and shell specs on emulated phones,
 * including WebKit. The default config runs Desktop Chrome only. Emulation is not a real device:
 * it does not cover VoiceOver, TalkBack, a real touch screen or Safari's own toolbar behavior.
 *
 *   PLAYWRIGHT_BASE_URL=https://fullcourt.fyi pnpm exec playwright test -c playwright.mobile-audit.config.ts
 */
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL;
if (!BASE_URL) throw new Error("PLAYWRIGHT_BASE_URL is required: the audit tests an existing server");

export default defineConfig({
  testDir: "./e2e",
  testMatch: ["**/accessibility.spec.ts", "**/layout.spec.ts", "**/answer-first.spec.ts", "**/shell.spec.ts"],
  fullyParallel: true,
  retries: 0,
  workers: 2,
  reporter: [["list"], ["json", { outputFile: process.env.MOBILE_AUDIT_REPORT ?? "test-results/mobile-audit.json" }]],
  // A protected preview needs its share cookie: save one with `context.storageState()` and pass the path.
  use: { baseURL: BASE_URL, trace: "off", storageState: process.env.PLAYWRIGHT_STORAGE_STATE },
  projects: [
    { name: "iphone-webkit", use: { ...devices["iPhone 15"] } },
    { name: "pixel-chromium", use: { ...devices["Pixel 7"] } },
  ],
});
