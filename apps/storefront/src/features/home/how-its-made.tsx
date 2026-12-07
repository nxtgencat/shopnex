import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { prefersReducedMotion } from '@/motion/smooth-scroll'
import { SafeHtml } from '@/lib/safe-html'
import { parseSteps } from '@/lib/domain/page'

/** The reference's stack of 12 layers, lit three at a time across four steps (temp/index.html 726, 762). */
const LAYERS = 12

/**
 * The design's "how it's made" band (temp/index.html 726 + 761–764), driven by a merchant page.
 *
 * - The steps are the page's own `##` headings and the text under each; the intro is the page's first paragraph.
 * - The band holds the viewport while the steps fade through one at a time and the layers light three at a time, with the
 *   reference's progress bar.
 * - With no page (or a page with no headings) the section is not rendered: there is nothing honest to show.
 *
 * **Why `position: sticky` and not ScrollTrigger's `pin`.** `pin: true` works by reparenting its target into a generated
 * `pin-spacer` div. That is fine in the reference, whose router rebuilds `<main>` from a string on every route, but it is
 * fatal in a React tree: the pinned node is one React owns, and when it later needs to remove it the node is no longer where
 * React left it. Every arrangement tried — pinning the section, pinning an inner wrapper, pinning a section moved into a
 * temporary holder — ended in `removeChild` on navigation, which took the whole route tree down.
 *
 * A sticky column has the same visual result without moving a single node: the band is `position: sticky; top: 0` inside a
 * taller scroll track, the track supplies the 320% of travel, and the timeline is scrubbed against the track's progress. React's
 * DOM never changes, so navigation is safe, and the effect is identical to watch.
 */
export function HowItsMade({ page }: { page: { title: string; body: string } | null }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const parsed = page ? parseSteps(page.body) : { introHtml: '', steps: [] }
  const steps = parsed.steps

  useEffect(() => {
    const track = trackRef.current
    if (!track || steps.length === 0 || prefersReducedMotion()) return
    const section = track.querySelector<HTMLElement>('.how')
    if (!section) return

    const stepElements = section.querySelectorAll<HTMLElement>('.stp')
    const layers = section.querySelectorAll<HTMLElement>('.ly')
    const perStep = Math.max(1, Math.floor(layers.length / steps.length))

    const timeline = gsap.timeline({
      defaults: { ease: 'power3.out' },
      // Scrubbed against the *track's* travel, which is what the sticky column scrolls through. `end: bottom bottom` means the
      // timeline finishes exactly as the track's end reaches the bottom of the viewport.
      scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: true },
    })

    // The reference's timeline is built for its own four steps: one step per unit of timeline, each fading out at `index + 0.8`.
    // A merchant page can have any number of headings, so the timeline is normalised to the count: `count` units for the whole
    // scrub, one step per unit, and the fade-out landing at 0.8 of the way through before the next one appears. Without the
    // normalisation a three-step page showed two steps on top of each other.
    const count = steps.length
    const perStepUnits = 1
    const fadeOutAt = 0.82

    stepElements.forEach((step, index) => {
      const at = index * perStepUnits
      const from = index === 0 ? { autoAlpha: 1, y: 0 } : { autoAlpha: 0, y: 50 }
      timeline
        .fromTo(step, from, { autoAlpha: 1, y: 0, duration: 0.6 }, at)
        .fromTo(
          [...layers].slice(index * perStep, index * perStep + perStep),
          { opacity: 0.1, scaleX: 0.55 },
          { opacity: 1, scaleX: 1, stagger: 0.12, duration: 0.6 },
          at,
        )
      if (index < count - 1) {
        timeline.to(step, { autoAlpha: 0, y: -50, duration: 0.4, ease: 'power3.in' }, at + fadeOutAt)
      }
    })

    const progress = timeline.fromTo(
      section.querySelector('.pbar b'),
      { scaleX: 0 },
      { scaleX: 1, duration: count - 1 + fadeOutAt + 0.4, ease: 'power1.inOut' },
      0,
    )

    const rings = gsap.to(section.querySelector('.rings'), {
      yPercent: -18,
      rotate: 30,
      ease: 'power1.inOut',
      scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: true },
    })

    ScrollTrigger.refresh()
    return () => {
      timeline.scrollTrigger?.kill()
      timeline.kill()
      progress.kill()
      rings.scrollTrigger?.kill()
      rings.kill()
    }
  }, [steps])

  if (steps.length === 0) return null

  return (
    <div className="how-track" ref={trackRef}>
      <section className="how mesh" id="how">
        <div className="glow" />
        <div className="rings" />
        <div className="hw">
          <div>
            <p className="mono">{page?.title}</p>
            <h2 className="disp">{page?.title}</h2>
            {parsed.introHtml ? (
              <div className="lead" style={{ marginBottom: 20 }}>
                <SafeHtml html={parsed.introHtml} />
              </div>
            ) : null}
            <div className="sl">
              {steps.map((step, index) => (
                <div className="stp" key={`${step.title}-${index}`}>
                  <div className="sn disp out">{String(index + 1).padStart(2, '0')}</div>
                  <h3 className="disp">{step.title}</h3>
                  <SafeHtml html={step.bodyHtml} />
                </div>
              ))}
            </div>
          </div>
          <div className="stack" aria-hidden="true">
            {Array.from({ length: LAYERS }, (_, index) => (
              <i
                className="ly"
                key={index}
                style={{ '--w': `${Math.round(110 + 120 * Math.sin((Math.PI * (index + 1)) / (LAYERS + 1)))}px` } as React.CSSProperties}
              />
            ))}
          </div>
        </div>
        <div className="pbar" aria-hidden="true">
          <b />
        </div>
      </section>
    </div>
  )
}
