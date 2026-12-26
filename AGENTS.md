# FullCourt
NBA rest-advantage analytics (Next.js 16, Postgres/Supabase, Python pipelines). Full rule text: docs/agent-notes.md.
Evidence order: source/tests, Git, docs/DECISIONS.md, docs/ROADMAP.md, historical Claude material. Log decisions in DECISIONS.md, roadmap changes in ROADMAP.md.

Execution: CLOUD-OK
UI checks in the cloud: headless Playwright against a dev server inside the VM, or the PR preview URL; never the owner's Chrome.

## Layout
- `src/` app, `src/lib/` helpers (db/schema.ts, fatigue.ts, queries.ts, api-route.ts); `e2e/` Playwright specs
- `scripts/` pipelines, checks, tests; `ml/` fatigue modeling; `drizzle/` manual SQL records
- `docs/` (start at docs/README.md), `docs/adr/` decisions; `.local/` gitignored scratch, worktrees, archive
- `fatigue-shooting-qa/` is a nested worktree: never touch it

## Commands
- `pnpm install --frozen-lockfile`, `pnpm dev`, `pnpm build`, `pnpm start` (root; Node 24, Python 3.11 in CI; add deps with `pnpm add -w`)
- `pnpm lint`, `pnpm typecheck`, `pnpm test:run` (~20s), `pnpm docs:check`
- e2e: `pnpm test:e2e` (own server, needs populated DB; PLAYWRIGHT_PORT / PLAYWRIGHT_BASE_URL). CI runs only `playwright.smoke.config.ts`.

## Verify
`scripts/check.sh` (full) and `scripts/check.sh --fast` (lint, typecheck, unit tests; no build, browser, network); ends with `GATE: PASS`. Paste the last lines.
Browser/e2e checks: headless Playwright via `~/.agents/bin/heavy browser -- <cmd>`.
Budget: while working run typecheck, ESLint on changed files, covering Vitest files; full `pnpm test:run` once before commit. Run only the e2e specs covering the change, one reused `pnpm build && pnpm start` server; stop it afterward. Full e2e, `audit:alignment`, site-wide sweeps only on request or pre-release. Search inside the repo only.
Before you commit a change to what the site does or shows, follow `.claude/skills/verify/SKILL.md`: use the built site with fixture data and try to break it.

## Gotchas
- Keep everything inside this folder; never create folders in the parent Projects dir. Never `git clean -x`/`-X` (deletes ignored archive).
- Merging to `main` deploys to Vercel production; verify the PR preview first.
- Read `docs/THREAT_MODEL.md` before you change an API route, a pipeline, a workflow, a credential or stored data.
- DB: `src/lib/db/schema.ts` is deliberately incomplete (raw SQL for shot_grid, shot_value_surface). Never run drizzle-kit push/generate; hand the owner SQL for the Supabase editor, never apply it.
- `src/lib/fatigue.ts` coefficients are ratified: change only on explicit owner decision; read ADR 0006 before any refit; use the 3-step harness (export, prepare, fit), never a DB recompute.
- Dates: America/New_York via formatEasternDateKey(); published games via publishableGames(); never hand-write those predicates.
- Headline counts isCalledSide() games and reads rates against the venue baseline, never 50%. Retired rest-vs-home-court claims stay retired.
- Rest advantage is the metric; keep its identifiers when rebranding. Don't hand-edit generated artifacts (src/data, public/data, model-facts).
- Use shared helpers (nba-season.ts, signedNumber(), MessageCard/errMsg); API routes return `{ data, error }` via api-route.ts.
- Officiating route publishing is a product act; quote per-official figures only beside the chance baseline.
- Light and dark are available on every page (ADR 0017). The theme follows the device until changed in the footer. Tokens live in `src/app/shell.css`. Read docs/FRONTEND.md before theme changes.
- Python: `logging`, stdlib `urllib`, no `httpx`; run pipelines from repo root.
- Releases: bump package.json, dated CHANGELOG.md entry, immutable tag + GitHub release; never move published tags.
- Memory: read `.memory/README.md` at session start; update `.memory/handoff.md` before ending; durable rules go here.
- UI/copy/a11y/mobile/comments work: read `anti-slop/antislop.md` first (skill list in docs/agent-notes.md).
- End every task with the Korean final report: 변경 파일 / 영향 범위 / 확인한 것 / 주의 사항 (format in docs/agent-notes.md).

## Docs
docs/README.md, docs/ADDING_A_SURFACE.md, docs/UIUX_CHECKLIST.md, docs/GLOSSARY.md, docs/agent-notes.md; issue tracker rules in `docs/agents/` (local).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
