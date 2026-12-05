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
    if (typeof window !== 'undefined') {
      ;(window as Window & { lenisI?: Lenis }).lenisI = lenis
    }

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
      if (typeof window !== 'undefined') {
        delete (window as Window & { lenisI?: Lenis }).lenisI
      }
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
 * The reference's shared reveal: elements start 60px low and invisible, then rise in once, staggered by 90 ms, easing
 * out over 1.1 s. It runs through `ScrollTrigger.batch`, so a grid reveals row by row rather than all at once, and it is
 * skipped entirely under reduced motion (the elements are simply visible).
 */
export function useReveal(deps: readonly unknown[] = []): void {
  useEffect(() => {
    if (prefersReducedMotion()) return
    const selector = '.tile,.cat,.tst,.stats div,.card2,.perks,.specs div,.empty'
    const elements = gsap.utils.toArray<HTMLElement>(selector)
    if (elements.length === 0) return

    gsap.set(elements, { y: 60, opacity: 0 })
    const batch = ScrollTrigger.batch(elements, {
      start: 'top 94%',
      once: true,
      onEnter: (targets) => {
        gsap.to(targets, { y: 0, opacity: 1, stagger: 0.09, duration: 1.1, ease: 'expo.out' })
      },
    })

    ScrollTrigger.refresh()
    return () => {
      batch.forEach((trigger) => trigger.kill())
      gsap.killTweensOf(elements)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
