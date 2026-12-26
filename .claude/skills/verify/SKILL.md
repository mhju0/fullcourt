---
name: verify
description: Check a FullCourt change on the real built site. Use before committing a change to a page, component, style, copy, API route or query. Skip it for changes only to docs, tests, workflows, Python pipelines or modeling.
---

`scripts/check.sh` shows that the tests pass. This shows that the site works. It takes a few minutes.

## 1. Build and start

The fixture server serves the last build, so build first. Keep it running in the background until step 4, and go on once Next prints `Ready`. If it stops with `EADDRINUSE`, another server has the port: leave that one alone and report that this check could not run.

```sh
pnpm build
node node_modules/tsx/dist/cli.mjs scripts/tests/release-fixture-server.ts
```

Port 3100 is the site with fixture data. Port 3101 is the same build with no fixtures and no database.

## 2. Use the change like a visitor

Save this as `.local/verify/look.mts`, add the clicks and typing that reach your change, and run `node .local/verify/look.mts`. If `~/.agents/bin/heavy` exists, put `~/.agents/bin/heavy browser --` in front.

```ts
import { chromium } from "@playwright/test";

const base = "http://127.0.0.1:3100";
const browser = await chromium.launch();
for (const [width, height, colorScheme] of [[390, 844, "light"], [1440, 900, "dark"]] as const) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme });
  page.on("pageerror", (e) => console.log("page error:", e.message));
  page.on("response", (r) => { if (r.status() >= 400) console.log(r.status(), r.url()); });
  await page.clock.setFixedTime(new Date("2026-09-15T17:00:00Z"));
  await page.route((url) => url.origin !== base, (route) => route.abort());

  await page.goto(`${base}/?date=2024-12-25`); // every page is listed in e2e/fixtures/routes.ts
  await page.locator("article.fc-card").waitFor(); // home page only; elsewhere, wait for the part you changed
  // Use the changed part here.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log(width, colorScheme, "sideways overflow", overflow);
  await page.screenshot({ path: `.local/verify/${width}.png`, fullPage: true });
}
await browser.close();
```

A 501 that says "No release fixture" means that the page needs data the fixtures do not have. Answer that request in the script with `page.route`, using the real response shape from `src/types/`.

Look at every screenshot, then go through the parts of the [UI checklist](../../../docs/UIUX_CHECKLIST.md) that your change touches.

The fixtures hide the API and the database. If you changed a route or a query, call the route on port 3101: it must fail with the usual `{ data, error }` answer and show no SQL or connection details. Then check the page with real data on the PR preview before merging.

## 3. Try to break it

Pick what fits the change:

- The API fails or is slow. Use `page.route` to answer 503, or to wait three seconds first.
- The link is wrong: `/?date=2024-13-45`, `/?date=1950-01-01`, `/game?id=abc` or `/teams?team=ZZZ`.
- The screen is 320 px wide with text at 200%: `page.addStyleTag({ content: "html{font-size:200% !important}" })`.
- The visitor changes the theme in the footer, reloads, or goes Back and then Forward.
- The visitor uses only the keyboard. Find opens with Ctrl+K or ⌘K and closes with Escape.

## 4. Stop the server and report

Stop only the server you started. Say what you opened, what you tried and what you saw, including anything you could not check. If it did not build or start, give the error.

Never run a pipeline, a backfill or SQL to check a change. They write to the production database.
