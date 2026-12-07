import { useEffect, useRef } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { gsap } from 'gsap'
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
 */
export function PageCurtain({ colour, word }: { colour: string; word: string }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const sheetRef = useRef<HTMLDivElement>(null)
  const previous = useRef<string | null>(null)

  useEffect(() => {
    const sheet = sheetRef.current
    if (!sheet) return
    sheet.style.setProperty('--c', colour)

    // The reference shows its curtain once per session (temp/index.html 3 and 873–875). It records the visit here, before the
    // first animation, and hides the curtain outright on a return visit.
    let seen = false
    try {
      seen = sessionStorage.getItem('ly_splash') === '1'
      sessionStorage.setItem('ly_splash', '1')
    } catch {
      seen = false
    }

    if (prefersReducedMotion() || seen) {
      gsap.set(sheet, { clipPath: 'inset(0 0 100% 0)' })
      previous.current = pathname
      return
    }

    const first = previous.current === null
    previous.current = pathname

    const timeline = gsap.timeline()
    if (first) {
      // The sheet starts covering the viewport, then lifts. `fromTo` rather than `to`: the server HTML has no clip-path, so
      // a `to` would animate from an already-hidden state on the first frame.
      timeline.fromTo(
        sheet,
        { clipPath: 'inset(0% 0 0 0)' },
        { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut', delay: 0.5 },
      )
    } else {
      timeline
        .set(sheet, { clipPath: 'inset(100% 0 0 0)' })
        .to(sheet, { clipPath: 'inset(0% 0 0 0)', duration: 0.8, ease: 'expo.inOut' })
        .to(sheet, { clipPath: 'inset(0 0 100% 0)', duration: 0.9, ease: 'expo.inOut', delay: 0.15 })
    }

    return () => {
      timeline.kill()
    }
  }, [pathname, colour])

  return (
    <div id="cur" className="mesh" ref={sheetRef} style={{ '--c': colour } as React.CSSProperties} aria-hidden="true">
      <span className="disp out" id="curw">
        {word}
      </span>
    </div>
  )
}
