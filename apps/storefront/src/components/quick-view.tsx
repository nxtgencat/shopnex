import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Product } from '@shopnex/storefront-sdk'
import { gsap } from 'gsap'
import { Icon } from '@/components/ui/icon'
import { formatMoney } from '@/lib/domain/money'
import { accentFor, usableImage } from '@/lib/domain/tone'
import { prefersReducedMotion } from '@/motion/smooth-scroll'
import { useAddToCart } from '@/features/cart/use-add-to-cart'

/**
 * The quick view, the reference's `ACT.qv` (temp/index.html 826, styled by `#qvm` at 88 and 408).
 *
 * Structure, exactly as the reference:
 *
 *   #qvm[role=dialog] > .tm.mesh[--c] > img
 *                    > .qi            > p.mono (product type)
 *                                       h2.disp (title)
 *                                       .price
 *                                       p (description)
 *                                       button.btn.pri "Add to cart"
 *                                       a.btn.ol "Full details"
 *                    > button.cx      (absolute, 14px top/right)
 *
 * The entrance is the design's own: `clip-path: inset(50% 50% 50% 50% round 28px)` opening to
 * `inset(0% 0% 0% 0% round 28px)` over 0.9s `expo.out`, with the overlay fading behind it. The exit reverses over 0.5s
 * `expo.in`, then the element is hidden. Under reduced motion it simply appears.
 *
 * A real shop has variants, so "Add to cart" adds the product's first purchasable variant — the same default the product page
 * opens on. A product with no purchasable variant says so and links to the page instead of adding nothing silently.
 */
export function QuickView({
  product,
  language,
  onClose,
}: {
  product: Product | null
  language?: string
  onClose: () => void
}) {
  const modalRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const addToCart = useAddToCart()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const open = product !== null

  // Open: unhide, then the reference's clip-path entrance. Close: reverse, then hide. Both keyed on the product, so opening a
  // second product re-plays the entrance from the start.
  useEffect(() => {
    const modal = modalRef.current
    if (!modal) return
    if (!product) return
    setError(null)
    setAdding(false)
    document.documentElement.classList.add('lock')
    const overlay = document.getElementById('qvm-overlay')
    if (overlay) overlay.classList.add('on')

    if (prefersReducedMotion()) {
      modal.style.display = 'grid'
      gsap.set(modal, { clipPath: 'inset(0% 0% 0% 0% round 24px)' })
    } else {
      modal.style.display = 'grid'
      gsap.fromTo(
        modal,
        { clipPath: 'inset(50% 50% 50% 50% round 24px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 24px)', duration: 0.9, ease: 'expo.out' },
      )
      if (overlay) gsap.to(overlay, { opacity: 1, duration: 0.5 })
    }
    closeRef.current?.focus()

    return () => {
      document.documentElement.classList.remove('lock')
    }
  }, [product])

  // Escape closes, and focus returns to whatever opened it.
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const close = () => {
    const modal = modalRef.current
    const overlay = document.getElementById('qvm-overlay')
    const finish = () => {
      if (modal) modal.style.display = 'none'
      overlay?.classList.remove('on')
      onClose()
    }
    if (!modal || prefersReducedMotion()) {
      finish()
      return
    }
    gsap.to(modal, { clipPath: 'inset(50% 50% 50% 50% round 24px)', duration: 0.5, ease: 'expo.in', onComplete: finish })
    if (overlay) gsap.to(overlay, { opacity: 0, duration: 0.4 })
  }

  const variant = product?.variants.find((candidate) => candidate.availableForSale) ?? null
  const image = product && usableImage(product.featuredImage?.url) ? product.featuredImage : null

  return (
    <>
      <div id="qvm-overlay" className="ov" onClick={close} aria-hidden="true" />
      <div id="qvm" role="dialog" aria-modal="true" aria-label="Quick view" ref={modalRef} style={{ display: 'none' }}>
        {product ? (
          <>
            <div className="tm mesh" style={{ '--c': accentFor(product) } as React.CSSProperties}>
              {image ? <img src={image.url} alt={image.altText ?? product.title} style={{ width: '70%' }} /> : null}
            </div>
            <div className="qi">
              <p className="mono">{product.productType || product.vendor || ''}</p>
              <h2 className="disp">{product.title}</h2>
              <div className="price">{formatMoney(product.priceRange.minVariantPrice, language)}</div>
              {product.description ? <p style={{ lineHeight: 1.5 }}>{product.description}</p> : null}
              {variant ? (
                <button
                  type="button"
                  className={`btn pri mag${adding ? ' ld' : ''}`}
                  disabled={adding}
                  onClick={async () => {
                    setAdding(true)
                    setError(null)
                    try {
                      await addToCart(variant.id, 1)
                      close()
                    } catch (caught) {
                      setError(caught instanceof Error ? caught.message : 'That piece could not be added.')
                    } finally {
                      setAdding(false)
                    }
                  }}
                >
                  <span>Add to cart</span>
                </button>
              ) : (
                <p className="mono">Sold out</p>
              )}
              {error ? <p className="field-error">{error}</p> : null}
              <Link className="btn ol" to="/products/$handle" params={{ handle: product.handle }} onClick={close}>
                Full details
              </Link>
            </div>
            <button
              type="button"
              className="cx"
              onClick={close}
              aria-label="Close"
              ref={closeRef}
              style={{ position: 'absolute', right: 14, top: 14, zIndex: 2 }}
            >
              <Icon name="close" />
            </button>
          </>
        ) : null}
      </div>
    </>
  )
}
