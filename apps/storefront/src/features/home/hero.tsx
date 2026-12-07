import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Product } from '@shopnex/storefront-sdk'
import { Link } from '@tanstack/react-router'
import { gsap } from 'gsap'
import { Icon } from '@/components/ui/icon'
import { formatMoney } from '@/lib/domain/money'
import { accentFor, usableImage } from '@/lib/domain/tone'
import { prefersReducedMotion } from '@/motion/smooth-scroll'

const ROTATE_MS = 5600

/**
 * The home hero, in the reference's current shape (temp/index.html 722 + 751-757, styled by `.hero` 29-35 and every `#hero`
 * rule in v8/v12/§437).
 *
 * The one structural fact that makes this the design: the section is `id="hero"`, and the design's whole hero layout lives
 * in `#hero` rules — a flex column with `--top` padding, a stage that flexes to fill, a title that flows after it, and a
 * count pinned to the top-right. `.hero` alone is only the mesh box. Without the id, the section renders as an empty
 * full-screen mesh with an absolutely positioned title, which is not the design.
 *
 * Behaviours, all from the reference:
 * - The title is split per character (`chars()`), each in `.w > .ch`, rising from `yPercent 115` at `.025` stagger over
 *   1.1s `expo.out`. It is **not** uppercased in JS: v12 removed `text-transform` from `.disp`, so the product's own name
 *   ("Ripple Vase") is the design's current look.
 * - The object is the product's own image inside `.obj > .fl`, leaning with the pointer by up to 16 px / 3.5°, and floating
 *   on `sin(t*1.1)*7` px and `sin(t*0.6)*2.2°`.
 * - A mesh wipe (`.reveal`, circle 0 → 150% at 50% 62%, 1.15s `expo.inOut`) plays between products.
 * - It advances every 5600 ms, on "Next piece", and on a horizontal swipe over 50 px; a manual move restarts the timer.
 * - Every product's colour is its own accent, from server data.
 */
export function Hero({ products }: { products: Product[]; language?: string }) {
  const [index, setIndex] = useState(0)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const current = products[index]
  const total = products.length

  const show = useCallback(
    (next: number) => {
      if (total === 0) return
      setIndex(((next % total) + total) % total)
    },
    [total],
  )

  // The reference's `rst()`: clear the timer, then rotate every 5600 ms unless motion is reduced.
  const restart = useCallback(() => {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
    if (total < 2 || prefersReducedMotion()) return
    timer.current = setInterval(() => setIndex((i) => (i + 1) % total), ROTATE_MS)
  }, [total])

  useEffect(() => {
    restart()
    return () => {
      if (timer.current) clearInterval(timer.current)
    }
  }, [restart])

  // The character reveal and the mesh wipe, keyed on the product.
  useEffect(() => {
    if (!current) return
    const title = titleRef.current
    const hero = heroRef.current
    if (!title || !hero) return
    const colour = accentFor(current)
    const reveal = hero.querySelector<HTMLElement>('.reveal')

    if (prefersReducedMotion()) {
      hero.style.setProperty('--c', colour)
      gsap.set(title.querySelectorAll('.ch'), { yPercent: 0 })
      return
    }

    hero.classList.add('is-revealing')
    if (reveal) {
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
            hero.classList.remove('is-revealing')
          },
        },
      )
    } else {
      hero.style.setProperty('--c', colour)
    }

    gsap.fromTo(
      title.querySelectorAll('.ch'),
      { yPercent: 115 },
      { yPercent: 0, stagger: 0.025, duration: 1.1, ease: 'expo.out', overwrite: true },
    )
  }, [current])

  // The object's entrance: `scale .001 → 1` over 1.4s `elastic.out(1,.6)`, rotated from -26° over 1.8s `expo.out`.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const object = stage.querySelector<HTMLElement>('.obj')
    if (!object) return
    if (prefersReducedMotion()) {
      gsap.set(object, { scale: 1, rotation: 0 })
      return
    }
    gsap.fromTo(object, { scale: 0.001 }, { scale: 1, duration: 1.4, ease: 'elastic.out(1,.6)', delay: 0.3 })
    gsap.fromTo(object, { rotation: -26 }, { rotation: 0, duration: 1.8, ease: 'expo.out', delay: 0.3 })
  }, [])

  // The pointer lean: `M` smoothed at .07, applied to `.fl` inside the object.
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
    const start = performance.now()
    const tick = () => {
      position.x += (target.x - position.x) * 0.07
      position.y += (target.y - position.y) * 0.07
      const t = (performance.now() - start) / 1000
      const float = Math.sin(t * 1.1) * 7
      const tilt = Math.sin(t * 0.6) * 2.2
      const layer = stage.querySelector<HTMLElement>('.fl')
      if (layer) {
        layer.style.transform = `translate(${(position.x * 16).toFixed(2)}px,${(float + position.y * 8).toFixed(2)}px) rotate(${(tilt + position.x * 3.5).toFixed(2)}deg)`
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
    return formatMoney(current.priceRange.minVariantPrice)
  }, [current])

/** The reference's swipe on `.stage`: 50 px moves one product either way, then restarts the timer. */
  const swipeStart = useRef<number | null>(null)
  const onPointerDown = (event: React.PointerEvent) => {
    swipeStart.current = event.clientX
  }
  const onPointerUp = (event: React.PointerEvent) => {
    if (swipeStart.current === null) return
    const delta = event.clientX - swipeStart.current
    swipeStart.current = null
    if (Math.abs(delta) > 50) {
      show(index + (delta < 0 ? 1 : -1))
      restart()
    }
  }

  if (!current) {
    return (
      <section className="hero mesh" id="hero" style={{ '--c': '#a3203a' } as React.CSSProperties}>
        <div className="rings" />
        <div className="empty" style={{ position: 'relative', zIndex: 2, margin: 'auto' }}>
          <h1 className="disp">Nothing here yet</h1>
          <p className="lead">The shop has not published a product.</p>
          <Link className="btn cr" to="/shop">
            Browse the shop
          </Link>
        </div>
      </section>
    )
  }

  const image = usableImage(current.featuredImage?.url) ? current.featuredImage : null
  const colour = accentFor(current)

  return (
    <section
      ref={heroRef}
      className="hero mesh"
      id="hero"
      style={{ '--c': colour } as React.CSSProperties}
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
        {current.title.split(' ').map((word, wordIndex) => (
          <span className="w" key={`${word}-${wordIndex}`}>
            {[...word].map((character, characterIndex) => (
              <span className="ch" key={`${character}-${characterIndex}`}>
                {character}
              </span>
            ))}
            {/* The reference's splitter keeps a trailing space inside each word wrapper so words stay separate. JSX trims
                a literal space child, so it is written as the entity the browser will lay out. */}
            <span className="ch">{'\u00A0'}</span>
          </span>
        ))}
      </h1>
      <div className="hm">
        <Link className="btn cr mag" to="/products/$handle" params={{ handle: current.handle }} title="Open this product">
          View piece <span className="mono" style={{ letterSpacing: '.05em' }}>{priceLabel}</span>
        </Link>
        <button
          className="btn nx mag"
          type="button"
          onClick={() => {
            show(index + 1)
            restart()
          }}
          aria-label="Show next piece"
          title="Show next piece"
          disabled={total < 2}
        >
          Next piece <Icon name="arrowRight" />
        </button>
      </div>
    </section>
  )
}
