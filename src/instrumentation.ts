import * as Sentry from "@sentry/nextjs";
import { SENTRY_OPTIONS } from "@/lib/sentry-options";

export function register() {
  Sentry.init({
    ...SENTRY_OPTIONS,
    integrations: (defaults) => [
      // Counts server starts.
      ...defaults.filter(({ name }) => name !== "ProcessSession"),
      // Replaces the default of the same name, which also counts every request. The second option
      // is the SDK's own setting for Next.js. The edge build has no such integration.
      ...(process.env.NEXT_RUNTIME === "nodejs"
        ? [Sentry.httpIntegration({ sessions: false, disableIncomingRequestSpans: true })]
        : []),
      // API routes catch their own failures and log them with console.error before answering
      // 500, so nothing is thrown for onRequestError to see. Reporting the log line covers them.
      Sentry.captureConsoleIntegration({ levels: ["error"] }),
    ],
    // Node prints its own process warnings ("(node:7) ExperimentalWarning: …") through
    // console.error at every cold start; they are not request failures.
    ignoreErrors: [/^\(node:\d+\) [A-Za-z]*Warning: /],
  });
}

export const onRequestError = Sentry.captureRequestError;
