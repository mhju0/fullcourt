# Prototype build contract (Phase 2) — the same for all three directions

Read `BRIEF.md` (product, audience, voice, taste, your direction) and `INVENTORY.md` first. Then read `data.js`, the only data source.

## Files

Write only inside your own folder `docs/redesign/prototype/<dir>/`, where `<dir>` is `tug`, `strip` or `sheet`. Do not edit `data.js`, the other folders or anything outside `docs/redesign/prototype/`. Use plain HTML, CSS and JS: no build step, no CDN, no web fonts from the network. Use system font stacks, or a font file already on disk under `src/app/fonts/` copied into your folder. Use inline SVG for icons.

One route per screen. These exact file names are required by the gallery and QA:

| File | Screen | Key params |
|---|---|---|
| `index.html` | **Tonight** (home) | `date` optional |
| `game.html` | **Game** | `id` (a game id from the slate or last night; default the first slate game) |
| `team.html` | **Team** | `team` (abbr, default `DEN`) |
| `league.html` | **League**: schedule ranking + season so far | |
| `evidence.html` | **Does rest matter?** | |
| `studies.html` | **More studies** hub (5 studies; only Shooting is built, the other four link to a calm "coming in the next round" panel) | |
| `shooting.html` | **Shooting by rest** | `q` player search |

Every page loads `../data.js` with a relative script tag before your own JS. Every page honours these params and keeps them when linking between screens:
- `?theme=light|dark`, default light. Both themes are designed: dark is not inverted light, and it uses its own surface steps and hue adjustments.
- `?state=rich|thin|empty|first`, via `FC.state()`.
- `?visit=first`, which shows the first-visit explainer.

Every page shows a small persistent "Sample data" label, quiet but visible.

## Product truths (non-negotiable)

- **Never show a win probability, odds or a pick.** The rest gap is a score difference.
- **Who's more rested** comes from `restAdvantage.advantageTeam`. Gap words use `FC.gapSize()`: About even / A bit more rested / Clearly more rested / Much more rested.
- **History** is shown only for the called case (`FC.isCalledSide`: rested team at home, not neutral). It is always read against home court: "Home teams this much more rested won 65 of 100. Any home team wins 60." Take the numbers from `state.evidence`.
  - For a rested visitor, say plainly that rested visitors still usually lose (42 of 100), though they do better than visitors overall (40).
  - For a neutral site, say there's no home court, so no history line.
- **Missing values** show "—" and "Not measured", never 0 and never EVEN. `restAdvantage === null` with `cupSchedulePending` reads "Rest gap coming once the Cup schedule is set".
- **Projected games** (`projectedFatigue`) carry a quiet "Projected from the schedule" tag.
- **Tip time:** if `tipOffEt` is null, show the date only.
- **Game phase:** use `FC.phase(game, state.now)`. LIVE means estimated from tip time and has no live score.
- **Season openers** (`daysRest === null`) read "First game of the season" in place of days rest.
- **Shooting:** difference = rested − no rest, in eFG points. Below 50 shots in either group is greyed and labelled "small sample". A null difference shows "—" with the thin note.
- **No causal claims.** Use the caveat lines in `data.js`.
- **Labels must match the data.** Every block in `data.js` has `source`. Real numbers can be stated plainly, but illustrative blocks (slates, team season, league ranking, season so far) stay in sample-data framing: never wrap them in claims like "41 seasons show".

## Voice

The plain bar from BRIEF.md applies. The first screen never uses: fatigue score, differential, RA, venue baseline, eFG, xPPS, L2M, model. Those words can appear one tap deep, explained. Copy is short, warm and active. A sentence comes before every chart or table.

## Must-haves on every screen

1. **Answer first.** The #1 answer is visible on load at 390×844 with no scrolling. On Tonight that's the night in one line, plus the first game's answer.
2. **Depth one tap away.** Every game links to Game, every team to Team, and every history line to Does rest matter?
3. **States feel complete, not broken:**
   - `thin`: Cup TBD, a missing pair, no tip time, shooting all "—", no shot model
   - `empty`: Christmas Eve; next games Dec 25; last night's results
   - `first`: opening night
   - `?visit=first`: the explainer
4. **Phone 390 and desktop 1280 both designed.** No horizontal page overflow at 320 px with 200% text (`html{font-size:200%}` equivalent). Content may reflow; nothing may be clipped.
5. **Tap targets** at least 44×44 CSS px.
6. **Contrast:** AA, 4.5:1 for text and 3:1 for UI and graphics, in both themes. Never rely on colour alone; pair it with a word, position or shape.
7. **Keyboard and screen reader:**
   - landmarks, one h1, a skip link, a visible focus ring
   - sheets and dialogs trap focus, close on Esc and return focus
   - every visual (tug line, strip, chart) has a text equivalent or `aria-label` that states the answer
8. **Motion:** only to explain. Every animation is disabled or reduced under `prefers-reduced-motion: reduce`.
9. **Zero console errors.** No network requests other than your own files and `../data.js`.

## SwiftUI note

Not needed; this is a web product.

## Hand-back

Report in this format:
- the files written
- the signature interaction and where it is
- each must-have with how you met it
- known gaps

Keep it under 400 words.

---

## Round 2 addendum (after the critique, binding for all three)

1. **The night line counts only what matters.** Use `FC.nightCounts(slate)`. Pattern: "2 big rest gaps tonight with the rested team at home: the case where rest has shown up." If `clearVisitorRested > 0`, add a second, quieter line: "1 more where the rested team is visiting." If `pending > 0`: "N games are waiting on the Cup schedule." Never lead with a count that mixes home and visitor gaps.
2. **Rested visitors are never styled like a call.** Only `FC.isCalledSide` games get the rested accent on the team name and a filled mark. Rested visitors get an ink headline, a hollow mark, and body-size text: "Rested visitors won 42 of 100. Visitors overall win 40." Neutral site gets "No home court, so history doesn't apply here."
3. **Order.** Called games come first, largest gap first. Then rested visitors, then about-even games, then not measured, then Cup pending. Pending and about-even games may collapse to one line each.
4. **The yardstick sits on the card for called games.** One line, one tap to Evidence: "Home teams this rested won 65 of 100. Any home team wins 60." On Game it comes **before** the factor detail.
5. **Results are not a scorecard.** Last-night finals show the score. If you mention rest outcomes, aggregate them with the caveat: "More-rested home teams won 1 of 2 last night. One night proves nothing." No per-game check or cross icons for "rested side won or lost".
6. **Charts of rates are zero-based** (0–100), or the axis break is labelled. The count under each figure is that figure's own n (65 of 100 → 3,899 games).
7. **No causal verbs:** helps, hurts, costs, wears down, changes nothing. Say "went with", "won", "shot", "finished". Shooting: "With 2+ days off, these players shot better or worse than on no rest." A difference within ±0.5 eFG points is "about the same", not better or worse.
8. **Distinct visual languages.** The three must not converge in dark mode, palette or type:
   - **A Tug:** Geist sans. Cool. Rested blue and tired amber. Dark mode is a blue-black night.
   - **B Season strip:** an instrument look. Tabular and mono numerals (`ui-monospace` stack for figures), a sans for words. A teal and orange-red family, validated colour-blind safe. Dark mode is a near-black green-graphite with luminous marks.
   - **C Daily sheet:** a serif headline on warm paper. Navy for rested and burnt orange for tired. Dark mode is a warm charcoal "night edition", with no blue-black.
   - Validate each pair with the dataviz skill's checker in both themes.
