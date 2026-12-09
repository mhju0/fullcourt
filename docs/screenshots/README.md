# Product screenshots

The README's Tonight image was captured on 2026-12-10 from the local FullCourt 2.0
candidate at `/?date=2025-11-03`. It shows three real historical matchups and ends after the
first row of cards. The manifest records the capture and viewport. No fixtures were substituted.

The archive began on 2026-10-27 with captures from https://fullcourt.fyi after the v1.3.2 production alias was
verified at commit `8419bb8f8a62f06206255119f802103a1288cc68`, Ready deployment
`dpl_DxhVk7bmFU6YapGjtCxmRuMAPJQi`. [manifest.json](manifest.json) records each URL,
viewport, timestamp and page width. These are real rendered pages with live APIs, without
fixture substitution or image retouching. Data and default published seasons can change.
The two Shooting images were recaptured the same day at the completed 2025-26 season
(`?year=2025`) from deployment `dpl_7AAkjSBHZkFLc76iQwj1QhrBpWCx` (commit `0ce35fe2`, a
docs-only change over `8419bb8f`); the phone view starts at the season picker.

| Image | View |
| --- | --- |
| [games.png](games.png) | Desktop Tonight, 2025-11-03, from the 2.0 candidate |
| [shooting.png](shooting.png) | Desktop Shooting, 2025-26 season |
| [officiating.png](officiating.png) | Desktop Officiating overview and reviews |
| [games-mobile-375.png](games-mobile-375.png) | Games at 375 × 812 CSS pixels |
| [shooting-mobile-402.png](shooting-mobile-402.png) | Shooting at 402 × 874 CSS pixels, 2025-26, scrolled to the season picker |
| [schedule-mobile-402.png](schedule-mobile-402.png) | Schedule Edge at 402 × 874 CSS pixels |

[Social preview](../social-preview.png) was fetched from the live `/opengraph-image` endpoint
on the same date and visually checked; its bytes already matched the tracked preview.

The phone captures demonstrate the compact reading order, the shooting table with the rest
difference beside each player, and early schedule ranking. They use Chromium at device
scale 1 with reduced motion.
The generator waits for populated content and loaded fonts, and rejects page-wide horizontal
overflow. Desktop images end after a representative content row; phone images retain the
viewport and bottom navigation from that release. These captures use Chromium emulation.

## Reproduce

Run from the repository root with Playwright Chromium installed. Capture the 2.0 README view
from a populated app with:

```sh
SCREENSHOT_BASE_URL=http://localhost:3218 node scripts/screenshots.mjs games
```

The other images record earlier layouts. To reproduce those captures, use their original app
revision, base URL and viewport recorded in the manifest. Verify the production alias and exact
deployed commit before supplying deployment identity. The generator records the supplied values.

```sh
SCREENSHOT_BASE_URL=https://fullcourt.fyi \
SCREENSHOT_DEPLOYMENT_SHA=8419bb8f8a62f06206255119f802103a1288cc68 \
SCREENSHOT_DEPLOYMENT_ID=dpl_DxhVk7bmFU6YapGjtCxmRuMAPJQi \
node scripts/screenshots.mjs
```

Append image names without `.png` to capture selected views, for example
`node scripts/screenshots.mjs games shooting-mobile-402`. For a populated local app,
`SCREENSHOT_BASE_URL=http://localhost:3000 node scripts/screenshots.mjs` needs no deployment
identity. Local captures should not be described as production evidence.

## Officiating refresh, 2026-10-30

`officiating.png` was regenerated with the same generator from the local v1.3.3 production
build at `http://localhost:3117`, including the Eastern publication check and refresh labels.
It is a rendered local verification capture, not a production capture. The other images retain
their original source records. The manifest records the current source and capture time per image.

## Production refresh, 2026-11-05

`shooting.png`, `shooting-mobile-402.png` and `officiating.png` were regenerated with the same
generator from https://fullcourt.fyi at v1.3.11, commit
`cf217e17ab192d55fc232a39aa5cc334731b6574`, Ready deployment `dpl_HRc1SrLcgxc1PPdZfLLc8HE7Jbd7`.
The Shooting table now shows the renamed "eFG% Difference with Rest" column. Officiating shows
2026-27 data through November 2, 2026. This replaces the 2026-10-30 local Officiating capture
as the README image at that release. The Games and Schedule mobile images keep their 2026-10-27 records.
