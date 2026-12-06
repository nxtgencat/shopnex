import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'
import type { Cart, CustomerOrder, Shop } from '@shopnex/storefront-sdk'
import { OrderPage } from '@/features/orders/order-page'
import { useCheckoutStatus } from '@/features/checkout/use-checkout-status'
import { useSession } from '@/lib/useSession'
import { browserClient } from '@/lib/api/shopnex'
import { cartQuery, orderQuery, shopQuery } from '@/lib/api/queries'
import { cartToken } from '@/lib/auth'
import { messageForError } from '@/lib/api/errors'
import { isSettled } from '@/lib/domain/order'

/**
 * `/orders/$id` — the placed screen.
 *
 * Signed in, the order is read with the **customer token** (`customer.order`): the full record, including where it
 * ships. Signed out — a guest checkout — it is read by **cart token** (`cart.checkoutStatus`), which carries the order
 * without the address or the staff-facing fields. Neither path invents a status: both come from the API.
 *
 * A guest who no longer has the cart token has nothing to read from the public API, so the page says the order was
 * placed and offers sign-in; it never claims a payment it was not told about.
 */
export const Route = createFileRoute('/orders/$id')({
  head: () => ({ meta: [{ title: 'Your order' }, { name: 'robots', content: 'noindex' }] }),
  component: OrderRoute,
})

function OrderRoute() {
  const { id } = Route.useParams()
  const session = useSession()
  const client = useMemo(() => browserClient(), [])
  const shopResult = useQuery({ ...shopQuery(client), retry: false })
  const shop = (shopResult.data as Shop | undefined) ?? null
  const orderResult = useQuery({ ...orderQuery(client, id, session.signedIn), retry: false })
  const cartResult = useQuery({ ...cartQuery(client, cartToken.get()), retry: false })
  const cart = cartResult.data as Cart | undefined
  const guest = useCheckoutStatus(cartToken.get())

  // The hosted confirmation page is the source of truth for a pending provider payment, and the only place that can
  // restart one on the admin's side.
  const hostedConfirmationUrl = cart?.checkoutUrl ?? null
  const guestOrder = !session.signedIn && guest.status?.order?.id === id ? guest.status!.order : null

  // The token has done its job once the order settles: clearing it stops a leaked token reading it later, and the
  // badge stops showing a cart for a completed checkout.
  useEffect(() => {
    if (!session.signedIn && guest.settled) cartToken.clear()
  }, [session.signedIn, guest.settled])

  if (!session.signedIn && !guestOrder) {
    return (
      <>
        <section className="hero mesh ohr" style={{ '--c': '#a3203a' } as React.CSSProperties}>
          <div className="rings" />
          <h1 className="title disp">Order placed</h1>
        </section>
        <div className="pg">
          <div className="empty-state">
            <h2 className="disp big2">Thank you</h2>
            {guest.loading ? (
              <p>Looking up your order…</p>
            ) : (
              <p>
                The shop has your order. Sign in with the email you used to see it here, with its status and tracking.
              </p>
            )}
            <div className="ar" style={{ justifyContent: 'center' }}>
              <Link className="btn pri" to="/account">
                Sign in to see it
              </Link>
              <Link className="btn ol" to="/pages/$handle" params={{ handle: 'contact' }}>
                Contact the shop
              </Link>
            </div>
          </div>
        </div>
      </>
    )
  }

  if (session.signedIn && orderResult.isPending) {
    return (
      <div className="pg" style={{ paddingTop: 'var(--top)' }}>
        <div className="skeleton" style={{ height: 420, maxWidth: 760 }} />
      </div>
    )
  }

  if (session.signedIn && orderResult.error) {
    return (
      <div className="pg" style={{ paddingTop: 'var(--top)' }}>
        <div className="empty-state">
          <h2 className="disp big2">That order is not here</h2>
          <p>{messageForError(orderResult.error)}</p>
          <Link className="btn" to="/account">
            Your orders
          </Link>
        </div>
      </div>
    )
  }

  if (guestOrder) {
    return (
      <OrderPage
        order={guestOrder}
        shop={shop}
        hostedConfirmationUrl={hostedConfirmationUrl}
        retryable={guest.retryable}
        orderNumber={guestOrder.orderNumber}
      />
    )
  }

  const order = orderResult.data as CustomerOrder
  return (
    <OrderPage
      order={order}
      shop={shop}
      hostedConfirmationUrl={hostedConfirmationUrl}
      address={order.shippingAddress}
      paymentInstructions={order.paymentInstructions}
    />
  )
}
