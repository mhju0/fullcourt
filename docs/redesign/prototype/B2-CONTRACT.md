# b2-strip build contract (Phase 3)

The owner picked **B. Season strip**. `b2-strip/` is its polished version and it covers the **whole site**. The original `strip/` stays untouched.

Read these first, in this order:
1. `BRIEF.md`
2. `INVENTORY.md`, which lists all 19 features and their real thin states
3. `CONTRACT.md`. Its product truths, voice, must-haves and Round 2 addendum **all still bind**, except the file list.
4. This file
5. `data.js`
6. `b2-strip/core.js`

Owner, 2026-12-06: "incorporate the same season strip UI/UX into all other pages ... take care of a lot more details and polish in every screen." On "Does rest matter?": "I'm not sure if it's showing enough information. I think we could improve that visual bar graph."

## Before you write code

Load these skills:
- `antislop`, `antislop-ui`, `antislop-copywriting` and `antislop-human`
- `dataviz`, before any chart code

## Architecture (frozen; don't edit these)

- **Frozen files:**
  - `b2-strip/core.js`: helpers, the answer, the 10-day strip, the shell
  - `b2-strip/b2.css`: base styles and tokens
  - `b2-strip/synth.js`, `b2-strip/boot.js`, `b2-strip/screens.json`
  - `../data.js`, `../qa/*`, and every other direction folder
  
  If you need a core change, don't make it. Put it under "Core requests" in your hand-back, and work around it locally meanwhile.
- **Page modules.** Each page is `b2-strip/pages/<page>.js`. It starts with `const { ... } = B2;`, defines a render function, and ends with `B2.pages["<page>"] = renderFn;`. The function must call `shell(html)` exactly once. See `pages/tonight.js` for the pattern.
- **HTML.** Each page's `b2-strip/<page>.html` is yours to edit. You may add `<link rel="stylesheet" href="css/<you>.css">` after `b2.css`, and `<script src="data/<you>.js">` after `../data.js`. Script order is: data.js, your data file, synth.js, core.js, your page file, boot.js.
- **Your CSS.** Put it in `b2-strip/css/<you>.css`, where `<you>` is your builder name below. Reuse the b2.css classes and tokens:
  - colours: `--bg --surface --sunk --ink --ink-2 --rule --rule-strong --rest --tired --rest-soft --focus`
  - fonts: `--sans --mono`
  
  Never hard-code colours that break the dark theme. Design both themes, and use the tokens.
- **Your data.** Put new sample data in `b2-strip/data/<you>.js` as `window.B2DATA = Object.assign(window.B2DATA || {}, { ... })`.
  - Every block carries `source: "real:<repo path>"` or `source: "illustrative"`.
  - Real figures must be copied exactly from files in the repo, such as `ml/*.json`, `src/data/*.json` and `public/data/*`. Read them. Never edit them.
  - Illustrative blocks stay in sample-data framing on screen.
  - Make it deterministic: the same output on every load, with no `Math.random`.
- **Links.** Use `href(page, extra)` from core. It keeps theme, state and visit. Pass extra params like `date`, `id`, `team` and `player` explicitly. Every page must survive `?theme=dark&state=thin&visit=first`.
- **Core API.** The `B2` object includes:
  - `S Q PAGE E esc num of100 lower join ordinal missing dashOnly tri fmtDate href city full teamLink`
  - `answer(g)`, which returns `{kind, size, rested, tired, head, body, tone}`
  - `history(sizeKey, kind, neutral)`, `historyLine`, `whenText`, `matchup`
  - `stripSvg(fatigueInfo, awayTonight, seed)`, `stripFacts`, `strip(g, side, ans, asLink)`, `strips(g, ans, asLink)`, `axis`
  - `headline`, `rank`, `card`, `gameRow`, `KEY` (the legend glyphs), `shell`, `howBtn`, `explainer`, `sampleNote`
  - `plural`, `ofBars`, `signed`, `teamGames`, `gapWords`, `gameWords`, `overviewSvg`

## Design language (keep it; polish it)

- It's an instrument look:
  - mono tabular figures, sans words
  - hairline rules
  - teal for "rested" with an upward triangle, orange-red for "tired" with a downward triangle
  - a hollow triangle and ink text for a rested visitor, which is never a call
  - green-graphite dark theme
- **The strip motif.** Use it wherever the data is **time**: days, a season, seasons. Each unit is a tick or dot on a line, "now" is a ring at the right edge, and earlier is to the left. Don't force it onto non-time data. A shot map is a court; a table is a table.
- **Every screen:**
  - The answer comes first, in a sentence, visible at 390×844 without scrolling.
  - A sentence goes before every chart.
  - Each figure carries its own n.
  - Rate charts are zero-based, or their baseline is labelled, e.g. "0 = what any home team wins".
  - Missing values show "—" and "Not measured", never 0.
- **Polish bar.**
  - Spacing on a consistent scale (multiples of 0.25rem).
  - Aligned numerals, no orphaned words in headings, no widows in buttons.
  - Empty and thin states written as real content, not apologies.
  - Hover, focus and active states on everything interactive.
  - Under 300ms of motion, with a static `prefers-reduced-motion` path.
  - Every target at least 44×44.

## Done-when for each builder

Run from the repo root:

```
QA_SCREENS=<your pages, comma list> ~/.agents/bin/heavy browser -- node docs/redesign/prototype/qa/run.mjs b2-strip
```

It must end with `QA: PASS`. It covers:
- phone and desktop, light and dark
- rich and thin data
- 320px at 200% text
- axe accessibility checks
- 44px tap targets
- zero console errors
- no overflow
- no probability language
- the "Sample data" label, one h1, a main landmark and a skip link

The gallery server is already running on http://127.0.0.1:8790. Don't start or stop servers.

Then **look at your screenshots** in `docs/redesign/prototype/qa/shots/core/b2-strip-<page>-*.png` (and the thin and zoom320 folders) with the Read tool, and fix what looks wrong. A passing check isn't the bar; good-looking pages are.

## Hand-back (under 350 words)

- The files you wrote.
- Per page: the answer sentence, how the strip motif appears (or why it doesn't), and its thin and empty states.
- Real versus illustrative data: which blocks, with the source paths.
- Core requests.
- Known gaps.
- The last line of the QA output.
