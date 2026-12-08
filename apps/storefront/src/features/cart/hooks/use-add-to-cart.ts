import { useCallback, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Cart } from '@shopnex/storefront-sdk'
import { browserClient } from '@/data/api/client'
import { cartToken } from '@/lib/auth'
import { messageForError } from '@/data/api/errors'
import { queryKeys } from '@/data/api/query-keys'
import { log } from '@/lib/log'

/**
 * Adding to the cart, as one function the product page can call and the drawer can react to.
 *
 * The rules this encodes:
 * - **A cart is created on the first add** and its token is stored; the token is never put in a URL.
 * - **A cart that is gone** (404, or completed) starts a new one once, rather than showing an error the shopper cannot act
 *   on. The second failure is a real error.
 * - **An unavailable variant is a message, not a crash** — the API's `OUT_OF_STOCK` is mapped by `messageForError`, and
 *   the caller shows it next to the control.
 *
 * It returns the cart it produced, so a caller that wants to open the drawer has the data in hand.
 */
export function useAddToCart(): (variantId: string, quantity: number) => Promise<Cart> {
  const queryClient = useQueryClient()
  const client = useMemo(() => browserClient(), [])

  return useCallback(
    async (variantId: string, quantity: number) => {
      const existing = cartToken.get()
      try {
        const cart = existing
          ? ((await client.cart.linesAdd({
              cartId: existing,
              lines: [{ merchandiseId: variantId, quantity }],
            })) as Cart)
          : ((await client.cart.create({ lines: [{ merchandiseId: variantId, quantity }] })) as Cart)
        cartToken.set(cart.id)
        queryClient.setQueryData(queryKeys.cart(cart.id), cart)
        openCartDrawer()
        return cart
      } catch (error) {
        // A cart that no longer exists is not an error the shopper can fix: start a new one once.
        const recoverable = isGoneCart(error)
        if (existing && recoverable) {
          cartToken.clear()
          try {
            const cart = (await client.cart.create({ lines: [{ merchandiseId: variantId, quantity }] })) as Cart
            cartToken.set(cart.id)
            queryClient.setQueryData(queryKeys.cart(cart.id), cart)
            openCartDrawer()
            return cart
          } catch (inner) {
            log.error('cart create after a gone cart', inner)
            throw new Error(messageForError(inner), { cause: inner })
          }
        }
        log.error('cart add', error)
        throw new Error(messageForError(error), { cause: error })
      }
    },
    [client, queryClient],
  )
}

/**
 * Whether an error means "this cart cannot be added to any more": it is gone (NOT_FOUND) or it has been checked out
 * (CART_COMPLETED). Both must start a new cart rather than show an error — a shopper who has just placed an order is
 * allowed to place another.
 *
 * The API sends two shapes: a typed error whose `code` is at the top level (CART_COMPLETED, NOT_FOUND, with no `data`),
 * and a BAD_REQUEST with the domain code inside `data`. `@orpc/client` throws `{ defined, code, status, data }`.
 */
export function isGoneCart(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const shape = error as { code?: unknown; data?: unknown }
  const data = typeof shape.data === 'object' && shape.data !== null ? (shape.data as { code?: unknown }) : {}
  return (
    shape.code === 'NOT_FOUND' ||
    shape.code === 'CART_COMPLETED' ||
    data.code === 'CART_NOT_FOUND' ||
    data.code === 'CART_COMPLETED'
  )
}

/** The drawer and the header badge are separate components; an event keeps the cart feature from being imported twice. */
export function openCartDrawer(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('shopnex:open-cart'))
}
