import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '@/motion/smooth-scroll'

/**
 * The home marquee (temp/index.html 723 + 759, styled by `.mq` 38-39 and v12's `.mqt` 60px).
 *
 * The reference's three beats are the shop's three collections — "Home décor", "Devotional", "Anime" — with the middle one
 * solid and the others outlined. Here the words are the shop's own collection titles, so a shop with different collections
 * gets its own band; the alternation of `.out` / solid is the design's, applied by index.
 *
 * Motion is the reference's exactly:
 * - `x -= (reduced ? 0 : 1.1) + |velocity| * 0.5` per frame, where `velocity` is the page's Lenis velocity smoothed at .08 —
 *   so a fast scroll leans the band and flings it, and a still page drifts at 1.1 px/frame.
 * - `skewX(clamp(-8, 8, velocity * -0.4))`.
 * - The track is duplicated and wraps at half its own width: the seam is never visible.
 *
 * Under reduced motion the words are static (the reference's own fallback), and the animation does not run at all.
 */
export function Marquee({ words, variant = 'default' }: { words: string[]; variant?: 'default' | 'alt' }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const items = words.filter((word) => word.trim().length > 0)

  useEffect(() => {
    const track = trackRef.current
    if (!track || items.length === 0 || prefersReducedMotion()) return
    const speed = variant === 'alt' ? 0.9 : 1.1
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
      const skew = Math.max(-8, Math.min(8, velocity * -0.4))
      track.style.transform = `translate(${x}px,0)${variant === 'alt' ? '' : ` skewX(${skew}deg)`}`
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [items.length, variant])

  if (items.length === 0) return null

  // The reference repeats its phrase eight times; two copies of a real collection list reach the same track width, and the
  // wrap at half the track is what keeps it seamless.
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
