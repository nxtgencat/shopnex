import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { prefersReducedMotion } from '@/motion/smooth-scroll'

/**
 * The design's marquee: a strip of outlined and solid words separated by hollow dots, drifting left forever, and skewed
 * by the page's scroll velocity — fast scroll leans the text, a still page stands it upright.
 *
 * The strip is duplicated once and the loop wraps at half its own width, which is what makes it seamless. Words are the
 * real collection titles (or, with no collections, the product types), never invented copy.
 */
export function Marquee({
  words,
  variant = 'default',
  speed = 1.1,
}: {
  words: string[]
  variant?: 'default' | 'alt'
  speed?: number
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const items = words.length > 0 ? words : []

  useEffect(() => {
    const track = trackRef.current
    if (!track || items.length === 0) return
    if (prefersReducedMotion()) return

    let x = 0
    let velocity = 0
    let frame = 0
    const step = () => {
      const lenis = (window as Window & { lenisI?: { velocity: number } }).lenisI
      const scrollVelocity = lenis?.velocity ?? 0
      velocity += (scrollVelocity - velocity) * 0.08
      x -= speed + Math.abs(velocity) * 0.5
      const half = track.scrollWidth / 2
      if (half > 0 && x <= -half) x += half
      track.style.transform = `translate(${x}px,0) skewX(${Math.max(-8, Math.min(8, velocity * -0.4))}deg)`
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [items.length, speed])

  if (items.length === 0) return null

  // Two identical copies: the loop wraps at half the track, so the seam is never visible.
  const copies = [0, 1]
  return (
    <div className={variant === 'alt' ? 'mq alt' : 'mq'} aria-hidden="true">
      <div className="mqt" ref={trackRef}>
        {copies.map((copy) =>
          items.map((word, index) => (
            <span key={`${copy}-${word}-${index}`} style={{ display: 'contents' }}>
              <span className={index % 2 === 0 ? 'disp out' : 'disp'}>{word}</span>
              <i />
            </span>
          )),
        )}
      </div>
    </div>
  )
}
