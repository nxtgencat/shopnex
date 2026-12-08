import { useCallback, useEffect, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Customer } from '@shopnex/storefront-sdk'
import { browserClient } from '@/data/api/client'
import { customerQuery } from '@/data/api/queries'
import { messageForError, isUnauthorized } from '@/data/api/errors'
import { onUnauthorized, signOut as clearAndRevoke } from '@/lib/auth'
import { log } from '@/lib/log'
import { useShopperToken } from '@/lib/use-shopper-token'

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
  const hasToken = Boolean(useShopperToken('customer'))

  const query = useQuery({ ...customerQuery(client, hasToken), retry: false })

  useEffect(() => {
    if (!query.error || !isUnauthorized(query.error)) return
    if (onUnauthorized()) {
      queryClient.removeQueries({ queryKey: ['customer'] })
      queryClient.removeQueries({ queryKey: ['orders'] })
      log.warn('session expired; continuing as a guest')
    }
  }, [query.error, queryClient])

  const signOut = useCallback(async () => {
    await clearAndRevoke(client)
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
