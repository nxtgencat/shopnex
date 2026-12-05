import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Product } from '@shopnex/storefront-sdk'
import { Link } from '@tanstack/react-router'
import { gsap } from 'gsap'
import { formatMoney } from '@/lib/domain/money'
import { accentFor, usableImage } from '@/lib/domain/tone'
import { prefersReducedMotion } from '@/motion/smooth-scroll'

const ROTATE_MS = 5600

/**
 * The design's opening screen, driven by real products.
 *
 * - The object is the product's **own featured image**, floating on the mesh stage; there is no generated geometry and no
 *   placeholder art.
 * - The title is the product name split into characters and animated with the reference's exact timing
 *   (`yPercent 115, stagger .025, duration 1.1, expo.out`).
 * - The mesh colour is the product's `accent` custom field, else a stable tone from its handle (`lib/domain/tone`).
 * - The count (`01`) and the "View piece ₹…" pill are real: the index and the price.
 * - It rotates every 5600 ms, on the next button, and on a horizontal swipe; the rotation stops while the shopper hovers
 *   or focuses a control, which is the design's own behaviour in spirit (it resets its timer after a manual move).
 */
export function Hero({ products, language }: { products: Product[]; language?: string }) {
  const [index, setIndex] = useState(0)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const current = products[index]
  const total = products.length

  const show = useCallback(
    (next: number) => {
      if (total === 0) return
      setIndex(((next % total) + total) % total)
    },
    [total],
  )

  // Auto-advance, paused under reduced motion (a flashing hero is the first thing a motion-sensitive visitor sees), while
  // the shopper is reading it (pointer over the hero, or focus inside a control), and while the tab is hidden. WCAG 2.2.2
  // asks that moving content can be paused; hovering or focusing is the natural pause here, and leaving resumes.
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    const hero = heroRef.current
    if (!hero) return
    const pause = () => setPaused(true)
    const resume = () => setPaused(false)
    hero.addEventListener('pointerenter', pause)
    hero.addEventListener('pointerleave', resume)
    hero.addEventListener('focusin', pause)
    hero.addEventListener('focusout', resume)
    const onVisibility = () => setPaused(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      hero.removeEventListener('pointerenter', pause)
      hero.removeEventListener('pointerleave', resume)
      hero.removeEventListener('focusin', pause)
      hero.removeEventListener('focusout', resume)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  useEffect(() => {
    if (total < 2 || paused || prefersReducedMotion()) return
    const timer = setInterval(() => setIndex((i) => (i + 1) % total), ROTATE_MS)
    return () => clearInterval(timer)
  }, [total, paused])

  // The title's character reveal, and the mesh wipe the reference plays between products.
  useEffect(() => {
    if (!current) return
    const title = titleRef.current
    const hero = heroRef.current
    if (!title || !hero) return
    const reduced = prefersReducedMotion()
    const characters = title.querySelectorAll('.ch')
    const reveal = hero.querySelector<HTMLElement>('.reveal')

    hero.style.setProperty('--c', accentFor(current))
    if (reduced) {
      gsap.set(characters, { yPercent: 0 })
      return
    }

    gsap.fromTo(
      characters,
      { yPercent: 115 },
      { yPercent: 0, stagger: 0.025, duration: 1.1, ease: 'expo.out', overwrite: true },
    )
    if (reveal) {
      const colour = accentFor(current)
      reveal.style.setProperty('--c', colour)
      gsap.fromTo(
        reveal,
        { clipPath: 'circle(0% at 50% 62%)' },
        {
          clipPath: 'circle(150% at 50% 62%)',
          duration: 1.15,
          ease: 'expo.inOut',
          overwrite: true,
          onComplete: () => {
            hero.style.setProperty('--c', colour)
            gsap.set(reveal, { clipPath: 'circle(0% at 50% 62%)' })
          },
        },
      )
    }
  }, [current])

  // Pointer parallax on the object: the reference leans it toward the cursor by up to 16 px and 3.5 degrees.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage || prefersReducedMotion()) return
    if (!window.matchMedia('(hover: hover)').matches) return
    const target = { x: 0, y: 0 }
    const position = { x: 0, y: 0 }
    let frame = 0
    const onMove = (event: PointerEvent) => {
      target.x = (event.clientX / window.innerWidth) * 2 - 1
      target.y = (event.clientY / window.innerHeight) * 2 - 1
    }
    const tick = (time: number) => {
      position.x += (target.x - position.x) * 0.07
      position.y += (target.y - position.y) * 0.07
      const float = Math.sin(time * 1.1) * 7
      const tilt = Math.sin(time * 0.6) * 2.2
      const image = stage.querySelector<HTMLElement>('.fl')
      if (image) {
        image.style.transform = `translate(${(position.x * 16).toFixed(2)}px,${(float + position.y * 8).toFixed(2)}px) rotate(${(tilt + position.x * 3.5).toFixed(2)}deg)`
      }
      frame = requestAnimationFrame(tick)
    }
    window.addEventListener('pointermove', onMove)
    frame = requestAnimationFrame(tick)
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(frame)
    }
  }, [])

  const priceLabel = useMemo(() => {
    if (!current) return ''
    const price = current.priceRange.minVariantPrice
    return formatMoney(price, language)
  }, [current, language])

  // The reference's swipe: 50 px is enough to move one product either way.
  const swipeStart = useRef<number | null>(null)
  const onPointerDown = (event: React.PointerEvent) => {
    swipeStart.current = event.clientX
  }
  const onPointerUp = (event: React.PointerEvent) => {
    if (swipeStart.current === null) return
    const delta = event.clientX - swipeStart.current
    swipeStart.current = null
    if (Math.abs(delta) > 50) show(index + (delta < 0 ? 1 : -1))
  }

  if (!current) {
    return (
      <section className="hero mesh" style={{ '--c': '#a3203a' } as React.CSSProperties}>
        <div className="rings" />
        <div className="empty-state" style={{ position: 'absolute', inset: 0, alignContent: 'center' }}>
          <h1 className="disp">Nothing here yet</h1>
          <p>The shop has not published a product.</p>
          <Link className="btn cr" to="/shop">
            Browse the shop
          </Link>
        </div>
      </section>
    )
  }

  const image = usableImage(current.featuredImage?.url) ? current.featuredImage : null

  return (
    <section
      ref={heroRef}
      className="hero mesh"
      style={{ '--c': accentFor(current) } as React.CSSProperties}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      <div className="reveal mesh" />
      <div className="rings" />
      <div className="stage" ref={stageRef}>
        <div className="obj">
          <div className="fl">
            {image ? (
              <img src={image.url} alt={image.altText ?? current.title} fetchPriority="high" />
            ) : (
              <div className="img-fallback" aria-hidden="true" />
            )}
          </div>
        </div>
      </div>
      <div className="count disp out">{String(index + 1).padStart(2, '0')}</div>
      <h1 className="title disp" ref={titleRef}>
        {current.title
          .toUpperCase()
          .split(' ')
          .map((word, wordIndex) => (
            <span className="w" key={`${word}-${wordIndex}`}>
              {[...word].map((character, characterIndex) => (
                <span className="ch" key={`${character}-${characterIndex}`}>
                  {character}
                </span>
              ))}
              {/* The reference's splitter keeps the space inside the word wrapper, so words stay separate on one line. */}
              <span className="ch">&nbsp;</span>
            </span>
          ))}
      </h1>
      <div className="hm">
        <Link
          className="btn cr mag"
          to="/products/$handle"
          params={{ handle: current.handle }}
          title="Open this product"
        >
          View piece <span className="mono" style={{ letterSpacing: '.05em' }}>{priceLabel}</span>
        </Link>
        <button
          className="btn nx mag"
          type="button"
          onClick={() => show(index + 1)}
          aria-label="Show next piece"
          title="Show next piece"
          disabled={total < 2}
        >
          Next piece
        </button>
      </div>
    </section>
  )
}
