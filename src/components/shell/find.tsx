"use client"

import { useRouter } from "next/navigation"
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react"

import { navigateWithViewTransition } from "@/lib/route-transition"
import {
  type FindItem,
  PLAYER_SEARCH_URL,
  type PlayerSearchIndex,
  playerItems,
  search,
  statusText,
} from "@/lib/find-search"

const noSubscribe = () => () => {}
/** The shortcut hint, for a pointer device only; the server cannot know the platform. */
function shortcutHint(): string | null {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return null
  return /Mac|iP(hone|ad|od)/.test(navigator.platform) ? "⌘K" : "Ctrl K"
}

type Players = { state: "idle" | "loading" } | { state: "ready"; items: FindItem[] } | { state: "failed" }

/**
 * Find: one button in the header that opens a dialog with a combobox over teams, pages and
 * players. Also opens on ⌘K or Ctrl K, and on "/" outside a text field. The player index loads
 * on first use (ADR 0017).
 */
export function FindButton() {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const navigating = useRef(false)
  const listId = useId()
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  // The results render only while the dialog is open, so a closed Find adds no text to the page.
  const [isOpen, setIsOpen] = useState(false)
  const [players, setPlayers] = useState<Players>({ state: "idle" })
  const shortcut = useSyncExternalStore(noSubscribe, shortcutHint, () => null)

  const playerList = players.state === "ready" ? players.items : null
  const result = useMemo(() => search(query, playerList), [query, playerList])
  const items = result.items
  const selected = items.length ? Math.min(active, items.length - 1) : -1

  const playerLoad = useRef<Players["state"]>("idle")
  const loadPlayers = useCallback(() => {
    if (playerLoad.current === "loading" || playerLoad.current === "ready") return
    playerLoad.current = "loading"
    setPlayers({ state: "loading" })
    fetch(PLAYER_SEARCH_URL)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json() as Promise<PlayerSearchIndex>
      })
      .then((index) => {
        playerLoad.current = "ready"
        setPlayers({ state: "ready", items: playerItems(index) })
      })
      .catch(() => {
        playerLoad.current = "failed"
        setPlayers({ state: "failed" })
      })
  }, [])

  const open = useCallback((trigger?: HTMLElement) => {
    const node = dialog.current
    if (!node || node.open) return
    // Safari does not focus a button on click, so the Find button names itself as the opener.
    opener.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    navigating.current = false
    setQuery("")
    setActive(0)
    setIsOpen(true)
    node.showModal()
    input.current?.focus()
    loadPlayers()
  }, [loadPlayers])

  const close = useCallback(() => dialog.current?.close(), [])

  // Through the shared route transition, so pages that rewrite their own URL see the reader
  // leaving (isLeavingPage). A keyboard pick goes at once; a pointer pick may cross-fade.
  const go = useCallback(
    (item: FindItem, keyboard: boolean) => {
      navigating.current = true
      dialog.current?.close()
      navigateWithViewTransition(router, item.href, { instant: keyboard })
    },
    [router],
  )

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = document.activeElement
      const typing =
        target instanceof HTMLElement &&
        (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)
      if ((event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        if (dialog.current?.open) input.current?.focus()
        else open()
      } else if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault()
        open()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  // Closing returns focus to whatever opened Find, unless the reader is leaving for a result.
  useEffect(() => {
    const node = dialog.current
    if (!node) return
    const onClose = () => {
      // "close" arrives as a queued task: a quick Escape then ⌘K can reopen Find before it does.
      if (node.open) return
      setIsOpen(false)
      if (!navigating.current && opener.current?.isConnected) opener.current.focus()
      opener.current = null
    }
    node.addEventListener("close", onClose)
    return () => node.removeEventListener("close", onClose)
  }, [])

  const optionId = (index: number) => `${listId}-o${index}`

  return (
    <>
      <button
        className="fc-find-btn"
        type="button"
        aria-haspopup="dialog"
        aria-label="Find a team, player or page"
        aria-keyshortcuts="Meta+K Control+K /"
        onClick={(event) => open(event.currentTarget)}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <circle cx="7" cy="7" r="4.5" />
          <path d="m10.5 10.5 3.5 3.5" />
        </svg>
        <span className="fc-find-l">Find</span>
        {/* Drawn by CSS with empty alt text: the shortcut is in aria-keyshortcuts, and text here
            would no longer be part of the button's spoken name (WCAG 2.5.3). */}
        {shortcut ? <span className="fc-find-key" data-key={shortcut} /> : null}
      </button>
      <dialog
        ref={dialog}
        className="fc-dialog fc-find"
        aria-labelledby={`${listId}-h`}
        onClick={(event) => {
          if (event.target === event.currentTarget) close()
        }}
      >
        <div className="fc-find-in" role="search">
          <h2 id={`${listId}-h`}>Find a team, player or page</h2>
          <div className="fc-find-field">
            <label className="fc-vh" htmlFor={`${listId}-q`}>
              Team, player or page
            </label>
            <input
              ref={input}
              id={`${listId}-q`}
              type="text"
              role="combobox"
              aria-expanded={isOpen && items.length > 0}
              aria-controls={`${listId}-list`}
              aria-autocomplete="list"
              aria-activedescendant={selected >= 0 ? optionId(selected) : undefined}
              aria-describedby={`${listId}-status`}
              autoComplete="off"
              spellCheck={false}
              placeholder="Team, player or page"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActive(0)
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" && items.length) {
                  event.preventDefault()
                  setActive((selected + 1) % items.length)
                } else if (event.key === "ArrowUp" && items.length) {
                  event.preventDefault()
                  setActive((selected - 1 + items.length) % items.length)
                } else if (event.key === "Enter" && selected >= 0 && !event.nativeEvent.isComposing && event.keyCode !== 229) {
                  // Enter that confirms an IME composition (Korean, Japanese, Chinese) is not a choice.
                  event.preventDefault()
                  go(items[selected], true)
                }
              }}
            />
            <button className="fc-btn fc-btn-quiet" type="button" onClick={close}>
              Close
            </button>
          </div>
          <ul id={`${listId}-list`} className="fc-find-list" role="listbox" aria-label="Results">
            {(isOpen ? items : []).map((item, index) => (
              <li
                key={`${item.kind}:${item.id}`}
                id={optionId(index)}
                role="option"
                aria-selected={index === selected}
                ref={index === selected ? (node) => node?.scrollIntoView({ block: "nearest" }) : undefined}
                // Keep focus in the box while a pointer picks a result.
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) => go(item, event.detail === 0)}
              >
                <span className="fc-find-k">{item.kind}</span>{" "}
                <span className="fc-find-n">{item.name}</span>
                {item.sub ? (
                  <>
                    {" "}
                    <span className="fc-find-s">{item.sub}</span>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
          <p id={`${listId}-status`} className="fc-find-status" aria-live="polite">
            {players.state === "failed" && query.trim()
              ? `${statusText(query, result, true)} Player names could not load.`
              : statusText(query, result, players.state === "ready")}
          </p>
          <p className="fc-find-keys" aria-hidden="true">
            <kbd>↑</kbd> <kbd>↓</kbd> to move, <kbd>Enter</kbd> to open, <kbd>Esc</kbd> to close
          </p>
        </div>
      </dialog>
    </>
  )
}
