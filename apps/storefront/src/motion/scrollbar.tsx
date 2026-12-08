import { useEffect, useRef } from 'react'

/**
 * The reference's floating scrollbar: a thin thumb that appears while the page moves and fades a second later, can be
 * dragged, and disappears entirely when there is nothing to scroll. Native scrollbars are hidden in the design's CSS, so
 * this is the only scroll affordance — it must work with a pointer and must not trap the page.
 */
export function Scrollbar() {
  const thumbRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const thumb = thumbRef.current
    if (!thumb) return
    const root = document.documentElement
    const PAD = 4
    let span = 1
    let max = 0
    let frame = 0
    let fadeTimer: ReturnType<typeof setTimeout> | undefined
    let drag: { startY: number; startScroll: number } | null = null

    const y = () => window.scrollY || root.scrollTop
    const scrollTo = (value: number) => {
      const lenis = (window as Window & { lenisI?: { scrollTo(v: number, o: object): void } }).lenisI
      if (lenis) lenis.scrollTo(value, { immediate: true })
      else window.scrollTo(0, value)
    }

    function measure() {
      const viewport = window.innerHeight
      const height = root.scrollHeight
      max = height - viewport
      if (max <= 2) {
        thumb!.style.display = 'none'
        return
      }
      thumb!.style.display = 'block'
      const size = Math.max(48, Math.round((viewport * viewport) / height))
      span = viewport - size - PAD * 2
      thumb!.style.height = `${size}px`
      position()
    }

    function position() {
      frame = 0
      if (max <= 2) return
      const progress = Math.min(1, Math.max(0, y() / max))
      thumb!.style.transform = `translateY(${PAD + span * progress}px)`
    }

    function flash() {
      thumb!.classList.add('show')
      clearTimeout(fadeTimer)
      fadeTimer = setTimeout(() => thumb!.classList.remove('show'), 1000)
    }

    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(position)
      flash()
    }
    const onResize = () => measure()

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    observer?.observe(document.body)

    const onDown = (event: PointerEvent) => {
      drag = { startY: event.clientY, startScroll: y() }
      thumb!.classList.add('drag')
      thumb!.setPointerCapture(event.pointerId)
      event.preventDefault()
    }
    const onMove = (event: PointerEvent) => {
      if (!drag) return
      scrollTo(drag.startScroll + (event.clientY - drag.startY) * (max / Math.max(1, span)))
    }
    const onUp = () => {
      drag = null
      thumb!.classList.remove('drag')
    }

    thumb.addEventListener('pointerdown', onDown)
    thumb.addEventListener('pointermove', onMove)
    thumb.addEventListener('pointerup', onUp)
    thumb.addEventListener('pointercancel', onUp)

    measure()

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      observer?.disconnect()
      cancelAnimationFrame(frame)
      clearTimeout(fadeTimer)
      thumb.removeEventListener('pointerdown', onDown)
      thumb.removeEventListener('pointermove', onMove)
      thumb.removeEventListener('pointerup', onUp)
      thumb.removeEventListener('pointercancel', onUp)
    }
  }, [])

  return <div id="sbt" ref={thumbRef} aria-hidden="true" />
}
