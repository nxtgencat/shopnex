import { palette } from '@/styles/palette'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { Cart, Shop } from '@shopnex/storefront-sdk'
import { CheckoutPage } from '@/features/checkout/components/checkout-page'
import { useCart } from '@/features/cart/hooks/use-cart'
import { browserClient } from '@/data/api/client'
import { shopQuery } from '@/data/api/queries'
import { SplitHeading } from '@/motion/split-headings'

export function CheckoutRoute() {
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
        <section className="ph mesh" style={{ '--c': palette.rose } as React.CSSProperties}>
          <div className="reveal mesh" />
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
