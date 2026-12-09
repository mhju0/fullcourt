"use client"

import { useEffect, useRef } from "react"

/**
 * Scrolls to the address's hash once its target has rendered. League's and History's sections
 * arrive after their data, so the browser's own jump on load lands short of them.
 */
export function useHashTarget(ready: boolean, key: string) {
  const done = useRef<string | null>(null)
  useEffect(() => {
    if (!ready) return
    const hash = window.location.hash.slice(1)
    if (!hash || done.current === `${key}#${hash}`) return
    const el = document.getElementById(hash)
    if (!el) return
    done.current = `${key}#${hash}`
    el.scrollIntoView({ block: "start" })
    if (el.tabIndex >= 0 || el.hasAttribute("tabindex")) el.focus({ preventScroll: true })
  }, [ready, key])
}
