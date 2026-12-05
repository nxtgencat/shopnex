import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { Product, Shop } from '@shopnex/storefront-sdk'
import { CartPage } from '@/features/cart/cart-page'
import { useCart } from '@/features/cart/use-cart'
import { browserClient } from '@/lib/api/shopnex'
import { productsQuery, shopQuery } from '@/lib/api/queries'
import type { Connection } from '@/lib/api/queries'

/**
 * `/cart` — client-rendered, because the cart's credential is the browser-held token. No loader reads it on the server.
 *
 * The suggestions are the newest pieces not in the cart; a shop with none simply has no suggestion row.
 */
export const Route = createFileRoute('/cart')({
  head: () => ({ meta: [{ title: 'Your cart' }, { name: 'robots', content: 'noindex' }] }),
  component: CartRoute,
})

function CartRoute() {
  const cart = useCart()
  const client = useMemo(() => browserClient(), [])
  const shopResult = useQuery({ ...shopQuery(client), retry: false })
  const productsResult = useQuery({ ...productsQuery(client, {}), retry: false })
  const [suggestions, setSuggestions] = useState<Product[]>([])

  useEffect(() => {
    const all = ((productsResult.data as Connection<Product> | undefined)?.nodes ?? []).filter(
      (product) => !cart.cart?.lines.some((line) => line.merchandise.product.id === product.id),
    )
    setSuggestions(all.slice(0, 4))
  }, [productsResult.data, cart.cart])

  return (
    <CartPage
      cart={cart.cart}
      options={cart.options}
      shop={(shopResult.data as Shop | undefined) ?? null}
      suggestions={suggestions}
      loading={cart.loading}
      error={cart.error}
      onSetQuantity={cart.setQuantity}
      onRemove={cart.removeLine}
      onApplyDiscount={cart.applyDiscount}
      onRemoveDiscount={cart.removeDiscount}
    />
  )
}
