import { createContext, useContext, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger)

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

interface SmoothScrollApi {
  lenis: Lenis | null
  /** Scrolls immediately to a position; the caller does not care which engine is running. */
  scrollTo: (y: number) => void
  /** Stops or resumes the page's scrolling, for a drawer or a modal. */
  lock: (on: boolean) => void
}

const SmoothScrollContext = createContext<SmoothScrollApi>({
  lenis: null,
  scrollTo: () => undefined,
  lock: () => undefined,
})

/**
 * The reference's smooth scroll, reproduced exactly: Lenis at `lerp 0.11`, its own raf driven by GSAP's ticker, and lag
 * smoothing off so a slow frame does not slow the page's time. Under reduced motion Lenis is never constructed and GSAP's
 * global timeline is compressed, which is how the reference makes its entrance animations finish instantly.
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null)

  useEffect(() => {
    const reduced = prefersReducedMotion()
    if (reduced) {
      gsap.globalTimeline.timeScale(60)
      return
    }

    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, smoothWheel: true })
    lenisRef.current = lenis
    ;(window as Window & { lenisI?: Lenis }).lenisI = lenis

    const onScroll = () => ScrollTrigger.update()
    lenis.on('scroll', onScroll)
    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)

    return () => {
      gsap.ticker.remove(tick)
      lenis.off('scroll', onScroll)
      lenis.destroy()
      lenisRef.current = null
      delete (window as Window & { lenisI?: Lenis }).lenisI
    }
  }, [])

  const api = useMemo<SmoothScrollApi>(
    () => ({
      get lenis() {
        return lenisRef.current
      },
      scrollTo(y: number) {
        if (lenisRef.current) lenisRef.current.scrollTo(y, { immediate: true })
        else window.scrollTo(0, y)
      },
      lock(on: boolean) {
        if (lenisRef.current) {
          if (on) lenisRef.current.stop()
          else lenisRef.current.start()
        }
        document.documentElement.classList.toggle('lock', on)
      },
    }),
    [],
  )

  return <SmoothScrollContext.Provider value={api}>{children}</SmoothScrollContext.Provider>
}

export function useSmoothScroll(): SmoothScrollApi {
  return useContext(SmoothScrollContext)
}

/**
 * Run `step` once hydration has finished, then every 400 ms until it returns `true`. Shared by entrance effects so they all
 * start at the same safe moment and stop as soon as their work is done.
 *
 * The deferrals matter: a transform written onto a node before React has adopted it is a hydration mismatch, and one written
 * while React is mid-commit can crash a route swap. Two frames after the marker is one for the commit and one for the paint.
 */
export function scheduleReveal(step: () => boolean): () => void {
  let frame = 0
  let interval = 0
  let cancelled = false

  const start = () => {
    if (cancelled) return
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (cancelled) return
        if (step()) return
        interval = window.setInterval(() => {
          if (step()) window.clearInterval(interval)
        }, 400)
      })
    })
  }

  if (document.documentElement.dataset.hydrated === 'true') {
    start()
  } else {
    const observer = new MutationObserver(() => {
      if (document.documentElement.dataset.hydrated !== 'true') return
      observer.disconnect()
      start()
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-hydrated'] })
    const fallback = window.setTimeout(() => {
      observer.disconnect()
      start()
    }, 1000)
    return () => {
      cancelled = true
      observer.disconnect()
      window.clearTimeout(fallback)
      cancelAnimationFrame(frame)
      if (interval) window.clearInterval(interval)
    }
  }

  return () => {
    cancelled = true
    cancelAnimationFrame(frame)
    if (interval) window.clearInterval(interval)
  }
}

/**
 * The reveal, as a scroll entrance.
 *
 * The reference sets `gsap.set(y:60, opacity:0)` and rises elements into place on its first render and on every route change
 * (its router re-renders `<main>` from a template string, so the nodes are always new). A hydrated React app cannot do that
 * safely: the elements already exist and React owns them, so a transform in the hydration commit is a mismatch, and a second
 * scheduler racing React's route commit was exactly what broke navigation earlier in this port.
 *
 * What ships is the faithful, safe half: elements stagger in as they enter the viewport (60 px down, 90 ms apart, 1.1 s
 * `expo.out`), and nothing is ever hidden before JavaScript runs. The initial invisible state is deliberately absent, because
 * content must never depend on an animation to be readable.
 */
export const REVEAL_SELECTOR = '[data-entrance]'

/** Elements already animated, so a sweep never re-plays an entrance over something a visitor has seen. */
const revealed = new WeakSet<Element>()

export function useReveal(deps: readonly unknown[] = []): void {
  const ticks = useRef(0)
  const navigations = useRef(0)
  const firstPath = useRef<string | null>(null)
  useEffect(() => {
    if (prefersReducedMotion()) return

    // The entrance runs on a **client navigation only**. The first pathname this effect sees is the one the server rendered, and
    // its nodes exist before React adopts them; a tween started there writes a transform React never rendered (a hydration
    // mismatch) and makes content that was already visible blink. The second distinct pathname is unambiguously a navigation,
    // where the nodes were created by React itself and the entrance is safe and is what the reference shows.
    const path = deps[0]
    if (firstPath.current === null) {
      firstPath.current = typeof path === 'string' ? path : '/'
      for (const element of document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)) revealed.add(element)
      return
    }
    navigations.current += 1

    return scheduleReveal(() => {
      const remaining = [...document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)].filter(
        (element) => element.isConnected && !revealed.has(element),
      )
      if (remaining.length === 0) return ticks.current > 4
      ticks.current += 1
      const inView = remaining.filter((element) => {
        const rect = element.getBoundingClientRect()
        return rect.top < window.innerHeight * 0.94 && rect.bottom > 0
      })
      for (const element of inView) revealed.add(element)
      if (inView.length > 0) {
        gsap.fromTo(
          inView,
          { y: 60, opacity: 0 },
          { y: 0, opacity: 1, stagger: 0.09, duration: 1.1, ease: 'expo.out', overwrite: 'auto' },
        )
      }
      return false
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
