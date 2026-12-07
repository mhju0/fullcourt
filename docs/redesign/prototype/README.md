# The Season strip prototype

The static prototype the owner approved on 2026-12-07, kept as the reference for the redesign
port ([ADR 0017](../../adr/0017-the-season-strip-redesign-replaces-earlier-ui-rules.md),
[build plan](../PR_PLAN.md)). It is plain HTML, CSS and browser scripts with no build step. It is
not app code: ESLint and Tailwind skip this folder.

It shows the design, the copy and the behaviour. It is not the source of the real figures. Its
schedule, League and Shot value numbers are sample data, labelled on screen. The port takes real
figures from the app's data and API, and article, About and privacy copy from the real pages.

## Run it

From the repo root:

```
python3 docs/redesign/prototype/tools/build_prototype_data.py
python3 docs/redesign/prototype/qa/serve.py 8790
```

Then open http://127.0.0.1:8790/b2-strip/. The first command rebuilds the prototype's copies of
real data (Shooting, Find and Officiating, about 15 MB) from `public/data/player-rest.json`,
`src/data/officiating.json` and `public/data/officiating/`. Those copies are git-ignored. Without
them, Shooting, Find and Officiating show no players or games.

## Check it

With the server running, from the repo root:

```
~/.agents/bin/heavy browser -- node docs/redesign/prototype/qa/run.mjs b2-strip
~/.agents/bin/heavy browser -- node docs/redesign/prototype/qa/flows.mjs b2-strip
~/.agents/bin/heavy browser -- node docs/redesign/prototype/qa/sweep.mjs
```

They end with `QA: PASS`, `FLOWS: PASS` and `SWEEP ... 0 bad`. `QA_BASE` points them at another
server. Without the heavy wrapper, run `node` directly.

- `run.mjs` loads every screen at phone and desktop size, light and dark, with rich, thin, empty
  and first-visit data, plus 320 px at 200% text. It checks axe, 44 px targets, console errors,
  overflow and forbidden words (probabilities, picks, odds).
- `flows.mjs` clicks through 222 steps: links, Find, filters, theme, back and forward.
- `sweep.mjs` checks every screen and state for overflow and clipped text at 320 px.

These are the invariants the port turns into Playwright specs.

## Layout

- `b2-strip/`
  - `*.html`: one file per screen.
  - `screens.json`: the 17 screens.
  - `core.js`: shared shell, the strip and helpers.
  - `b2.css`: tokens for both themes.
  - `pages/`, `css/`: per screen.
  - `data/`: sample data and the rebuilt copies.
  - `fonts/`: Geist and Geist Mono, with their licence.
- `data.js`: the shared sample data (`FC`) every screen loads, from the first design round. Each
  block says whether it is real (copied from a published file) or illustrative.
- `qa/`: the checks and a loopback server.
- `tools/build_prototype_data.py`: rebuilds the data copies.
- `CONTRACT.md`, `B2-CONTRACT.md`: the briefs the prototype's builders worked to, kept as a record.
