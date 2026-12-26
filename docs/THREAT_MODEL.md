# Threat model

Read this before you change an API route, a pipeline, a workflow, a credential or anything that stores data. It says what FullCourt exposes, what protects it today and which limits are accepted, so that each change gets the right amount of care. If it disagrees with the code or [DECISIONS.md](DECISIONS.md), they win.

Checked against the code on 2026-12-26 at 9fff41b1.

## What is exposed

- Anyone can open the pages and the read routes under `src/app/api/`. There are no user accounts.
- `/api/cron/update` writes scores and requires `CRON_SECRET`. Vercel calls it hourly from 21:00 to 08:00 UTC.
- The browser holds the Supabase anon key for live scores. That key can only read `games`.
- API routes and pipelines connect with `DATABASE_URL`. Its role can write and bypasses row-level security ([DATABASE.md](DATABASE.md)).
- Scheduled GitHub Actions write to the database and publish data files to the `data-publications` branch, which the live site reads.
- The repository is public.

## What matters most

1. Correct published figures. They must match the scripts that produced them and the tests that pin them.
2. The production database and the credentials that can write to it.
3. The `main` and `data-publications` branches, because both change what the live site shows.
4. Visitor privacy: no sign-in, no cookies, and only the outside services that the privacy notice names.

## What can go wrong, and what stops it

| What could happen | What stops it today | Where |
| --- | --- | --- |
| A database error shows SQL or connection details | Only `PublicApiError` messages pass through in production | `src/lib/api-errors.ts` |
| A stranger triggers score writes | A bearer secret compared in constant time; the route answers 503 when no secret is set | `src/app/api/cron/update/route.ts` |
| A stale or mismatched feed entry overwrites a game | A final is never downgraded, and the date and both teams must match the stored game | `src/lib/game-status-write.ts` |
| The public anon key reads other tables | Only the grants: it can `SELECT` from `games` and nothing else. The row-level policies allow public reads, so they would not stop it | `drizzle/0013_limit_anon_reads_to_games.sql`, [DATABASE.md](DATABASE.md) |
| A pipeline run on a laptop writes to production | Only a rule: the scripts fall back to `DATABASE_URL` in `.env.local` or `scripts/.env`, so never run one to check a change | `scripts/daily_update.py` |
| A broken change reaches the live site | `main` needs an up-to-date, passing `verify`, for administrators too. Merging deploys, so check the preview first | [TESTING_AND_CICD.md](TESTING_AND_CICD.md), [AGENTS.md](../AGENTS.md) |
| A pull request gets write access or secrets | GitHub CI is read-only and has no secrets, and database jobs run only from `main`. Vercel preview builds do hold the Sentry upload token, so build code must never print it or pass it to the browser | `scripts/tests/release-gate.test.mjs`, `next.config.ts` |
| The site shows a corrupt or oversized data file | A fixed source address, no redirects, a size limit, a manifest schema and a SHA-256 check | `src/lib/daily-publication-server.ts` |
| Made-up file hashes in an address trigger outside requests | Unknown hashes share a budget of 20 reads a minute per instance | `src/lib/daily-publication-server.ts` |
| A failed or older collection replaces a good one | Validation and continuity checks keep the previous files; the push is never forced and never goes to `main` | `scripts/publish_daily_publications.py` |
| A vulnerable or silently changed dependency ships | `pnpm audit --prod` in the gate, for npm production packages only, and actions pinned to commits | `scripts/check.sh`, `scripts/tests/release-gate.test.mjs` |
| An error report tells Sentry more about a visitor than the privacy page says | The settings name what may be sent. The type check fails if an SDK update drops one of them or adds a key to `dataCollection`. Two tests start the real SDK, list which of its parts run and read what it would send (D-199) | `src/lib/sentry-options.ts`, `src/lib/__tests__/sentry-report-server.test.ts`, `src/lib/__tests__/sentry-report-browser.test.ts` |
| Source maps reach the public site | A Vercel build fails if any remain after the upload to Sentry | `next.config.ts` |
| Tooling rewrites the live schema | Claude Code is denied `drizzle-kit push` and `generate`; the owner applies SQL by hand | `.claude/settings.json`, [AGENTS.md](../AGENTS.md) |
| A saved source address carries a Google API key into the repository | A test rejects one in the `source.json` and `sources.json` files under `docs/research/` | `scripts/tests/source-metadata-secrets.test.mjs` |

## Already decided

Do not report these as new findings or fix them in passing.

- The CSP allows inline scripts and styles because the app shows no HTML written by users ([next.config.ts](../next.config.ts), comment at the top).
- If a production database connection would not check the server's certificate, the app logs an error and still connects. If that log line appears, ask the owner to set `DATABASE_SSL_CA` ([DECISIONS.md](DECISIONS.md), D-198).
- A browser tab left open since yesterday can still load yesterday's data file by its hash, although the manifest that lists the current files has moved on (D-198).
- Python packages get no scheduled Dependabot updates; security advisories still open pull requests (D-198).
- The required audit covers production dependencies only (D-47). The full audit runs weekly and is advisory ([TESTING_AND_CICD.md](TESTING_AND_CICD.md)).
- Live scores stay on Supabase Realtime from the browser (D-196).
- Load tests against the live site, and findings that need a compromised Vercel, Supabase or GitHub account, are out of scope ([SECURITY.md](../SECURITY.md)).

## How much care a change needs

Ordinary care is enough for layout, theme and tests that run on fixtures. Copy about figures follows the claim rules in [AGENTS.md](../AGENTS.md). A new cookie, browser storage, tracker or outside service must update the privacy notice in the same pull request (D-74).

Ask the owner first about:

- any schema change: hand over the SQL and do not apply it ([AGENTS.md](../AGENTS.md));
- the fatigue coefficients in `src/lib/fatigue.ts` ([AGENTS.md](../AGENTS.md));
- publishing or removing a route, which is a deliberate product act ([agent-notes.md](agent-notes.md));
- correcting or backfilling production history (D-131).
