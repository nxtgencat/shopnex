import { Fragment, useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '@/motion/smooth-scroll'

export function Marquee({ words, variant = 'default' }: { words: string[]; variant?: 'default' | 'alt' }) {
  const bandRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const groupRef = useRef<HTMLDivElement>(null)
  const cycleRef = useRef<HTMLDivElement>(null)
  const [repeats, setRepeats] = useState(2)
  const items = words.filter((word) => word.trim())

  useEffect(() => {
    const band = bandRef.current
    const cycle = cycleRef.current
    if (!band || !cycle) return

    const fit = () => {
      const width = cycle.offsetWidth
      if (width > 0) setRepeats(Math.ceil(band.clientWidth / width) + 1)
    }
    const observer = new ResizeObserver(fit)
    observer.observe(band)
    observer.observe(cycle)
    fit()
    return () => observer.disconnect()
  }, [items.length])

  useEffect(() => {
    const band = bandRef.current
    const track = trackRef.current
    const group = groupRef.current
    if (!band || !track || !group || prefersReducedMotion()) return

    const speed = variant === 'alt' ? 0.9 : 1.1
    let offset = 0
    let velocity = 0
    let frame = 0
    let width = Number.parseFloat(getComputedStyle(group).width)
    const size = new ResizeObserver(([entry]) => {
      if (entry) width = entry.contentRect.width
    })
    size.observe(group)

    const step = () => {
      const lenis = (window as Window & { lenisI?: { velocity: number } }).lenisI
      velocity += ((lenis?.velocity ?? 0) - velocity) * 0.08
      if (width > 0) offset = (offset + speed + Math.abs(velocity) * 0.5) % width
      const skew = Math.max(-8, Math.min(8, velocity * -0.4))
      track.style.transform = `translate3d(${-offset}px,0,0)${variant === 'alt' ? '' : ` skewX(${skew}deg)`}`
      frame = requestAnimationFrame(step)
    }
    const visibility = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (entry?.isIntersecting) {
        track.dataset.active = 'true'
        frame = requestAnimationFrame(step)
      } else {
        delete track.dataset.active
        velocity = 0
      }
    })
    visibility.observe(band)

    return () => {
      cancelAnimationFrame(frame)
      visibility.disconnect()
      size.disconnect()
      delete track.dataset.active
      track.style.removeProperty('transform')
    }
  }, [items.length, variant])

  if (!items.length) return null

  return (
    <div className={variant === 'alt' ? 'mq alt' : 'mq'} aria-hidden="true" ref={bandRef}>
      <div className="mqt" ref={trackRef}>
        {[0, 1].map((group) => (
          <div className="marquee-group" key={group} ref={group === 0 ? groupRef : undefined}>
            {Array.from({ length: repeats }, (_, cycle) => (
              <div className="marquee-cycle" key={cycle} ref={group === 0 && cycle === 0 ? cycleRef : undefined}>
                {items.map((word, index) => (
                  <Fragment key={`${word}-${index}`}>
                    <span className={index % 2 === 0 ? 'disp out' : 'disp'}>{word}</span>
                    <i />
                  </Fragment>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
