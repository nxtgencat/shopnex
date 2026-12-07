import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { Cart, Shop } from '@shopnex/storefront-sdk'
import { CheckoutPage } from '@/features/checkout/checkout-page'
import { useCart } from '@/features/cart/use-cart'
import { browserClient } from '@/lib/api/shopnex'
import { shopQuery } from '@/lib/api/queries'
import { SplitHeading } from '@/motion/split-headings'

/**
 * `/checkout` — client-rendered, because the cart and the customer live in this browser. The server never sees a token.
 *
 * A cart that is empty (or has completed) gets the design's empty state with a way back to the shop, not a broken form.
 */
export const Route = createFileRoute('/checkout')({
  head: () => ({ meta: [{ title: 'Checkout' }, { name: 'robots', content: 'noindex' }] }),
  component: CheckoutRoute,
})

function CheckoutRoute() {
  const cart = useCart()
  const client = useMemo(() => browserClient(), [])
  const shopResult = useQuery({ ...shopQuery(client), retry: false })
  const shop = (shopResult.data as Shop | undefined) ?? null

  if (cart.loading) {
    return (
      <div className="pg" style={{ paddingTop: 'var(--top)' }}>
        <div className="skeleton" style={{ height: 420, maxWidth: 760 }} />
      </div>
    )
  }

  const live = cart.cart && cart.cart.lines.length > 0
  if (!live) {
    return (
      <>
        <section className="ph mesh" style={{ '--c': '#d9788a' } as React.CSSProperties}>
          <div className="reveal mesh" />
          <div className="rings" />
          <SplitHeading as="h1" className="disp h1" text="Checkout" />
        </section>
        <div className="pg">
          <div className="empty-state">
            <SplitHeading className="disp big2" text="Your cart is empty" />
            <p>Add a piece before checking out.</p>
            <Link className="btn pri" to="/shop">
              Browse the shop
            </Link>
          </div>
        </div>
      </>
    )
  }

  return <CheckoutPage cart={cart.cart as Cart} shop={shop} />
}
