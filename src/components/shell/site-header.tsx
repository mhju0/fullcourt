"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"

import { CourtMark } from "@/components/court-mark"
import { FindButton } from "@/components/shell/find"
import { TransitionLink } from "@/components/transition-link"
import { wordmarkLetters } from "@/lib/brand/wordmark-kern"
import { currentTab, SHELL_TABS, type ShellTab } from "@/lib/shell-nav"

function TabItems({ current }: { current: ShellTab | undefined }) {
  return SHELL_TABS.map((tab) => (
    <li key={tab.key}>
      <TransitionLink href={tab.href} aria-current={tab === current ? "page" : undefined}>
        {tab.shortLabel ? (
          <>
            <span className="fc-l-long">{tab.label}</span>
            <span className="fc-l-short">{tab.shortLabel}</span>
          </>
        ) : (
          tab.label
        )}
      </TransitionLink>
    </li>
  ))
}

/**
 * The header on every page: the Split Ink wordmark (D-40), the five tabs, Find, and a menu that
 * replaces the tabs when the width or the text size leaves no room for them (ADR 0017).
 */
export function SiteHeader() {
  const pathname = usePathname() ?? "/"
  const current = currentTab(pathname)
  const menu = useRef<HTMLDetailsElement>(null)

  // Navigation here does not reload the page, so the open menu has to close itself.
  useEffect(() => {
    if (menu.current) menu.current.open = false
  }, [pathname])

  // A <details> menu stays open until its summary is pressed again; close it on Escape (focus
  // back on the summary) and on a press anywhere outside it, as a menu is expected to.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = menu.current
      if (event.key !== "Escape" || !el?.open) return
      el.open = false
      el.querySelector("summary")?.focus()
    }
    const onPointer = (event: PointerEvent) => {
      const el = menu.current
      if (el?.open && !el.contains(event.target as Node)) el.open = false
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onPointer)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", onPointer)
    }
  }, [])

  return (
    <header className="fc-top">
      <div className="fc-wrap fc-top-in">
        <TransitionLink href="/" className="fc-brand" aria-label="FullCourt home">
          {/* SVG fills cannot follow a token scope, so both sanctioned cuts render and the theme shows one. */}
          <span className="fc-mark fc-mark-light" aria-hidden="true">
            <CourtMark size={28} tone="light" />
          </span>
          <span className="fc-mark fc-mark-dark" aria-hidden="true">
            <CourtMark size={28} tone="dark" />
          </span>
          <span className="fc-wordmark" aria-hidden="true">
            {wordmarkLetters().map((letter, i) => (
              <span
                key={i}
                className={letter.accent ? "fc-wordmark-accent" : undefined}
                style={letter.kernEm === 0 ? undefined : { marginLeft: `${letter.kernEm}em` }}
              >
                {letter.char}
              </span>
            ))}
          </span>
        </TransitionLink>
        <nav className="fc-tabs" aria-label="Main">
          <ul className="fc-seg">
            <TabItems current={current} />
          </ul>
        </nav>
        <FindButton />
        <details className="fc-menu" ref={menu}>
          <summary aria-label={`Menu, now on ${current ? (current.shortLabel ?? current.label) : "FullCourt"}`}>
            Menu
          </summary>
          <nav aria-label="Main menu">
            <ul>
              <TabItems current={current} />
            </ul>
          </nav>
        </details>
      </div>
    </header>
  )
}
