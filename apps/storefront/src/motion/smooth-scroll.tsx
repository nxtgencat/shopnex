import { createContext, useContext, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { observeEntrance } from '@/motion/observe-entrance'

gsap.registerPlugin(ScrollTrigger)

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

interface SmoothScrollApi {
  lenis: Lenis | null
  /** Scrolls immediately to a position; the caller does not care which engine is running. */
  scrollTo: (y: number) => void
  acquireLock: () => () => void
}

const SmoothScrollContext = createContext<SmoothScrollApi>({
  lenis: null,
  scrollTo: () => undefined,
  acquireLock: () => () => undefined,
})

/**
 * The reference's smooth scroll, reproduced exactly: Lenis at `lerp 0.11`, its own raf driven by GSAP's ticker, and lag
 * smoothing off so a slow frame does not slow the page's time. Under reduced motion Lenis is never constructed and GSAP's
 * global timeline is compressed, which is how the reference makes its entrance animations finish instantly.
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null)
  const locks = useRef(new Set<symbol>())

  useEffect(() => {
    const reduced = prefersReducedMotion()
    if (reduced) {
      gsap.globalTimeline.timeScale(60)
      return
    }

    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, smoothWheel: true })
    lenisRef.current = lenis
    if (locks.current.size > 0) lenis.stop()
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
      acquireLock() {
        const lock = Symbol()
        locks.current.add(lock)
        lenisRef.current?.stop()
        document.documentElement.classList.add('lock')
        return () => {
          locks.current.delete(lock)
          if (locks.current.size === 0) {
            lenisRef.current?.start()
            document.documentElement.classList.remove('lock')
          }
        }
      },
    }),
    [],
  )

  return <SmoothScrollContext.Provider value={api}>{children}</SmoothScrollContext.Provider>
}

export function usePageScrollLock(active: boolean): void {
  const { acquireLock } = useContext(SmoothScrollContext)
  useEffect(() => {
    if (active) return acquireLock()
  }, [active, acquireLock])
}

export const REVEAL_SELECTOR = '[data-entrance]'
const revealed = new WeakSet<HTMLElement>()

export function useReveal(pathname: string): void {
  const first = useRef(true)
  useEffect(() => {
    if (prefersReducedMotion()) return
    if (first.current) {
      first.current = false
      for (const element of document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)) revealed.add(element)
      return
    }
    return observeEntrance(REVEAL_SELECTOR, 0.94, (elements) => {
      const entering = elements.filter((element) => element.isConnected && !revealed.has(element))
      for (const element of entering) revealed.add(element)
      if (entering.length) {
        gsap.fromTo(
          entering,
          { y: 60, opacity: 0 },
          { y: 0, opacity: 1, stagger: 0.09, duration: 1.1, ease: 'expo.out', overwrite: 'auto' },
        )
      }
    })
  }, [pathname])
}
