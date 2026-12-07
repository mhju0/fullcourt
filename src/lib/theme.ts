/**
 * Light and dark themes (ADR 0017, owner decision O4): the theme follows the device, and a toggle
 * in the footer can pin either one on this device.
 *
 * The chosen theme is written to `<html data-theme>` by THEME_SCRIPT, an inline script in the
 * document head, so the first paint already has it. `data-theme-choice` is present only when the
 * reader pinned a theme; without it the page keeps following the device.
 */

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "fc-theme";

/** The browser chrome colour per theme: each theme's --bg. */
export const THEME_COLORS: Readonly<Record<Theme, string>> = { light: "#ffffff", dark: "#0c1210" };

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/** The theme to show: the pinned one, else the device's. */
export function resolveTheme(stored: unknown, deviceDark: boolean): Theme {
  if (isTheme(stored)) return stored;
  return deviceDark ? "dark" : "light";
}

/** Runs before first paint. Kept to ES5 and wrapped in try, since storage can be blocked. */
export const THEME_SCRIPT = `(function(){var d=document.documentElement,s=null,k=${JSON.stringify(THEME_STORAGE_KEY)};try{s=localStorage.getItem(k)}catch(e){}var p=s==="light"||s==="dark";var t=p?s:(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");d.setAttribute("data-theme",t);if(p)d.setAttribute("data-theme-choice",s);else d.removeAttribute("data-theme-choice")})()`;
