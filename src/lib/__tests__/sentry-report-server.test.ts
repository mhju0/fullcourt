import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

// The real server SDK, started by the real instrumentation.ts, reporting to a stand-in for Sentry.
// The privacy page says what a report carries. An option the SDK ignores would break that promise
// without an error anywhere else, as `sendDefaultPii` did in Sentry 11.

/** Request headers that say something about the visitor, as Vercel passes them on. */
const PRIVATE_HEADERS = {
  cookie: "session=private-cookie",
  "x-forwarded-for": "203.0.113.7",
  "x-vercel-ip-city": "Testville",
  "x-vercel-ip-latitude": "12.3456",
  "x-vercel-ip-timezone": "Test/Zone",
  "x-vercel-ja4-digest": "private-fingerprint",
  "accept-language": "xx-TEST",
  referer: "https://example.com/previous-page",
};
const BROWSER = "TestBrowser/1.0";

const sent: string[] = [];
const servers: ReturnType<typeof createServer>[] = [];

async function serve(listener: RequestListener) {
  const server = createServer(listener);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return (server.address() as AddressInfo).port;
}

let site: string;
let sentry: typeof import("@sentry/nextjs");
let instrumentation: typeof import("../../instrumentation");

beforeAll(async () => {
  const port = await serve((request, response) => {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      sent.push(body);
      response.end("{}");
    });
  });
  vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", `http://public@127.0.0.1:${port}/1`);
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  // The SDK counts requests only when it knows the release, as it does on Vercel.
  vi.stubEnv("SENTRY_RELEASE", "test");
  vi.stubGlobal("__SENTRY_TRACING__", false); // As next.config.ts sets it in every build.
  vi.spyOn(console, "error").mockImplementation(() => {});

  sentry = await import("@sentry/nextjs");
  instrumentation = await import("../../instrumentation");
  instrumentation.register();

  // An API route: it catches its own failure, logs it and answers 500.
  const sitePort = await serve((request, response) => {
    if (request.url?.startsWith("/api/broken")) {
      console.error("[api/broken]", new Error("read failed"));
      response.statusCode = 500;
    }
    response.end("{}");
  });
  site = `http://127.0.0.1:${sitePort}`;
});

beforeEach(() => {
  sent.length = 0;
});

afterAll(async () => {
  await sentry.close(1000);
  servers.forEach((server) => server.close());
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** Every item the SDK sent since the test began, by type. */
async function reports() {
  await sentry.flush(2000);
  return sent.flatMap((envelope) => {
    const lines = envelope.trim().split("\n").slice(1).map((line) => JSON.parse(line));
    return lines.filter((_, i) => i % 2 === 0).map(({ type }, i) => ({ type, body: lines[i * 2 + 1] }));
  });
}

function expectNothingPrivate() {
  for (const value of Object.values(PRIVATE_HEADERS)) expect(sent.join("\n")).not.toContain(value);
}

it("sends nothing for a request that works", async () => {
  await fetch(`${site}/api/fine`, { headers: { "user-agent": BROWSER, ...PRIVATE_HEADERS } });
  expect(await reports()).toEqual([]);
});

it("reports a failed API route with its address and browser, and nothing else about the visitor", async () => {
  await fetch(`${site}/api/broken?date=2026-12-26`, { headers: { "user-agent": BROWSER, ...PRIVATE_HEADERS } });
  const items = await reports();
  expect(items.map(({ type }) => type)).toEqual(["event"]);
  const event = items[0].body;
  expect(event.exception.values[0].value).toBe("read failed");
  expect(event.request.url).toBe(`${site}/api/broken?date=2026-12-26`);
  expect(event.request.headers["user-agent"]).toBe(BROWSER);
  expect(event.request.cookies).toBeUndefined();
  // Sentry's server looks up a city unless the report already has a location; an empty one counts.
  expect(event.user).toEqual({ geo: {} });
  expectNothingPrivate();
  // Every part of the SDK that runs. After an update, read what a new one sends before adding it.
  expect(new Set(event.sdk.integrations)).toEqual(new Set([
    "EventFilters", "FunctionToString", "LinkedErrors", "Dedupe", "RequestData", "NodeSystemError",
    "ConversationId", "Console", "NodeFetch", "OnUncaughtException", "OnUnhandledRejection",
    "ContextLines", "LocalVariablesAsync", "AwsLambdaWeb", "Context", "ChildProcess", "WorkerThreads",
    "Modules", "Express", "Fastify", "Hapi", "Hono", "Koa", "Nitro", "McpServer", "ORPC", "Http",
    "NextjsUseCache", "CaptureConsole",
  ]));
});

it("reports a page that fails to render the same way", async () => {
  await instrumentation.onRequestError(
    new Error("render failed"),
    { path: "/teams?team=BOS", method: "GET", headers: { host: "fullcourt.fyi", "user-agent": BROWSER, ...PRIVATE_HEADERS } },
    { routerKind: "App Router", routePath: "/teams", routeType: "render" },
  );
  const items = await reports();
  expect(items.map(({ type }) => type)).toEqual(["event"]);
  const event = items[0].body;
  expect(event.exception.values[0].value).toBe("render failed");
  expect(event.request.headers["user-agent"]).toBe(BROWSER);
  expect(event.user).toEqual({ geo: {} });
  expectNothingPrivate();
});
