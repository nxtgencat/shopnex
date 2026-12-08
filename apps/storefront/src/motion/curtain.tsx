import { useEffect, useRef } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { gsap } from 'gsap'
import { BrandWordmark } from '@/components/shared/brand-wordmark'
import { prefersReducedMotion } from '@/motion/smooth-scroll'

/**
 * The page curtain, exactly as the reference draws it:
 *
 * - **First paint**: the mesh sheet covers the page, and after 0.5 s it wipes upward over 1.1 s (`expo.inOut`).
 * - **Every navigation**: it rises from the bottom (`inset(100% 0 0 0)` → `inset(0)`), covers the swap, then leaves upward
 *   (`inset(0 0 100% 0)`), 0.8 s and 0.9 s with a 0.15 s hold — the reference's own timings.
 *
 * Under reduced motion it starts hidden: the design's animation is decoration, and a motion-sensitive visitor should not
 * wait for it.
 *
 * The mark is the logo, not the shop name in type — the same artwork the nav and the footer carry, so the first thing a
 * visitor sees is already the brand rather than a stand-in for it. It is a *wordmark* here because the curtain is the one
 * moment with room for the whole lockup: the design printed its name at `clamp(50px,12vw,160px)`, and a script lockup at
 * that size needs to lead with width, not font-size, or it runs off a phone.
 */
export function PageCurtain({ colour, name }: { colour: string; name: string }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const sheetRef = useRef<HTMLDivElement>(null)
  const previous = useRef<string | null>(null)
  /**
   * Whether the first-paint animation has already been played in this document.
   *
   * This is a ref rather than a comparison against `previous.current` because development runs effects twice (React's
   * StrictMode): the first pass sets `previous`, the cleanup kills its timeline, and the second pass would then read
   * "we have been here before" and take the *navigation* branch — which hides the sheet on frame one. That is exactly the
   * bug that made the splash look like it did nothing. A flag that means "the intro has played" is not the same question as
   * "what was the last route", and conflating them is what broke it.
   */
  const introPlayed = useRef(false)

  useEffect(() => {
    const sheet = sheetRef.current
    if (!sheet) return
    sheet.style.setProperty('--c', colour)

    // The reference shows its curtain once per session (temp/index.html 3 and 873–875). It records the visit here, before the
    // first animation, and hides the curtain outright on a return visit.
    let seen: boolean
    try {
      seen = sessionStorage.getItem('ly_splash') === '1'
      sessionStorage.setItem('ly_splash', '1')
    } catch {
      // A blocked storage implementation cannot remember the visit, so this document shows the splash once.
      seen = false
    }

    if (prefersReducedMotion() || seen) {
      gsap.set(sheet, { clipPath: 'inset(0 0 100% 0)' })
      previous.current = pathname
      introPlayed.current = true
      return
    }

    // A re-run for the same pathname is a StrictMode remount, not a navigation: do nothing and let the running timeline finish.
    if (previous.current === pathname && introPlayed.current) return

    const first = !introPlayed.current
    previous.current = pathname
    introPlayed.current = true

    const timeline = gsap.timeline()
    if (first) {
      /*
       * The first paint is the one chance to introduce the brand, so the mark performs before the sheet lifts:
       *
       *   0.00  the mark fades up and settles from 0.94 scale
       *   0.15  a soft light sweeps across it (the sheet's own mesh, clipped)
       *   0.70  the mark lifts and fades as the sheet begins to wipe
       *   0.85  the sheet wipes upward over 1.1s expo.inOut
       *
       * Before this the splash was a static logo sitting under a clip animation that started at 500ms and lasted 1.1s — a
       * logo that never moved while a rectangle slid off it, which reads as "nothing happened". The mark now enters and
       * leaves on its own beats, so the wipe is the end of a sequence rather than the whole of it.
       */
      const mark = sheet.querySelector<SVGElement>('.cur-wordmark')

      if (mark) {
        timeline
          .fromTo(
            mark,
            { opacity: 0, scale: 0.94, yPercent: 4 },
            { opacity: 0.94, scale: 1, yPercent: 0, duration: 0.75, ease: 'expo.out' },
            0,
          )
          .to(mark, { opacity: 1, scale: 1.015, duration: 0.5, ease: 'sine.inOut' }, 0.55)
          .to(mark, { opacity: 0, yPercent: -8, duration: 0.45, ease: 'power2.in' }, 0.72)
      }

      /*
       * The sheet's wipe is driven by a numeric custom property, not by tweening `clip-path` directly.
       *
       * GSAP cannot interpolate two `inset(...)` strings: it snaps to the end value on the first tick, which is why the
       * splash appeared to do nothing — the sheet went from covering the viewport to fully hidden in one frame, and the only
       * thing left to see was a logo sitting still. A number is interpolable, so the clip is computed from it each tick.
       */
      const wipe = { p: 0 }
      timeline.fromTo(
        wipe,
        { p: 0 },
        {
          p: 100,
          duration: 1.1,
          ease: 'expo.inOut',
          onUpdate: () => {
            sheet.style.clipPath = `inset(0% 0% ${wipe.p}% 0%)`
          },
        },
        0.85,
      )
    } else {
      /*
       * A navigation: the sheet rises from the bottom, holds while the route swaps, then leaves upward — the reference's
       * 0.8s / 0.15s / 0.9s. Same reason as the intro for driving it numerically.
       */
      const cover = { p: 100 }
      const exit = { p: 0 }
      timeline
        .fromTo(
          cover,
          { p: 100 },
          {
            p: 0,
            duration: 0.8,
            ease: 'expo.inOut',
            onUpdate: () => {
              sheet.style.clipPath = `inset(${cover.p}% 0 0 0)`
            },
          },
          0,
        )
        .to(
          exit,
          {
            p: 100,
            duration: 0.9,
            ease: 'expo.inOut',
            delay: 0.15,
            onUpdate: () => {
              sheet.style.clipPath = `inset(0 0 ${exit.p}% 0)`
            },
          },
        )
    }

    return () => {
      // The intro timeline is left to finish: killing it on a StrictMode remount is what froze the splash mid-sequence.
      if (!introPlayed.current || previous.current !== pathname) timeline.kill()
    }
  }, [pathname, colour])

  return (
    <div id="cur" className="mesh" ref={sheetRef} style={{ '--c': colour } as React.CSSProperties} aria-hidden="true">
      <BrandWordmark className="cur-wordmark" />
      {name ? <span className="sr-only">{name}</span> : null}
    </div>
  )
}
