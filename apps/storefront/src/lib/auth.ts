import { createStore } from 'zustand/vanilla'
/**
 * The shopper's two secrets, both held in this browser and nowhere else. This mirrors how the SDK and the rest of ShopNex
 * treat them: the customer token authenticates a person, the cart token *is* the cart. There is no cookie and no server
 * session, so this module is the whole session layer.
 *
 * Rules that matter:
 * - Every storage call is wrapped. Safari private mode throws; a blocked third-party iframe throws; SSR has no storage at
 *   all. None of those may take a page down, so each token also keeps an in-memory mirror for the life of the tab.
 * - The two tokens are independent. Signing out clears the customer and keeps the cart, which is what a shopper expects.
 * - A token is never in a URL. `Cart.id` contains the cart token, so it is never put in a link or a history entry.
 *
 * The React hook lives in `useSession.ts`; this file stays plain so it can be imported from loaders and tests.
 */
import { configureCustomerToken } from '@/data/api/client'

export const CUSTOMER_TOKEN_KEY = 'layered.customer-token'
export const CART_TOKEN_KEY = 'layered.cart-id'

interface TokenStore {
  get(): string | null
  set(token: string): void
  clear(): void
}

export const shopperTokens = createStore<{ cart: string | null; customer: string | null }>(() => ({
  cart: null,
  customer: null,
}))

function createTokenStore(kind: 'cart' | 'customer', key: string): TokenStore {
  let mirror: string | null = null

  return {
    get() {
      try {
        const stored = globalThis.localStorage?.getItem(key)
        // Another tab signed out: the mirror must not resurrect the token.
        if (stored === null || stored === undefined) {
          mirror = null
          return null
        }
        mirror = stored
        return stored
      } catch {
        return mirror
      }
    },
    set(token: string) {
      mirror = token
      try {
        globalThis.localStorage?.setItem(key, token)
      } catch {
        // The mirror still carries the tab; nothing else to do.
      }
      shopperTokens.setState({ [kind]: mirror })
    },
    clear() {
      mirror = null
      try {
        globalThis.localStorage?.removeItem(key)
      } catch {
        // Already gone as far as this tab is concerned.
      }
      shopperTokens.setState({ [kind]: mirror })
    },
  }
}

export const customerToken = createTokenStore('customer', CUSTOMER_TOKEN_KEY)
export const cartToken = createTokenStore('cart', CART_TOKEN_KEY)

// Every API call made from the browser asks this reader, so signing in or out changes the very next request.
configureCustomerToken(() => customerToken.get())

/**
 * The one handler for a 401 from the API: a token that expired (7 days) or was revoked. Clearing it once is what stops
 * a redirect loop and lets checkout continue as a guest. Returns whether a token was actually cleared, so a caller that
 * gets `false` knows it was already signed out and does not run the same cleanup twice.
 */
export function onUnauthorized(): boolean {
  if (!customerToken.get()) return false
  customerToken.clear()
  return true
}

/** Sign out for real: the API forgets the token (best effort), and this browser forgets it either way. */
export async function signOut(client?: { customer: { signOut(args: object): Promise<unknown> } }): Promise<void> {
  if (client) {
    try {
      await client.customer.signOut({})
    } catch {
      // An expired token cannot be revoked again; local state is what matters.
    }
  }
  customerToken.clear()
}
