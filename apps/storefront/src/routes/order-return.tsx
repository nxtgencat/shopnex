import { createFileRoute, Link } from '@tanstack/react-router'

/**
 * `/order-return` — where a payment provider's return lands, and where a guest waits.
 *
 * It is deliberately thin. The app cannot read an order's payment status from the public API (gap G17), so it says what it
 * knows — the cart was taken through checkout — and links to the shop's contact page. It never renders "paid" from the
 * return URL: the hosted confirmation page and the customer's order screen are the sources of truth.
 *
 * The path is `/order-return`, not `/checkout/return`: `/checkout/*` belongs to the admin's Caddy.
 */
export const Route = createFileRoute('/order-return')({
  head: () => ({ meta: [{ title: 'Payment' }, { name: 'robots', content: 'noindex' }] }),
  component: OrderReturn,
})

function OrderReturn() {
  return (
    <>
      <section className="ph mesh" style={{ '--c': '#d1a45f' } as React.CSSProperties}>
        <div className="reveal mesh" />
        <div className="rings" />
        <h1 className="disp h1">Payment</h1>
      </section>
      <div className="pg">
        <div className="empty-state">
          <h2 className="disp big2">Waiting for the shop</h2>
          <p>
            If you paid, the shop’s confirmation page has the latest status. Sign in with the email you used and your
            order appears with its real payment state.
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
