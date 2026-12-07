import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { prefersReducedMotion } from '@/motion/smooth-scroll'

/**
 * The reference's pointer behaviours for product tiles and collection cards (temp/index.html 861-868), bound once for the
 * whole document exactly as the reference does it:
 *
 * - the hovered `.tile`/`.cat` rises 10 px and scales 1.025 on `elastic.out(1,.5)`; leaving settles it on
 *   `elastic.out(1,.6)` over 1.1s;
 * - its image slides up to 16 px against the pointer on `power3.out`, and `--gx`/`--gy` are written so `.glr`'s radial
 *   sheen follows the pointer;
 * - a pointerdown scales a tile to .97, and a pointerup that is not still hovering settles it.
 *
 * Two deliberate differences, both about not being wrong on a device without a pointer:
 * - it is skipped under reduced motion (the reference checks `RM` for its other effects but not this one; a hover that
 *   springs is exactly what that setting asks to avoid);
 * - it only runs on `(hover:hover)`, so a tap does not leave a card stuck 10 px high.
 */
export function useTileHover(): void {
  useEffect(() => {
    if (prefersReducedMotion()) return
    if (!window.matchMedia('(hover: hover)').matches) return

    let hot: HTMLElement | null = null
    let previousMagnetic: HTMLElement | null = null

    const settle = (target: HTMLElement) => {
      if (!target.isConnected) return
      gsap.to(target, { y: 0, scale: 1, duration: 1.1, ease: 'elastic.out(1,.6)', overwrite: 'auto' })
      const image = target.querySelector('img')
      if (image) gsap.to(image, { x: 0, y: 0, duration: 1.1, ease: 'elastic.out(1,.6)', overwrite: 'auto' })
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const target = (event.target as Element | null)?.closest<HTMLElement>('.tile, .cat') ?? null
      if (target !== hot) {
        if (hot) settle(hot)
        hot = target
        if (target) gsap.to(target, { y: -10, scale: 1.025, duration: 1, ease: 'elastic.out(1,.5)', overwrite: 'auto' })
      }
      if (target) {
        const rect = target.getBoundingClientRect()
        const x = (event.clientX - rect.left) / rect.width
        const y = (event.clientY - rect.top) / rect.height
        const image = target.querySelector('img')
        if (image) {
          gsap.to(image, { x: (0.5 - x) * 16, y: (0.5 - y) * 16, duration: 0.7, ease: 'power3.out', overwrite: 'auto' })
        }
        target.style.setProperty('--gx', `${x * 100}%`)
        target.style.setProperty('--gy', `${y * 100}%`)
      }

      // The design's magnetic buttons (`.mag`): a control leans toward the pointer by up to 32% / 40% of its half-size. The
      // cleanup only touches the element this event is actually over — never a swept list of every `.mag` on the document,
      // which during a route change can include nodes React is in the middle of removing (GSAP writing to one of those
      // desynchronises React's DOM and crashes the swap).
      const magnetic = (event.target as Element | null)?.closest<HTMLElement>('.mag') ?? null
      if (magnetic) {
        const rect = magnetic.getBoundingClientRect()
        gsap.to(magnetic, {
          x: (event.clientX - rect.left - rect.width / 2) * 0.32,
          y: (event.clientY - rect.top - rect.height / 2) * 0.4,
          duration: 0.5,
          ease: 'power3.out',
          overwrite: 'auto',
        })
        if (previousMagnetic && previousMagnetic !== magnetic) {
          gsap.to(previousMagnetic, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1,.4)', overwrite: 'auto' })
        }
        previousMagnetic = magnetic
      } else if (previousMagnetic) {
        gsap.to(previousMagnetic, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1,.4)', overwrite: 'auto' })
        previousMagnetic = null
      }
    }

    const onDown = (event: PointerEvent) => {
      const target = (event.target as Element | null)?.closest<HTMLElement>('.tile')
      // Only a tile that is still mounted: during a route change the click that starts it can fire on a tile React is already
      // removing, and animating that node makes React's later `removeChild` fail (GSAP holds a reference and re-inserts it).
      if (target?.isConnected) gsap.to(target, { scale: 0.97, duration: 0.3, ease: 'power3.out' })
    }
    const onUp = () => {
      if (hot?.matches(':hover')) return
      for (const tile of document.querySelectorAll<HTMLElement>('.tile')) {
        if (!tile.isConnected) continue
        gsap.to(tile, { scale: 1, duration: 0.9, ease: 'elastic.out(1,.6)' })
      }
    }
    // The reference forbids dragging the artwork and links (line 868).
    const onDrag = (event: DragEvent) => {
      if ((event.target as Element | null)?.closest('img, svg, a, .tile, .cat')) event.preventDefault()
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('dragstart', onDrag)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('dragstart', onDrag)
      // Settle anything still lifted or leaning, so a route change starts from a clean transform state.
      if (hot) gsap.killTweensOf(hot)
      if (previousMagnetic) gsap.killTweensOf(previousMagnetic)
      hot = null
      previousMagnetic = null
    }
  }, [])
}

/**
 * The category card's parallax (temp/index.html 815): the image drifts from `yPercent 6` to `-8` while the card crosses the
 * viewport, scrubbed to the scroll. One tween per image, killed with the section.
 */
export function useCategoryParallax(root: React.RefObject<HTMLElement | null>): void {
  const ref = useRef(root)
  ref.current = root
  useEffect(() => {
    if (prefersReducedMotion()) return
    const section = ref.current.current
    if (!section) return
    const images = [...section.querySelectorAll<HTMLElement>('.cat img')]
    if (images.length === 0) return
    const tweens = images.map((image) =>
      gsap.fromTo(
        image,
        { yPercent: 6 },
        {
          yPercent: -8,
          ease: 'sine.inOut',
          scrollTrigger: { trigger: image.closest('.cat'), start: 'top bottom', end: 'bottom top', scrub: true },
        },
      ),
    )
    return () => tweens.forEach((tween) => tween.kill())
  }, [])
}
