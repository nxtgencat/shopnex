import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { CustomerOrder, Shop } from '@shopnex/storefront-sdk'
import { Icon } from '@/components/ui/icon'
import { formatMoney } from '@/lib/domain/money'
import { orderStatusLabel, orderTimeline } from '@/lib/domain/order'
import { photoUrl } from '@/lib/domain/tone'
import { browserClient } from '@/lib/api/shopnex'
import { cartToken } from '@/lib/auth'

/** "Try payment again" for a failed or expired app payment: a second attempt of the same order, never a second order. */
function RetryPayment() {
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function start() {
    const token = cartToken.get()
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

  return (
    <>
      <button className="btn pri" style={{ marginTop: 10 }} type="button" onClick={start} disabled={starting}>
        {starting ? 'Opening payment…' : 'Try payment again'}
      </button>
      {error ? (
        <p className="field-error" style={{ marginTop: 8 }}>
          {error}
        </p>
      ) : null}
    </>
  )
}

/**
 * The order screen, the design's placed page: a mesh hero with the check and the title, the timeline of bars, the lines,
 * the totals and the delivery address.
 *
 * What it will not do: claim a payment it has not been told about. A manual order says the shop will confirm; an app-paid
 * order whose status is still `pending` says "waiting for payment confirmation" and offers the hosted page, which polls
 * the provider. "Paid" appears only when `financialStatus` is paid.
 */
export function OrderPage({
  order,
  shop,
  orderNumber,
  hostedConfirmationUrl,
  address,
  paymentInstructions,
  retryable = false,
}: {
  order: Omit<CustomerOrder, 'shippingAddress' | 'paymentInstructions' | 'customFields'>
  shop: Pick<Shop, 'name' | 'currencyCode' | 'languageCode'> | null
  /** What the buyer was shown ("#1001"); falls back to the order number. */
  orderNumber?: number
  /** The hosted checkout's confirmation page, when the order was paid there. */
  hostedConfirmationUrl?: string | null
  /**
   * Where it ships, when the reader may see it. A guest reaching this page with only the cart token gets the order
   * without an address (the API never sends one), so the block is absent rather than empty.
   */
  address?: CustomerOrder['shippingAddress']
  /** How to pay a manual method that is still unpaid; staff-facing shape, so only for a signed-in buyer. */
  paymentInstructions?: string | null
  /** Show "Try payment again" in the payment block: an app attempt that failed or expired on a live order. */
  retryable?: boolean
}) {
  const language = shop?.languageCode
  const timeline = orderTimeline(order)
  const status = orderStatusLabel(order)
  const paid = order.financialStatus === 'paid' || order.financialStatus === 'partially_refunded'

  return (
    <>
      <section className="hero mesh ohr" style={{ '--c': '#a3203a' } as React.CSSProperties}>
        <div className="rings" />
        <div
          className="crm"
          style={{ position: 'absolute', left: 'clamp(16px,3.5vw,50px)', top: 'var(--top)', zIndex: 60 }}
        >
          <Link className="back" to="/account" aria-label="Back to your account">
            <Icon name="arrowLeft" />
          </Link>
          <nav aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <i>/</i>
            <Link to="/account">Account</Link>
            <i>/</i>
            <span>#{orderNumber ?? order.orderNumber}</span>
          </nav>
        </div>
        <span className="chk" aria-hidden="true">
          <Icon name="check" size={84} strokeWidth={2.4} />
        </span>
        <h1 className="title disp">{paid ? 'Your order' : 'Order placed'}</h1>
      </section>

      <div className="pg">
        <div className="two">
          <div className="card2">
            <p className="mono" style={{ marginBottom: 14 }}>
              Order #{orderNumber ?? order.orderNumber} ·{' '}
              {new Date(order.createdAt).toLocaleDateString(language === 'en' ? undefined : language, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </p>

            <div className="tlw">
              {timeline.map((step) => (
                <div key={step.id} className={step.state === 'done' ? 'on' : undefined}>
                  <i />
                  <span>{step.label}</span>
                </div>
              ))}
            </div>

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
                  <b className="mono">{formatMoney(line.totalPrice, language)}</b>
                </div>
              ))}
            </div>

            {order.fulfillments.length > 0 ? (
              <div style={{ marginTop: 20 }}>
                <p className="mono" style={{ marginBottom: 8 }}>
                  Tracking
                </p>
                {order.fulfillments.map((fulfillment) => (
                  <p key={`${fulfillment.createdAt}-${fulfillment.trackingNumber ?? ''}`}>
                    {fulfillment.trackingCompany ? `${fulfillment.trackingCompany} · ` : ''}
                    {fulfillment.trackingNumber ?? ''}
                    {fulfillment.trackingUrl ? (
                      <>
                        {' '}
                        <a className="lnk" href={fulfillment.trackingUrl} target="_blank" rel="noreferrer">
                          Track
                        </a>
                      </>
                    ) : null}
                  </p>
                ))}
              </div>
            ) : null}
          </div>

          <aside className="card2 stk">
            <h3 className="disp" style={{ marginBottom: 14 }}>
              Summary
            </h3>
            <div className="tot" style={{ border: 0, padding: 0, margin: 0 }}>
              <div>
                <span>Subtotal</span>
                <b>{formatMoney(order.subtotalPrice, language)}</b>
              </div>
              {order.totalDiscounts.amountMinor > 0 ? (
                <div>
                  <span>Discount</span>
                  <b>âˆ’{formatMoney(order.totalDiscounts, language)}</b>
                </div>
              ) : null}
              <div>
                <span>Shipping</span>
                <b>{order.shippingPrice.amountMinor === 0 ? 'Free' : formatMoney(order.shippingPrice, language)}</b>
              </div>
              {order.totalTax.amountMinor > 0 ? (
                <div>
                  <span>Tax</span>
                  <b>{formatMoney(order.totalTax, language)}</b>
                </div>
              ) : null}
              <div>
                <span>Total</span>
                <b>{formatMoney(order.totalPrice, language)}</b>
              </div>
            </div>

            {address ? (
              <div className="tot">
                <p className="mono">Deliver to</p>
                <span>
                  {address.name}
                  {address.company ? `, ${address.company}` : ''}
                  <br />
                  {address.address1}
                  {address.address2 ? `, ${address.address2}` : ''}
                  <br />
                  {address.city}
                  {address.province ? `, ${address.province}` : ''} {address.zip}
                  <br />
                  {address.countryCode}
                </span>
              </div>
            ) : null}

            <div className="tot">
              <p className="mono">Payment</p>
              <span>
                {order.paymentMethod ?? '—'}
                {paid ? '' : ' · awaiting confirmation'}
              </span>
              {!paid && paymentInstructions ? <span style={{ marginTop: 6 }}>{paymentInstructions}</span> : null}
              {!paid && hostedConfirmationUrl ? (
                <a className="lnk mono" href={hostedConfirmationUrl} style={{ marginTop: 8 }}>
                  Check payment status on the shop’s page
                </a>
              ) : null}
              {retryable ? <RetryPayment /> : null}
              <p className="mono" style={{ marginTop: 12 }}>
                Status
              </p>
              <span className={`bdg2 ${status.tone === 'warning' ? 'p' : ''}`} style={{ justifySelf: 'start' }}>
                {status.label}
              </span>
            </div>
          </aside>
        </div>

        <div className="ar" style={{ justifyContent: 'flex-start' }}>
          <Link className="btn pri" to="/shop">
            Continue shopping
          </Link>
          <Link className="btn ol" to="/account">
            All my orders
          </Link>
        </div>
      </div>
    </>
  )
}
