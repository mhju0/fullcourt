import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { THEME_COLORS } from "@/lib/theme";

/**
 * The 2.0 tokens (ADR 0017's table) in both themes, and the contrast each one is used at.
 * shell.css holds them; a change that drifts from the ADR or dips under a bar fails here.
 */

const css = readFileSync(join(__dirname, "../../app/shell.css"), "utf8");

/** The custom properties of every top-level block whose selector is exactly `selector`. */
function block(selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (let start = css.indexOf(`\n${selector} {`); start >= 0; start = css.indexOf(`\n${selector} {`, start + 1)) {
    const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
    for (const m of body.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim().toLowerCase();
  }
  if (!Object.keys(out).length) throw new Error(`no ${selector} block in shell.css`);
  return out;
}

/** Follows var(--x) through the theme's own values and the light ones it inherits. */
function resolved(theme: Record<string, string>): Record<string, string> {
  const all = { ...light0, ...theme };
  const get = (v: string): string => {
    const m = v.match(/^var\((--[a-z0-9-]+)\)$/);
    return m ? get(all[m[1]]) : v;
  };
  return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, get(v)]));
}
const light0 = block(":root");
const light = resolved(light0);
const dark = resolved(block(':root[data-theme="dark"]'));

const ADR_0017: Record<string, [string, string]> = {
  "--bg": ["#ffffff", "#0c1210"],
  "--surface": ["#ffffff", "#131a17"],
  "--sunk": ["#f2f4f1", "#080c0a"],
  "--ink": ["#121815", "#e4ebe4"],
  "--ink-2": ["#4a554f", "#9daaa2"],
  "--rule": ["#dde2dc", "#26302b"],
  "--rule-strong": ["#77837b", "#6c7a72"],
  "--rest": ["#007a78", "#22b3a1"],
  "--tired": ["#bc3a12", "#f06a3c"],
  "--rest-soft": ["#dcefec", "#10302c"],
  "--focus": ["#007a78", "#6fe0d0"],
};

function luminance(hex: string): number {
  const chan = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(1) + 0.7152 * chan(3) + 0.0722 * chan(5);
}

function contrast(fg: string, bg: string): number {
  const [a, b] = [luminance(fg), luminance(bg)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe("2.0 tokens", () => {
  it("match ADR 0017's table in both themes", () => {
    for (const [name, [l, d]] of Object.entries(ADR_0017)) {
      expect(light[name], `${name} light`).toBe(l);
      expect(dark[name], `${name} dark`).toBe(d);
    }
  });

  it("give the browser chrome each theme's page colour", () => {
    expect(THEME_COLORS.light).toBe(light["--bg"]);
    expect(THEME_COLORS.dark).toBe(dark["--bg"]);
  });

  for (const [theme, t] of [["light", light], ["dark", dark]] as const) {
    const grounds = { bg: t["--bg"], surface: t["--surface"], sunk: t["--sunk"] };

    it(`keep text at AA (4.5:1) on every ground, ${theme}`, () => {
      for (const name of ["--ink", "--ink-2"]) {
        for (const [ground, bg] of Object.entries(grounds)) {
          expect(contrast(t[name], bg), `${name} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      // The called team's name is set in teal.
      expect(contrast(t["--rest"], t["--bg"]), "--rest text").toBeGreaterThanOrEqual(4.5);
      expect(contrast(t["--ink"], t["--rest-soft"]), "--ink on --rest-soft").toBeGreaterThanOrEqual(4.5);
    });

    it(`keep marks, control borders and focus at the 3:1 graphics bar, ${theme}`, () => {
      for (const name of ["--rest", "--tired", "--rule-strong", "--focus"]) {
        for (const [ground, bg] of Object.entries(grounds)) {
          expect(contrast(t[name], bg), `${name} on ${ground}`).toBeGreaterThanOrEqual(3);
        }
      }
    });
  }
});

describe("the older screens in the dark theme", () => {
  // Until their redesign PRs, the pre-2.0 screens read --term-* slots; shell.css points them at
  // dark values. Their text must stay readable on the dark grounds they now sit on.
  const grounds = ["--bg", "--surface"].map((n) => dark[n]).concat(dark["--term-surface-2"]);

  it("keep their text slots at AA", () => {
    for (const name of [
      "--term-text-muted",
      "--term-text-dim",
      "--term-red-text",
      "--term-blue-text",
      "--term-better-text",
      "--term-worse-text",
      "--term-caution-text",
      "--term-accent",
    ]) {
      for (const bg of grounds) {
        expect(contrast(dark[name], bg), `${name} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
