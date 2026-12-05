import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { browserClient } from '@/lib/api/shopnex'
import { cartQuery } from '@/lib/api/queries'
import { cartToken } from '@/lib/auth'
import type { Cart } from '@shopnex/storefront-sdk'

/**
 * The badge's number. It reads the same cart query the drawer and the cart page use, so a change made anywhere is one
 * cache update — never a second copy of the count. Signed out or no cart means zero, and no request is made at all.
 *
 * `token` is passed in rather than read here so a caller that just created a cart can render its count immediately,
 * before the next storage read.
 */
export function useCartCount(token?: string | null): { count: number; cart: Cart | null } {
  const client = useMemo(() => browserClient(), [])
  const current = token === undefined ? cartToken.get() : token
  const query = useQuery({ ...cartQuery(client, current), retry: false })
  return {
    count: (query.data as Cart | undefined)?.totalQuantity ?? 0,
    cart: (query.data as Cart | undefined) ?? null,
  }
}
