import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { prefersReducedMotion } from '@/motion/smooth-scroll'
import { SafeHtml } from '@/lib/safe-html'
import { parseSteps } from '@/lib/domain/page'

/**
 * The design's pinned "how it's made" section, driven by a merchant page:
 *
 * - The steps are the page's own `##` headings and the text under each; the intro is the page's first paragraph.
 * - The section pins for 320% of the viewport while the steps fade through one at a time and the stack of layers lights
 *   up three at a time — the reference's timeline, including its progress bar.
 * - With no page (or a page with no headings) the section is not rendered at all: there is nothing honest to show.
 *
 * The layer stack is the design's decoration and carries no data; it is built from the step count so a merchant with two
 * steps does not get four diagrams.
 */
export function HowItsMade({ page }: { page: { title: string; body: string } | null }) {
  const sectionRef = useRef<HTMLElement>(null)
  const parsed = page ? parseSteps(page.body) : { introHtml: '', steps: [] }
  const steps = parsed.steps

  useEffect(() => {
    const section = sectionRef.current
    if (!section || steps.length === 0 || prefersReducedMotion()) return

    const stepElements = section.querySelectorAll<HTMLElement>('.stp')
    const layers = section.querySelectorAll<HTMLElement>('.ly')
    const perStep = Math.max(1, Math.floor(layers.length / steps.length))

    const timeline = gsap.timeline({
      defaults: { ease: 'power3.out' },
      scrollTrigger: { trigger: section, start: 'top top', end: '+=320%', pin: true, scrub: true },
    })

    stepElements.forEach((step, index) => {
      timeline
        .fromTo(step, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.6 }, index)
        .fromTo(
          [...layers].slice(index * perStep, index * perStep + perStep),
          { opacity: 0.1, scaleX: 0.55 },
          { opacity: 1, scaleX: 1, stagger: 0.12, duration: 0.6 },
          index,
        )
      if (index < steps.length - 1) {
        timeline.to(step, { autoAlpha: 0, y: -50, duration: 0.4, ease: 'power3.in' }, index + 0.8)
      }
    })

    const progress = timeline.fromTo(
      section.querySelector('.pbar b'),
      { scaleX: 0 },
      { scaleX: 1, duration: steps.length, ease: 'power1.inOut' },
      0,
    )

    const rings = gsap.to(section.querySelector('.rings'), {
      yPercent: -18,
      rotate: 30,
      ease: 'power1.inOut',
      scrollTrigger: { trigger: section, start: 'top top', end: '+=320%', scrub: true },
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
    <section className="how mesh" ref={sectionRef}>
      <div className="glow" />
      <div className="rings" />
      <div className="hw">
        <div>
          <p className="mono">{page?.title}</p>
          <h2 className="disp">{parsed.introHtml ? undefined : page?.title}</h2>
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
          {Array.from({ length: Math.max(6, steps.length * 3) }, (_, index) => (
            <i
              className="ly"
              key={index}
              style={{
                '--w': `${Math.round(110 + 120 * Math.sin((Math.PI * (index + 1)) / (Math.max(6, steps.length * 3) + 1)))}px`,
              } as React.CSSProperties}
            />
          ))}
        </div>
      </div>
      <div className="pbar" aria-hidden="true">
        <b />
      </div>
    </section>
  )
}
