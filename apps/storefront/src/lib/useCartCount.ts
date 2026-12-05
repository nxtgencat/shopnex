import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { browserClient } from '@/lib/api/shopnex'
import { cartQuery } from '@/lib/api/queries'
import { cartToken, subscribeToTokens } from '@/lib/auth'
import type { Cart } from '@shopnex/storefront-sdk'

/**
 * The badge's number. It reads the same cart query the drawer and the cart page use, so a change made anywhere is one
 * cache update — never a second copy of the count. No cart means zero, and no request is made at all.
 *
 * The token is subscribed rather than sampled: a cart created on the product page updates the badge without a reload.
 */
export function useCartCount(): { count: number; cart: Cart | null } {
  const client = useMemo(() => browserClient(), [])
  const [token, setToken] = useState<string | null>(() => (typeof window === 'undefined' ? null : cartToken.get()))

  useEffect(() => subscribeToTokens(() => setToken(cartToken.get())), [])

  const query = useQuery({ ...cartQuery(client, token), retry: false })
  return {
    count: (query.data as Cart | undefined)?.totalQuantity ?? 0,
    cart: (query.data as Cart | undefined) ?? null,
  }
}
