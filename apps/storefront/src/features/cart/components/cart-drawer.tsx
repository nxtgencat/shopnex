import { palette } from '@/styles/palette'
import { useEffect, useRef, useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Link } from '@tanstack/react-router'
import type { Cart, CartLine, CheckoutOptions, Shop } from '@shopnex/storefront-sdk'
import { gsap } from 'gsap'
import { Icon } from '@/components/ui/icon'
import { formatMoney } from '@/lib/domain/money'
import { discountState, freeShippingSignal, lineStatus } from '@/lib/domain/cart'
import { messageForError } from '@/data/api/errors'
import { accentFor, photoUrl, usableImage } from '@/lib/domain/tone'
import { prefersReducedMotion } from '@/motion/smooth-scroll'
import { usePageScrollLock } from '@/motion/smooth-scroll'

/**
 * The design's cart drawer (`.dr`): a full-height sheet from the right, its overlay, the line cards on the mesh, the
 * quantity steppers, the free-shipping signal, and the totals.
 *
 * The rules that matter:
 * - A line the API says is unavailable is shown with a reason and a remove button — never dropped from the summary.
 * - The free-shipping message comes from `checkout.options`, never from a threshold typed into the app.
 * - A discount that cannot apply stays visible with a remove button; the code field says which code is on the cart.
 * - The drawer traps focus and returns it to the trigger on close; Escape closes it; the page behind does not scroll.
 */
