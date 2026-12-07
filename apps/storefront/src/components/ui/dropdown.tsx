import { useEffect, useRef, useState } from 'react'

/**
 * A dropdown in the design's `.dd` markup, with the behaviour the reference gives it.
 *
 * The reference's `.dd-l` is `opacity:0; visibility:hidden; transform:translateY(-10px) scale(.97)` and only becomes visible
 * under `.dd.open` — the *parent* gets the class, not the list. A previous pass rendered the markup without ever toggling that
 * class, so the panel was in the DOM, in the accessibility tree, and permanently invisible: exactly the "dropdown not showing
 * options" symptom.
 *
 * This hook owns the class:
 *
 * - `open` toggles on the button;
 * - a pointer outside closes it (the reference's document-level handler);
 * - Escape closes it and returns focus to the button;
 * - `.up` flips the panel above the trigger when there is not enough room below (the reference's own `MutationObserver`, folded
 *   into the same state).
 *
 * It is a hook rather than a component because the catalogue's two dropdowns have different option lists but identical
 * behaviour, and the design has exactly one `.dd` pattern.
 */
export function useDropdown() {
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)

  useEffect(() => {
    if (!open) return
    const root = rootRef.current
    const button = buttonRef.current
    if (!root || !button) return

    // Enough room below for the panel (the design caps it at 320 px / 60vh)? Otherwise open upward.
    const rect = button.getBoundingClientRect()
    const panel = root.querySelector<HTMLElement>('.dd-l')
    const height = Math.min(panel?.scrollHeight ?? 260, 320)
    const bar = window.innerWidth < 820 ? 96 : 24
    const below = window.innerHeight - rect.bottom - bar
    const above = rect.top - (window.innerWidth < 820 ? 76 : 104)
    setUp(below < height && above > below)

    const onPointerDown = (event: PointerEvent) => {
      if (!root.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return {
    open,
    up,
    rootRef,
    buttonRef,
    toggle: () => setOpen((value) => !value),
    close: () => setOpen(false),
  }
}
