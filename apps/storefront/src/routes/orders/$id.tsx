import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { Cart, CustomerOrder, Shop } from '@shopnex/storefront-sdk'
import { OrderPage } from '@/features/orders/order-page'
import { useSession } from '@/lib/useSession'
import { browserClient } from '@/lib/api/shopnex'
import { cartQuery, orderQuery, shopQuery } from '@/lib/api/queries'
import { cartToken } from '@/lib/auth'
import { messageForError } from '@/lib/api/errors'

/**
 * `/orders/$id` — the order's placed screen.
 *
 * The order is read with the **customer token** (`customer.order`), because the API has no public read by order id (gap
 * G17). Signed in, this shows the real record: lines, totals, address, instructions and tracking. Signed out — a guest
 * checkout — there is nothing to read from the API, so the page honestly says the order was placed and offers the shop's
 * contact page; it never invents a status or a total.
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

  // A provider-paid order that has not settled needs somewhere to go. `cart.checkoutUrl` is the hosted confirmation page,
  // which polls the provider and is the source of truth; the app only links to it. The cart token stays in localStorage
  // and never becomes part of this URL.
  const hostedConfirmationUrl = cart?.checkoutUrl ?? null

  if (!session.signedIn) {
    return (
      <>
        <section className="hero mesh ohr" style={{ '--c': '#a3203a' } as React.CSSProperties}>
          <div className="rings" />
          <h1 className="title disp">Order placed</h1>
        </section>
        <div className="pg">
          <div className="empty-state">
            <h2 className="disp big2">Thank you</h2>
            <p>
              The shop has your order. Sign in with the email you used to see it here, with its status and tracking.
            </p>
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

  if (orderResult.isPending) {
    return (
      <div className="pg" style={{ paddingTop: 'var(--top)' }}>
        <div className="skeleton" style={{ height: 420, maxWidth: 760 }} />
      </div>
    )
  }

  if (orderResult.error) {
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

  return <OrderPage order={orderResult.data as CustomerOrder} shop={shop} hostedConfirmationUrl={hostedConfirmationUrl} />
}
