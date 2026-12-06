import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Cart } from '@shopnex/storefront-sdk'
import { browserClient } from '@/lib/api/shopnex'
import { cartQuery, checkoutOptionsQuery } from '@/lib/api/queries'
import type { CheckoutOptions } from '@shopnex/storefront-sdk'
import { cartToken, subscribeToTokens } from '@/lib/auth'
import { shoppingCart } from '@/lib/domain/order'
import { messageForError } from '@/lib/api/errors'
import { queryKeys } from '@/lib/api/query-keys'
import { log } from '@/lib/log'

/**
 * The shopper's cart, as every cart surface reads it: the drawer, `/cart` and the badge.
 *
 * The token is the cart's identity and lives in `localStorage` (never a URL). The cache key includes it, so signing out or
 * starting a new cart cannot read the previous lines. All mutations go through this hook, so every surface updates from
 * one cache entry.
 *
 * Every mutation returns the new cart; failures are thrown as shopper-facing messages (already mapped by
 * `messageForError`), never raw provider text.
 */
export interface CartApi {
  cart: Cart | null
  token: string | null
  loading: boolean
  error: string | null
  /** `checkout.options` for this cart, for the free-shipping signal and, later, checkout. */
  options: CheckoutOptions | null
  setQuantity: (lineId: string, quantity: number) => Promise<void>
  removeLine: (lineId: string) => Promise<void>
  applyDiscount: (code: string) => Promise<void>
  removeDiscount: () => Promise<void>
  refresh: () => Promise<void>
}

export function useCart(): CartApi {
  const queryClient = useQueryClient()
  const client = useMemo(() => browserClient(), [])
  // The token is reactive: any component that creates, keeps or clears a cart notifies this hook, so a cart added from a
  // product page immediately becomes the drawer's cart rather than only the next page's.
  const [token, setToken] = useState<string | null>(() => (typeof window === 'undefined' ? null : cartToken.get()))
  useEffect(() => subscribeToTokens(() => setToken(cartToken.get())), [])
  const cartQueryResult = useQuery({ ...cartQuery(client, token), retry: false })
  const optionsQuery = useQuery({
    ...checkoutOptionsQuery(client, token),
    retry: false,
    staleTime: 0,
  })
  const cart = (cartQueryResult.data as Cart | undefined) ?? null
  // A checked-out cart is history: every shopping surface treats it as no cart, so the shopper can start another order.
  // The token stays in storage for the placed pages, which read the order it became.
  const shopping = shoppingCart(cart)

  // A cart that was checked out is no longer a cart: its token stays in storage after a reload, and the next add starts a
  // new one (`use-add-to-cart` treats CART_COMPLETED as gone). The token is *kept* until the order settles, because it is
  // what lets this browser read the order's payment state — and retry it — without an account. The placed pages clear it
  // once the order is paid, refunded or cancelled; until then the badge stays at zero because a completed cart's lines
  // are not counted.

  const store = useCallback(
    (next: Cart) => {
      cartToken.set(next.id)
      setToken(next.id)
      queryClient.setQueryData(queryKeys.cart(next.id), next)
    },
    [queryClient],
  )

  const run = useCallback(
    async (operation: () => Promise<Cart>) => {
      try {
        store(await operation())
      } catch (error) {
        log.error('cart mutation', error)
        throw new Error(messageForError(error), { cause: error })
      }
    },
    [store],
  )

  const setQuantity = useCallback(
    (lineId: string, quantity: number) =>
      run(async () => {
        if (!token) throw new Error('There is no cart to change yet.')
        return (await client.cart.linesUpdate({ cartId: token, lines: [{ id: lineId, quantity }] })) as Cart
      }),
    [client, run, token],
  )

  const removeLine = useCallback(
    (lineId: string) =>
      run(async () => {
        if (!token) throw new Error('There is no cart to change yet.')
        return (await client.cart.linesRemove({ cartId: token, lineIds: [lineId] })) as Cart
      }),
    [client, run, token],
  )

  const applyDiscount = useCallback(
    (code: string) =>
      run(async () => {
        if (!token) throw new Error('There is no cart to change yet.')
        return (await client.cart.discountCodesUpdate({ cartId: token, discountCodes: [code.trim()] })) as Cart
      }),
    [client, run, token],
  )

  const removeDiscount = useCallback(
    () =>
      run(async () => {
        if (!token) throw new Error('There is no cart to change yet.')
        return (await client.cart.discountCodesUpdate({ cartId: token, discountCodes: [] })) as Cart
      }),
    [client, run, token],
  )

  const refresh = useCallback(async () => {
    await Promise.all([cartQueryResult.refetch(), optionsQuery.refetch()])
  }, [cartQueryResult, optionsQuery])

  return {
    cart: shopping,
    token,
    loading: Boolean(token) && cartQueryResult.isPending,
    error: cartQueryResult.error ? messageForError(cartQueryResult.error) : null,
    options: (optionsQuery.data as CheckoutOptions | undefined) ?? null,
    setQuantity,
    removeLine,
    applyDiscount,
    removeDiscount,
    refresh,
  }
}
