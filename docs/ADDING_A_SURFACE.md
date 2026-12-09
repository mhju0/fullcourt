# Adding a surface

Start from the closest screen in the approved [Season strip prototype](redesign/prototype/README.md), the [frontend guide](FRONTEND.md) and [ADR 0017](adr/0017-the-season-strip-redesign-replaces-earlier-ui-rules.md).

## 1. Give the route one question

Put a single `h1` with its answer in the shared main wrapper. A lookup screen can state the task until a selection is made. Reuse `.fc-lede` and the shared gutter from the root layout. Render the answer on the server when the data is available there. If it needs a client fetch, give the pending or unavailable state its own useful heading and keep the page usable.

Use the app's existing screen components under [`src/components`](../src/components). Add a one-sentence interpretation before each comparison and put the method one link away. Keep interval details in native `details.fc-more` when the reader can understand the comparison before opening them.

## 2. Reuse the data and chart contracts

| For | Use |
| --- | --- |
| Night, recent workload or season | The shared strips and date helpers. Assign one mark to each time unit, with text or shape alongside color. |
| An aggregate rate comparison | `OfBars(rows, unit, reference)` or the existing comparison component. Label the baseline, use the same scale across comparable rows, and include the denominator. |
| Inspectable numbers or compact methodology | A semantic table in a named `.fc-stbl` scroll region, with captions or headings and consistent insets. |
| A warning, limit or next link | `.fc-caveat`, `.fc-link-row` or `MessageCard` for a failure requiring recovery. |
| A missing measurement | “—”, `data-fc-missing` and “Not measured”. |
| A rate, signed value or stored date | `data-fc-rate` and `data-fc-n`, `of100`, `signedNumber` and `formatEasternDateKey`, as appropriate. |

Put reusable logic in [`src/lib`](../src/lib). Reuse the published game and called-side predicates. A rate is read against the relevant venue or source baseline. Any per-official figure sits beside the chance baseline. The public interface answers what the record shows and omits picks, win probabilities, odds and single-game marks for the outcome of the rested side.

Read published sources through their existing interfaces. Keep stable ids and shareable filters in the query where the screen supports them. Return `{ data, error }` from an API route through the shared helper. Match pending, empty, stale and error states to the actual source condition.

## 3. Register the page and its old addresses

- Add the route to [the canonical fixture](../e2e/fixtures/routes.ts), the sitemap where it is public, and the right tab, Find entry or methods index in [`shell-nav.ts`](../src/lib/shell-nav.ts) and the article registry as applicable.
- Add an explicit answer-line entry to `NO_PAGE_HEADER` in [the page contract](../src/app/__tests__/page-contract.test.ts). The browser suite verifies the actual heading at phone width.
- For a renamed URL, put a temporary redirect in [`next.config.ts`](../next.config.ts) and a matching `REDIRECTS` entry in the fixture. Include any section fragment. Repoint active links and run [`redirects.spec.ts`](../e2e/redirects.spec.ts) to verify the original query reaches the new address.

## 4. Verify the rendered flow

Check how a reader gets there, changes a selection, opens related evidence, shares the URL and returns with browser history. Use large text and both themes. At 320 px with 200% text let control groups wrap, keep a season label together with `.fc-nb` and limit sideways scrolling to a named table or strip. Check focus, keyboard interaction, 44 px targets and reduced motion.

Run the changed screen's end-to-end spec with the shared shell, answer-first, accessibility, layout and truths checks. The latter walk the canonical fixture. Use `scripts/check.sh --fast` for iteration and the full `scripts/check.sh` for the branch. The release smoke walks the fixture as well. See [Testing and CI/CD](TESTING_AND_CICD.md) for the separate populated-database browser check.