export function CartDrawer({
  open,
  onClose,
  cart,
  options,
  shop,
  onSetQuantity,
  onRemove,
  onApplyDiscount,
  onRemoveDiscount,
}: {
  open: boolean
  onClose: () => void
  cart: Cart | null
  options: CheckoutOptions | null
  shop: Pick<Shop, 'currencyCode' | 'languageCode'> | null
  onSetQuantity: (lineId: string, quantity: number) => Promise<void>
  onRemove: (lineId: string) => Promise<void>
  onApplyDiscount: (code: string) => Promise<void>
  onRemoveDiscount: () => Promise<void>
}) {
  const [code, setCode] = useState('')
  const [applyingCode, setApplyingCode] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)
  const [sheet, setSheet] = useState<HTMLDivElement | null>(null)
  const [overlay, setOverlay] = useState<HTMLDivElement | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  usePageScrollLock(open)
  const language = shop?.languageCode
  const lines = cart?.lines ?? []
  const signal = freeShippingSignal(options?.shippingRates ?? [])
  const discount = cart ? discountState(cart) : null

  // Open/close motion, exactly the reference's: the overlay fades, the sheet springs from `x: 102%` with `expo.out` 0.8.
  useEffect(() => {
    if (!sheet || !overlay) return
    const reduced = prefersReducedMotion()
    if (open) {
      overlay.classList.toggle('on', true)
      if (reduced) {
        gsap.set(sheet, { x: 0, xPercent: 0 })
        gsap.set(overlay, { opacity: 1 })
      } else {
        gsap.to(overlay, { opacity: 1, duration: 0.5, ease: 'power3.out' })
        gsap.fromTo(sheet, { xPercent: 0, x: '102%' }, { xPercent: 0, x: 0, duration: 0.8, ease: 'expo.out' })
      }
    } else {
      overlay.classList.toggle('on', false)
      gsap.set(overlay, { opacity: 0 })
      gsap.set(sheet, { x: '102%', xPercent: 0 })
    }
    return () => {
      gsap.killTweensOf([sheet, overlay])
    }
  }, [open, sheet, overlay])

  const subtotal = cart?.cost.subtotalAmount
  const total = cart?.cost.totalAmount

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose() }} modal="trap-focus">
      <Dialog.Portal keepMounted>
        <Dialog.Backdrop className="ov" ref={setOverlay} />
        <Dialog.Popup id="dr" aria-label="Cart" ref={setSheet} initialFocus={closeRef}>
        <div className="dh">
          <h3 className="disp">
            Cart <span className="mono">{cart?.totalQuantity ?? 0} item{cart?.totalQuantity === 1 ? '' : 's'}</span>
          </h3>
          <Dialog.Close ref={closeRef} className="cx" aria-label="Close cart">
            <Icon name="close" size={20} />
          </Dialog.Close>
        </div>

        <div className="dl">
          {lines.length === 0 ? (
            <div className="empty">
              <h3 className="disp">Nothing here yet</h3>
              <Link className="btn" to="/shop" onClick={onClose}>
                Browse the shop
              </Link>
            </div>
          ) : (
            lines.map((line) => (
              <CartLineRow
                key={line.id}
                line={line}
                language={language}
                onSetQuantity={onSetQuantity}
                onRemove={onRemove}
              />
            ))
          )}
        </div>

        {lines.length > 0 ? (
          <div className="df">
            {signal ? (
              <p className="mono">
                {signal.kind === 'unlocked'
                  ? 'Free shipping unlocked'
                  : `${signal.title} · ${formatMoney(signal.price, language)}`}
              </p>
            ) : null}

            {discount?.code ? (
              <p className="mono">
                Code {discount.code}
                {discount.applicable ? '' : ' — not available on this order'}
                <button type="button" className="lnk mono" onClick={() => void onRemoveDiscount()}>
                  Remove
                </button>
              </p>
            ) : (
              <form
                className="f"
                style={{ marginBottom: 8 }}
                onSubmit={(event) => {
                  event.preventDefault()
                  if (!code.trim() || applyingCode) return
                  setApplyingCode(true)
                  setCodeError(null)
                  void onApplyDiscount(code)
                    .then(() => setCode(''))
                    .catch((error: unknown) => setCodeError(messageForError(error)))
                    .finally(() => setApplyingCode(false))
                }}
              >
                <input
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  aria-label="Discount code"
                  placeholder="Discount code"
                  autoComplete="off"
                />
                <button className="btn ol" type="submit" disabled={applyingCode || !code.trim()}>
                  Apply
                </button>
                {codeError ? <p className="field-error">{codeError}</p> : null}
              </form>
            )}

            <div className="tot">
              <div>
                <span>Subtotal</span>
                <b>{subtotal ? formatMoney(subtotal, language) : ''}</b>
              </div>
              <div>
                <span>Total</span>
                <b>{total ? formatMoney(total, language) : ''}</b>
              </div>
            </div>
            <div className="dbt">
              <Link className="btn pri mag" to="/checkout" onClick={onClose}>
                Checkout
              </Link>
              <Link className="btn ol" to="/cart" onClick={onClose}>
                View full cart
              </Link>
            </div>
          </div>
        ) : null}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function CartLineRow({
  line,
  language,
  onSetQuantity,
  onRemove,
}: {
  line: CartLine
  language?: string
  onSetQuantity: (lineId: string, quantity: number) => Promise<void>
  onRemove: (lineId: string) => Promise<void>
}) {
  const status = lineStatus(line)
  const product = line.merchandise.product
  // The cart line carries its own image (the variant's, else the product's featured image); the product in a cart line is
  // only an id, handle and title, so this is the one image available — and it is the right one.
  const image = usableImage(line.merchandise.image?.url) ? line.merchandise.image : null
  const selected = line.merchandise.selectedOptions.map((option) => option.value).join(' · ')

  return (
    <div className="ci" style={status.problem ? { opacity: 0.7 } : undefined}>
      <div className="ct mesh" style={{ '--c': accentFor({ handle: line.merchandise.product.handle }) } as React.CSSProperties}>
        {image ? <img src={photoUrl(image.url)} alt="" /> : null}
      </div>
      <div className="cb">
        <div className="ch2">
          <b>{product.title}</b>
          <button type="button" className="rm" onClick={() => void onRemove(line.id)} aria-label={`Remove ${product.title}`}>
            <Icon name="close" size={14} />
          </button>
        </div>
        {selected ? <span className="mono">{selected}</span> : null}
        {status.problem === 'unavailable' ? (
          <span className="mono" style={{ color: palette.error }}>
            No longer available — remove it to continue
          </span>
        ) : null}
        <div className="cf">
          <div className="sm">
            <button
              type="button"
              onClick={() => void onSetQuantity(line.id, Math.max(0, line.quantity - 1))}
              aria-label="Less"
            >
              <Icon name="less" />
            </button>
            <span>{line.quantity}</span>
            <button type="button" onClick={() => void onSetQuantity(line.id, Math.min(999, line.quantity + 1))} aria-label="More">
              <Icon name="more" />
            </button>
          </div>
          <b className="mono">{formatMoney(line.cost.totalAmount, language)}</b>
        </div>
      </div>
    </div>
  )
}
