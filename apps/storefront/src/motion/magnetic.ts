import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { prefersReducedMotion } from '@/motion/smooth-scroll'

/**
 * The reference's magnetic pull: a pointer near a control draws it toward the cursor by a few pixels, and it springs
 * back when the pointer leaves. The strength is deliberately small (0.18 of the offset, capped at 8 px) because the
 * design uses it as a hint of weight, not as a gimmick. Touch devices and reduced motion get nothing.
 */
export function useMagnetic<T extends HTMLElement>(strength = 0.18, cap = 8) {
  const ref = useRef<T>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    if (prefersReducedMotion()) return
    if (typeof window === 'undefined' || !window.matchMedia('(hover: hover)').matches) return

    const move = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect()
      const dx = event.clientX - (rect.left + rect.width / 2)
      const dy = event.clientY - (rect.top + rect.height / 2)
      gsap.to(element, {
        x: gsap.utils.clamp(-cap, cap, dx * strength),
        y: gsap.utils.clamp(-cap, cap, dy * strength),
        duration: 0.6,
        ease: 'expo.out',
        overwrite: 'auto',
      })
    }
    const leave = () => {
      gsap.to(element, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' })
    }

    element.addEventListener('pointermove', move)
    element.addEventListener('pointerleave', leave)
    element.addEventListener('blur', leave)
    return () => {
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerleave', leave)
      element.removeEventListener('blur', leave)
      gsap.killTweensOf(element)
    }
  }, [strength, cap])

  return ref
}
