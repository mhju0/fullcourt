import { createRequire } from "node:module";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

// The browser half of sentry-report-server.test.ts: the real browser SDK, started by the real
// instrumentation-client.ts, with the parts of a browser it reads and a recorder in place of fetch.

// Tests run in Node, where the package resolves to its server build. The browser build is beside it.
vi.mock("@sentry/nextjs", () => {
  const require = createRequire(import.meta.url);
  return require(path.join(path.dirname(require.resolve("@sentry/nextjs")), "index.client.js"));
});

const PAGE = "https://fullcourt.fyi/teams?team=BOS";
const PREVIOUS_PAGE = "https://example.com/previous-page";
const BROWSER = "TestBrowser/1.0";
const LANGUAGE = "xx-TEST";

const sent: string[] = [];
let sentry: typeof import("@sentry/nextjs");

beforeAll(async () => {
  const listeners = { addEventListener: () => {}, removeEventListener: () => {} };
  for (const [name, value] of Object.entries(listeners)) vi.stubGlobal(name, value);
  vi.stubGlobal("document", {
    ...listeners,
    getElementById: () => null,
    location: new URL(PAGE),
    querySelector: () => null,
    querySelectorAll: () => [],
    referrer: PREVIOUS_PAGE,
    visibilityState: "visible",
  });
  vi.stubGlobal("location", new URL(PAGE));
  vi.stubGlobal("navigator", { userAgent: BROWSER, language: LANGUAGE });
  vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
    sent.push(init.body);
    return new Response("{}");
  });
  // The SDK counts visits only when it knows the release, as it does on Vercel.
  vi.stubGlobal("SENTRY_RELEASE", { id: "test" });
  vi.stubGlobal("__SENTRY_TRACING__", false); // As next.config.ts sets it in every build.
  vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://public@sentry.invalid/1");
  vi.stubEnv("NODE_ENV", "production");

  sentry = await import("@sentry/nextjs");
  await import("../../instrumentation-client");
});

beforeEach(() => sentry.flush(2000));

afterAll(async () => {
  await sentry.close(1000);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("sends nothing for a visit in which nothing fails", () => {
  expect(sent).toEqual([]);
});

it("reports a failure with the page address and browser, and nothing else about the visitor", async () => {
  sentry.addBreadcrumb({ message: "an earlier click" });
  sentry.captureException(new Error("page failed"));
  await sentry.flush(2000);

  expect(sent).toHaveLength(1);
  const [, item, event] = sent[0].trim().split("\n").map((line) => JSON.parse(line));
  expect(item.type).toBe("event");
  expect(event.exception.values[0].value).toBe("page failed");
  expect(event.request.url).toBe(PAGE);
  expect(event.request.headers["User-Agent"]).toBe(BROWSER);
  expect(sent[0]).not.toContain(PREVIOUS_PAGE);
  expect(sent[0]).not.toContain(LANGUAGE);
  expect(event.breadcrumbs).toBeUndefined();
  // Language and time zone.
  expect(event.contexts.culture).toBeUndefined();
  expect(event.sdk.settings.infer_ip).toBe("never");
  // Sentry's server looks up a city unless the report already has a location; an empty one counts.
  expect(event.user).toEqual({ geo: {} });
  // Every part of the SDK that runs. After an update, read what a new one sends before adding it.
  expect(new Set(event.sdk.integrations)).toEqual(new Set([
    "EventFilters", "FunctionToString", "ConversationId", "BrowserApiErrors", "Breadcrumbs", "Console",
    "GlobalHandlers", "LinkedErrors", "Dedupe", "HttpContext", "NextjsClientStackFrameNormalization",
  ]));
});
