import * as Sentry from "@sentry/nextjs";
import { SENTRY_OPTIONS } from "@/lib/sentry-options";

/** Defaults that describe the visitor, not the error: each visit, and the language and time zone. */
const VISITOR_INTEGRATIONS = ["BrowserSession", "CultureContext"];

Sentry.init({
  ...SENTRY_OPTIONS,
  integrations: (defaults) => defaults.filter(({ name }) => !VISITOR_INTEGRATIONS.includes(name)),
});
