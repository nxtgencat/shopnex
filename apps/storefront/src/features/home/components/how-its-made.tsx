import { useEffect, useMemo, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { prefersReducedMotion } from '@/motion/smooth-scroll'
import { SafeHtml } from '@/lib/safe-html'
import { parseSteps, plainText } from '@/lib/domain/page'
import { Printer } from '@/features/home/components/printing-view'

/**
 * The studio's process, shown when the shop has not published a `made-in-layers` page.
 *
 * These are not placeholder steps: they describe the material this storefront actually sells — plant-derived PLA, sliced and
 * printed in layers, then finished by hand. The same story appears on About, in more depth; here it is the four beats a
 * shopper needs beside the object.
 */
const exampleSteps = [
  {
    title: 'Design',
    bodyHtml:
      '<p>Each piece starts as a digital model. The silhouette is drawn first, then the ribs, reliefs and base are shaped so the object sits level and reads clearly from every angle.</p>',
  },
  {
    title: 'Print in layers',
    bodyHtml:
      '<p>The model is sliced and printed in PLA, a plant-derived plastic made from corn starch and sugarcane. Layer by layer, at 0.2 mm, it becomes a solid object with a smooth, detailed finish.</p>',
  },
  {
    title: 'Finish by hand',
    bodyHtml:
      '<p>Supports come away, edges are sanded and the fine details are inspected under a work light. This is the stage that makes two pieces from one model siblings rather than copies.</p>',
  },
  {
    title: 'Pack with care',
    bodyHtml:
      '<p>Raised details are padded, the piece is wrapped and the box is checked before it leaves the studio. PLA is lightweight, which is also why a parcel arrives intact.</p>',
  },
]

export function HowItsMade({ page }: { page: { title: string; body: string } | null }) {
  const trackRef = useRef<HTMLDivElement>(null)
  /*
   * The printer's progress, 0 → 1, written by the scroll timeline below and read by the canvas. It is React state because the
   * caption under the canvas is React's; at 60 fps a state write per frame would be wasteful, so the timeline writes a ref and
   * only a coarse caption change updates state.
   */
  const [printProgress, setPrintProgress] = useState(0)
  const [caption, setCaption] = useState('Sketch · 180 mm tall')
  const progressRef = useRef({ v: 0 })
  const title = page?.title.trim() || "How it's made"
  const body = page?.body ?? ''
  const parsed = useMemo(() => parseSteps(body), [body])
  const isExample = parsed.steps.length === 0
  const steps = isExample ? exampleSteps : parsed.steps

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
    const fadeOutAt = 0.5
    const fadeOutDuration = 0.35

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
        // Finish leaving before the next arrives: 0.5 + 0.35 = 0.85, inside the unit, so two steps are never on screen at once.
        timeline.to(step, { autoAlpha: 0, y: -50, duration: fadeOutDuration, ease: 'power3.in' }, at + fadeOutAt)
      }
    })

    const progress = timeline.fromTo(
      section.querySelector('.pbar b'),
      { scaleX: 0 },
      { scaleX: 1, duration: count - 1 + fadeOutAt + 0.4, ease: 'power1.inOut' },
      0,
    )

    /*
     * The printer runs on its own clock, not on the steps' timeline: the band is scrubbed over a 320% track, and the printer
     * should traverse its whole sketch → slice → print → finish arc across that same travel, independently of where the four
     * steps happen to be.
     */
    const printerTimeline = gsap.to(progressRef.current, {
      v: 1,
      ease: 'none',
      onUpdate: () => setPrintProgress(progressRef.current.v),
      scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: true },
    })

    ScrollTrigger.refresh()
    return () => {
      timeline.scrollTrigger?.kill()
      timeline.kill()
      progress.kill()
      printerTimeline.scrollTrigger?.kill()
      printerTimeline.kill()
    }
  }, [steps])

  return (
    <div className="how-track" ref={trackRef}>
      <section className="how mesh" id="how">
        <div className="glow" />
        <div className="hw">
          <div>
            <p className="mono">{isExample ? 'Example process' : title}</p>
            <h2 className="disp">{title}</h2>
            {plainText(parsed.introHtml) ? (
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
          <Printer progress={printProgress} onCaption={setCaption} />
          <p className="pr-caption mono" aria-live="polite">
            {caption}
          </p>
        </div>
        <div className="pbar" aria-hidden="true">
          <b />
        </div>
      </section>
    </div>
  )
}
