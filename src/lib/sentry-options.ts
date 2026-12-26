import type * as Sentry from "@sentry/nextjs";

/**
 * Shared Sentry settings. A report says what the privacy page promises: the error, the page
 * address and the browser. It is sent only when something fails, with no tracing, no session
 * replay and no visit counts.
 * With no DSN in the environment (CI, an unconfigured clone) the SDK stays off.
 *
 * The two `satisfies` checks fail the build when an SDK update drops an option used here or adds a
 * key to `dataCollection`. Sentry 11 dropped `sendDefaultPii`, and the setting then did nothing.
 * The sentry-report tests fail when another part of the SDK starts to run.
 */
export const SENTRY_OPTIONS = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN) && process.env.NODE_ENV === "production",
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV ?? "local",
  tracesSampleRate: 0,
  // A count of dropped reports, sent when a tab closes.
  sendClientReports: false,
  // The clicks, pages and requests that came before the error.
  maxBreadcrumbs: 0,
  // Sentry's server looks up a city from the connection even when told not to keep the address.
  // It skips that when the report already has a location, and an empty one counts.
  initialScope: { user: { geo: {} } },
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: { allow: ["user-agent"] }, response: false },
    httpBodies: [],
    urlQueryParams: true, // Part of the page address.
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    frameContextLines: 5,
  } satisfies Sentry.ExhaustiveDataCollection,
} satisfies Parameters<typeof Sentry.init>[0];
