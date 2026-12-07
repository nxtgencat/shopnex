import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { cartToken } from '@/lib/auth'
import { browserClient } from '@/lib/api/shopnex'
import { useCheckoutStatus } from '@/features/checkout/use-checkout-status'
import { formatMoney } from '@/lib/domain/money'
import { photoUrl } from '@/lib/domain/tone'
import { orderStatusLabel } from '@/lib/domain/order'

/**
 * `/payment/status` — where a payment provider sends the buyer back.
 *
 * The order exists before the money does, so this page waits for the **payment**, not for an order to appear. It polls
 * by cart token (so a guest works too) and says what the API says: never "paid" from the redirect itself.
 *
 * The path names what the page does, not a result: it reports the payment's state, which may be paid, pending, or
 * declined. It is not `/checkout/*` (the admin's Caddy owns that) and not `/orders/*` (the order record).
 */
export const Route = createFileRoute('/payment/status')({
  head: () => ({ meta: [{ title: 'Your order' }, { name: 'robots', content: 'noindex' }] }),
  component: OrderReturn,
})

function OrderReturn() {
  const navigate = useNavigate()
  // The token lives in localStorage, which the server does not have: read it after mount so the served HTML and the
  // first client paint agree, instead of hydrating "Which order?" over a browser that has one.
  const [token, setToken] = useState<string | null>(null)
  useEffect(() => setToken(cartToken.get()), [])
  const { status, loading, settled, retryable } = useCheckoutStatus(token)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The token has done its job once the order settles; until then it is the only way back to it.
  useEffect(() => {
    if (token && settled) cartToken.clear()
  }, [token, settled])

  const order = status?.order ?? null
  const payment = status?.payment ?? null
  const label = order ? orderStatusLabel({ ...order, paymentMethod: order.paymentMethod }) : null

  async function retry() {
    if (!token) return
    setStarting(true)
    setError(null)
    try {
      const result = await browserClient().checkout.retry({ cartId: token })
      if (result.paymentUrl) {
        window.location.assign(result.paymentUrl)
        return
      }
      setError(result.error ?? 'The payment could not be started. Try again in a moment.')
    } catch {
      setError('The payment could not be started. Try again in a moment.')
    }
    setStarting(false)
  }

  // Before the token is read (the first paint, and SSR) there is nothing to say yet. Saying "Which order?" there would
  // be wrong for every browser that does have one, and would hydrate over itself.
  if (!token) {
    if (loading || typeof window === 'undefined') {
      return (
        <div className="pg" style={{ paddingTop: 'var(--top)' }}>
          <div className="empty-state">
            <h1 className="disp big2">Your payment</h1>
          </div>
        </div>
      )
    }
    return (
      <>
        <section className="ph mesh" style={{ '--c': '#d1a45f' } as React.CSSProperties}>
          <div className="reveal mesh" />
          <div className="rings" />
          <h1 className="disp h1">Payment</h1>
        </section>
        <div className="pg">
          <div className="empty-state">
            <h2 className="disp big2">Which order?</h2>
            <p>
              This browser no longer has the checkout it came from. Sign in with the email you used and your order
              appears with its real payment state.
            </p>
            <div className="ar" style={{ justifyContent: 'center' }}>
              <Link className="btn pri" to="/account">
                Your orders
              </Link>
              <Link className="btn ol" to="/shop">
                Keep shopping
              </Link>
            </div>
          </div>
        </div>
      </>
    )
  }

  if (loading || !status) {
    return (
      <div className="pg" style={{ paddingTop: 'var(--top)' }}>
        <div className="empty-state">
          <h1 className="disp big2">Confirming your payment…</h1>
          <p>This page updates by itself. You can leave it open; it will not charge you twice.</p>
        </div>
        <div className="skeleton" style={{ height: 220, maxWidth: 640, margin: '0 auto' }} />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="pg" style={{ paddingTop: 'var(--top)' }}>
        <div className="empty-state">
          <h1 className="disp big2">No order yet</h1>
          <p>This checkout has not been placed. Your cart is still there if you want to finish it.</p>
          <div className="ar" style={{ justifyContent: 'center' }}>
            <Link className="btn pri" to="/cart">
              Back to the cart
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const waiting = payment?.status === 'pending'

  return (
    <>
      <section className="hero mesh ohr" style={{ '--c': '#a3203a' } as React.CSSProperties}>
        <div className="rings" />
        <h1 className="title disp">
          {order.cancelledAt ? 'Order cancelled' : waiting ? 'Confirming your payment' : 'Your order'}
        </h1>
      </section>

      <div className="pg">
        <div className="card2" style={{ maxWidth: 760, margin: '0 auto' }}>
          <p className="mono" style={{ marginBottom: 14 }}>
            Order #{order.orderNumber}
          </p>

          {waiting ? (
            <p style={{ marginBottom: 14 }}>
              Waiting for the shop to confirm your payment. Total due {formatMoney(order.totalPrice)}. This page updates
              by itself.
            </p>
          ) : null}

          {payment?.error && !waiting ? (
            <p className="field-error" style={{ marginBottom: 14 }}>
              {payment.error}
            </p>
          ) : null}

          {order.cancelledAt ? (
            <p style={{ marginBottom: 14 }}>
              This order was cancelled because the payment was not completed. Nothing was charged. Shop again whenever
              you like.
            </p>
          ) : null}

          <div className="lst">
            {order.lines.map((line) => (
              <div className="ir" key={`${line.title}-${line.variantTitle ?? ''}-${line.quantity}`}>
                <div className="ct mesh" style={{ '--c': '#a3203a' } as React.CSSProperties}>
                  {line.image?.url ? <img src={photoUrl(line.image.url)} alt="" /> : null}
                </div>
                <div>
                  <b>
                    {line.title} × {line.quantity}
                  </b>
                  {line.variantTitle ? (
                    <span className="mono" style={{ opacity: 0.6 }}>
                      {line.variantTitle}
                    </span>
                  ) : null}
                </div>
                <b className="mono">{formatMoney(line.totalPrice)}</b>
              </div>
            ))}
          </div>

          <div className="tot">
            <div>
              <span>Total</span>
              <b>{formatMoney(order.totalPrice)}</b>
            </div>
          </div>

          {label ? (
            <p style={{ marginTop: 14 }}>
              Status <span className={`bdg2 ${label.tone === 'warning' ? 'p' : ''}`}>{label.label}</span>
            </p>
          ) : null}

          {error ? (
            <p className="field-error" style={{ marginTop: 12 }}>
              {error}
            </p>
          ) : null}

          <div className="ar" style={{ justifyContent: 'flex-start', marginTop: 20 }}>
            {retryable ? (
              <button className="btn pri" onClick={retry} disabled={starting} type="button">
                {starting ? 'Opening payment…' : 'Try payment again'}
              </button>
            ) : null}
            {!order.cancelledAt ? (
              <button
                className="btn ol"
                type="button"
                onClick={() => void navigate({ to: '/orders/$id', params: { id: order.id } })}
              >
                View the order
              </button>
            ) : (
              <Link className="btn pri" to="/shop">
                Shop again
              </Link>
            )}
            <Link className="btn ol" to="/account">
              All my orders
            </Link>
          </div>
        </div>
      </div>
    </>
  )
}
