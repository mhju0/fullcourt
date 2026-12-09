"use client"

import { useEffect, useState } from "react"

import { isTheme, resolveTheme, type Theme, THEME_COLORS, THEME_STORAGE_KEY } from "@/lib/theme"

function readStored(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY)
    return isTheme(value) ? value : null
  } catch {
    return null
  }
}

function apply(theme: Theme, pinned: boolean) {
  const root = document.documentElement
  root.setAttribute("data-theme", theme)
  if (pinned) root.setAttribute("data-theme-choice", theme)
  else root.removeAttribute("data-theme-choice")
  // Following the device, the server's media pair is already right. A pinned theme overrides it,
  // so each tag keeps its media query aside and shows the pinned colour.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const media = meta.getAttribute("media") ?? meta.dataset.media
    if (media) meta.dataset.media = media
    if (pinned) {
      meta.content = THEME_COLORS[theme]
      meta.removeAttribute("media")
    } else if (media) {
      meta.content = THEME_COLORS[media.includes("dark") ? "dark" : "light"]
      meta.setAttribute("media", media)
    }
  }
}

/**
 * The footer's theme switch (O4). The page follows the device until the reader picks a theme;
 * the pick is kept on this device, and "Match device" hands control back.
 */
export function ThemeToggle() {
  // Unknown until mounted: the server cannot see the device or the stored pick.
  const [state, setState] = useState<{ theme: Theme; pinned: boolean } | null>(null)

  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)")
    const sync = () => {
      const stored = readStored()
      const theme = resolveTheme(stored, media.matches)
      apply(theme, stored !== null)
      setState({ theme, pinned: stored !== null })
    }
    sync()
    media.addEventListener("change", sync)
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) sync()
    }
    window.addEventListener("storage", onStorage)
    return () => {
      media.removeEventListener("change", sync)
      window.removeEventListener("storage", onStorage)
    }
  }, [])

  if (!state) return <span className="fc-theme-slot" />

  const next: Theme = state.theme === "dark" ? "light" : "dark"
  const pick = (theme: Theme | null) => {
    try {
      if (theme) localStorage.setItem(THEME_STORAGE_KEY, theme)
      else localStorage.removeItem(THEME_STORAGE_KEY)
    } catch {
      // Storage blocked: the switch still applies to this page view.
    }
    const resolved = resolveTheme(theme, matchMedia("(prefers-color-scheme: dark)").matches)
    apply(resolved, theme !== null)
    setState({ theme: resolved, pinned: theme !== null })
  }

  return (
    <span className="fc-theme-slot">
      <button type="button" className="fc-link-btn" onClick={() => pick(next)}>
        {next === "dark" ? "Dark theme" : "Light theme"}
      </button>
      {state.pinned ? (
        <button type="button" className="fc-link-btn" onClick={() => pick(null)}>
          Match device
        </button>
      ) : null}
    </span>
  )
}
