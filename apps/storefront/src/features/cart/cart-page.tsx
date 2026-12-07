import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Cart, CartLine, CheckoutOptions, Product, Shop } from '@shopnex/storefront-sdk'
import { Icon } from '@/components/ui/icon'
import { formatMoney } from '@/lib/domain/money'
import { discountState, freeShippingSignal, lineStatus } from '@/lib/domain/cart'
import { accentFor, photoUrl, usableImage } from '@/lib/domain/tone'
import { messageForError } from '@/lib/api/errors'
import { SplitHeading } from '@/motion/split-headings'

/**
 * `/cart` — the full cart page: the same lines as the drawer, with more room for the discount field, the summary, and a
 * grid of other pieces to add.
 *
 * It is client-rendered on purpose: the cart's credential is the browser-held token, and a server-rendered cart would mean
 * sending that token to the server, which this app never does.
 */
export function CartPage({
  cart,
  options,
  shop,
  suggestions,
  loading,
  error,
  onSetQuantity,
  onRemove,
  onApplyDiscount,
  onRemoveDiscount,
}: {
  cart: Cart | null
  options: CheckoutOptions | null
  shop: Pick<Shop, 'currencyCode' | 'languageCode'> | null
  suggestions: Product[]
  loading: boolean
  error: string | null
  onSetQuantity: (lineId: string, quantity: number) => Promise<void>
  onRemove: (lineId: string) => Promise<void>
  onApplyDiscount: (code: string) => Promise<void>
  onRemoveDiscount: () => Promise<void>
}) {
  const language = shop?.languageCode
  const lines = cart?.lines ?? []
  const signal = freeShippingSignal(options?.shippingRates ?? [])
  const discount = cart ? discountState(cart) : null

  return (
    <>
      <section className="ph mesh" style={{ '--c': '#d1a45f' } as React.CSSProperties}>
        <div className="reveal mesh" />
        <div className="rings" />
        <div className="crm">
          <Link className="back" to="/shop" aria-label="Back to the shop">
            <Icon name="arrowLeft" />
          </Link>
          <nav aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <i>/</i>
            <Link to="/shop">Shop</Link>
            <i>/</i>
            <span>Cart</span>
          </nav>
        </div>
        <SplitHeading as="h1" className="disp h1" text="Your cart" />
      </section>

      <div className="pg">
        {lines.length === 0 ? (
          <div className="empty-state">
            <SplitHeading className="disp big2" text="Your cart is empty" />
            <p>Nothing added yet. The shop is one click away.</p>
            <Link className="btn pri" to="/shop">
              Browse the shop
            </Link>
          </div>
        ) : (
          <div className="two">
            <div className="card2">
              <div className="lst" style={{ margin: 0, gap: 0 }}>
                {lines.map((line) => (
                  <CartRow
                    key={line.id}
                    line={line}
                    language={language}
                    onSetQuantity={onSetQuantity}
                    onRemove={onRemove}
                  />
                ))}
              </div>
            </div>

            <aside className="card2 stk">
              <h3 className="disp" style={{ marginBottom: 14 }}>
                Summary
              </h3>
              {signal ? (
                <p className="mono" style={{ marginBottom: 10 }}>
                  {signal.kind === 'unlocked'
                    ? 'Free shipping unlocked'
                    : `${signal.title} · ${formatMoney(signal.price, language)}`}
                </p>
              ) : null}
              <DiscountField
                code={discount?.code ?? null}
                applicable={discount?.applicable ?? true}
                onApply={onApplyDiscount}
                onRemove={onRemoveDiscount}
              />
              <div className="tot">
                <div>
                  <span>Subtotal</span>
                  <b>{cart?.cost.subtotalAmount ? formatMoney(cart.cost.subtotalAmount, language) : ''}</b>
                </div>
                {cart && cart.discountAllocations.length > 0 ? (
                  <div>
                    <span>Discount</span>
                    <b>
                      −
                      {formatMoney(
                        {
                          amountMinor: cart.discountAllocations.reduce(
                            (total, allocation) => total + allocation.discountedAmount.amountMinor,
                            0,
                          ),
                          currencyCode: cart.cost.totalAmount.currencyCode,
                        },
                        language,
                      )}
                    </b>
                  </div>
                ) : null}
                <div>
                  <span>Total</span>
                  <b>{cart?.cost.totalAmount ? formatMoney(cart.cost.totalAmount, language) : ''}</b>
                </div>
              </div>
              {loading ? <p className="mono">Updating…</p> : null}
              {error ? <p className="field-error">{error}</p> : null}
              <div className="dskt" style={{ marginTop: 18 }}>
                <Link className="btn pri" to="/checkout">
                  Checkout
                </Link>
                <Link className="btn ol" to="/shop">
                  Continue shopping
                </Link>
              </div>
            </aside>
          </div>
        )}

        {suggestions.length > 0 ? (
          <section style={{ paddingTop: 64 }}>
            <SplitHeading className="disp big2" text="Add something" />
            <div className="grid">
              {suggestions.slice(0, 4).map((product) => (
                <article className="tile" key={product.id} style={{ '--c': accentFor(product) } as React.CSSProperties}>
                  <Link to="/products/$handle" params={{ handle: product.handle }} className="tl">
                    <div className="tm mesh">
                      {usableImage(product.featuredImage?.url) ? (
                        <img
                          src={photoUrl(product.featuredImage.url)}
                          alt={product.featuredImage.altText ?? product.title}
                          loading="lazy"
                        />
                      ) : null}
                      <i className="glr" />
                    </div>
                    <div className="tb">
                      <b className="disp">{product.title}</b>
                      <em>{formatMoney(product.priceRange.minVariantPrice, language)}</em>
                      <span className="mono">{product.productType || product.vendor || ''}</span>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </>
  )
}

function CartRow({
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
  const image = usableImage(line.merchandise.image?.url) ? line.merchandise.image : null
  const selected = line.merchandise.selectedOptions.map((option) => option.value).join(' · ')

  return (
    <div className="ci" style={status.problem ? { opacity: 0.7 } : undefined}>
      <div className="ct mesh" style={{ '--c': accentFor({ handle: line.merchandise.product.handle }) } as React.CSSProperties}>
        {image ? <img src={photoUrl(image.url)} alt="" /> : null}
      </div>
      <div className="cb">
        <div className="ch2">
          <Link to="/products/$handle" params={{ handle: line.merchandise.product.handle }}>
            <b>{line.merchandise.product.title}</b>
          </Link>
          <button
            type="button"
            className="rm"
            onClick={() => void onRemove(line.id)}
            aria-label={`Remove ${line.merchandise.product.title}`}
          >
            <Icon name="close" size={14} />
          </button>
        </div>
        {selected ? <span className="mono">{selected}</span> : null}
        {status.problem === 'unavailable' ? (
          <span className="mono" style={{ color: '#b3261e' }}>
            No longer available — remove it to continue
          </span>
        ) : null}
        <div className="cf">
          <div className="sm">
            <button type="button" onClick={() => void onSetQuantity(line.id, Math.max(0, line.quantity - 1))} aria-label="Less">
              <Icon name="less" />
            </button>
            <span>{line.quantity}</span>
            <button
              type="button"
              onClick={() => void onSetQuantity(line.id, Math.min(999, line.quantity + 1))}
              aria-label="More"
            >
              <Icon name="more" />
            </button>
          </div>
          <b className="mono">{formatMoney(line.cost.totalAmount, language)}</b>
        </div>
      </div>
    </div>
  )
}

function DiscountField({
  code,
  applicable,
  onApply,
  onRemove,
}: {
  code: string | null
  applicable: boolean
  onApply: (code: string) => Promise<void>
  onRemove: () => Promise<void>
}) {
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  if (code) {
    return (
      <div className="mono" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        <span>
          Code {code}
          {applicable ? '' : ' — not available on this order'}
        </span>
        <button
          type="button"
          className="lnk"
          onClick={() => {
            setBusy(true)
            void onRemove()
              .catch((error: unknown) => setMessage(messageForError(error)))
              .finally(() => setBusy(false))
          }}
          disabled={busy}
        >
          Remove
        </button>
      </div>
    )
  }

  return (
    <form
      className="f"
      style={{ marginBottom: 12 }}
      onSubmit={(event) => {
        event.preventDefault()
        if (!value.trim()) return
        setBusy(true)
        setMessage(null)
        void onApply(value)
          .then(() => setValue(''))
          .catch((error: unknown) => setMessage(messageForError(error)))
          .finally(() => setBusy(false))
      }}
    >
      <label className="fd w" style={{ flex: 1 }}>
        <span className="mono">Discount code</span>
        <input value={value} onChange={(event) => setValue(event.target.value)} aria-label="Discount code" autoComplete="off" />
      </label>
      <button className={`btn ol${busy ? ' ld' : ''}`} type="submit" disabled={busy || !value.trim()}>
        Apply
      </button>
      {message ? <p className="field-error">{message}</p> : null}
    </form>
  )
}
