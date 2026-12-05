import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Customer } from '@shopnex/storefront-sdk'
import { browserClient } from '@/lib/api/shopnex'
import { customerQuery } from '@/lib/api/queries'
import { messageForError, isUnauthorized } from '@/lib/api/errors'
import { customerToken, onUnauthorized, signOut as clearAndRevoke, subscribeToTokens } from '@/lib/auth'
import { log } from '@/lib/log'

export interface Session {
  customer: Customer | null
  /** True once a token exists and the customer read is still in flight. */
  loading: boolean
  /** Why the profile could not be read, in shopper words; null when signed out (which is not an error). */
  error: string | null
  signedIn: boolean
  signOut: () => Promise<void>
}

/**
 * The session, as the rest of the app sees it.
 *
 * The session-expiry rule (Review Focus #1): a customer token lapses while the cart token lives on. When `customer.get`
 * answers 401, the token is cleared **once**, `customer` becomes null, and nothing navigates — checkout continues as a
 * guest and the cart is untouched. `onUnauthorized` returns whether it cleared anything, which is the guard against a
 * second cleanup from a second observer.
 */
export function useSession(): Session {
  const queryClient = useQueryClient()
  const client = useMemo(() => browserClient(), [])
  const [hasToken, setHasToken] = useState(() => customerToken.get() !== null)
  const clearedOnce = useRef(false)

  // Signing in or out changes the token without a re-render here: the token store notifies this hook, and a change in
  // another tab arrives through the storage event.
  useEffect(() => {
    const sync = () => setHasToken(customerToken.get() !== null)
    const unsubscribe = subscribeToTokens(sync)
    window.addEventListener('storage', sync)
    window.addEventListener('focus', sync)
    return () => {
      unsubscribe()
      window.removeEventListener('storage', sync)
      window.removeEventListener('focus', sync)
    }
  }, [])

  const query = useQuery({ ...customerQuery(client, hasToken), retry: false })

  useEffect(() => {
    if (!query.error || !isUnauthorized(query.error) || clearedOnce.current) return
    clearedOnce.current = true
    if (onUnauthorized()) {
      setHasToken(false)
      queryClient.removeQueries({ queryKey: ['customer'] })
      queryClient.removeQueries({ queryKey: ['orders'] })
      log.warn('session expired; continuing as a guest')
    }
  }, [query.error, queryClient])

  const signOut = useCallback(async () => {
    await clearAndRevoke(client)
    clearedOnce.current = false
    setHasToken(false)
    queryClient.removeQueries({ queryKey: ['customer'] })
    queryClient.removeQueries({ queryKey: ['orders'] })
  }, [client, queryClient])

  const signedOutBecauseOf401 = Boolean(query.error && isUnauthorized(query.error))

  return {
    customer: (query.data as Customer | undefined) ?? null,
    loading: hasToken && query.isPending && !signedOutBecauseOf401,
    error: query.error && !signedOutBecauseOf401 ? messageForError(query.error) : null,
    signedIn: hasToken && !signedOutBecauseOf401 && Boolean(query.data),
    signOut,
  }
}
