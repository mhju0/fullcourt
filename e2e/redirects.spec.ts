import { expect, test } from "@playwright/test";
import { REDIRECTS } from "./fixtures/routes";

for (const { from, to } of REDIRECTS) {
  test(`${from} redirects to ${to} with its query`, async ({ request, baseURL }) => {
    const source = new URL(from, baseURL);
    source.search = new URLSearchParams([
      ["season", "2025-26"],
      ["date", "2025-12-25"],
      ["team", "BOS"],
      ["game", "22500420"],
      ["source", "old link & café / #"],
      ["source", "second value"],
      ["empty", ""],
    ]).toString();

    const response = await request.get(source.href, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    const location = response.headers().location;
    expect(location).toBeTruthy();

    const target = new URL(location, source);
    const expected = new URL(to, source);
    expect(target.origin).toBe(expected.origin);
    expect(target.pathname).toBe(expected.pathname);
    expect(target.hash).toBe(expected.hash);
    target.searchParams.sort();
    source.searchParams.sort();
    expect([...target.searchParams]).toEqual([...source.searchParams]);
  });
}
