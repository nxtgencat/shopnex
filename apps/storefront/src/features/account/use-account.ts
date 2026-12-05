import { useCallback, useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Customer } from '@shopnex/storefront-sdk'
import { browserClient } from '@/lib/api/shopnex'
import { customerQuery } from '@/lib/api/queries'
import { customerToken } from '@/lib/auth'
import { messageForError } from '@/lib/api/errors'

/**
 * The account's writes: request a code, sign in, update the profile, sign out. Each is one API call, and signing in stores
 * the token the API returns — the only place a customer token is written.
 *
 * The session hook owns reading; this owns writing. `useSession` re-reads the customer as soon as the token changes,
 * because the token store notifies subscribers (the same mechanism the cart uses).
 */
export function useAccount() {
  const queryClient = useQueryClient()
  const client = useMemo(() => browserClient(), [])

  const requestCode = useCallback(
    async (email: string) => {
      try {
        await client.customer.requestCode({ email: email.trim() })
      } catch (error) {
        throw new Error(messageForError(error))
      }
    },
    [client],
  )

  const signIn = useCallback(
    async (email: string, code: string) => {
      try {
        const result = await client.customer.signIn({ email: email.trim(), code: code.trim() })
        customerToken.set(result.token)
        queryClient.setQueryData(['customer'], result.customer)
      } catch (error) {
        throw new Error(messageForError(error))
      }
    },
    [client, queryClient],
  )

  const update = useCallback(
    async (patch: { name?: string; phone?: string | null }) => {
      try {
        const customer = await client.customer.update(patch)
        queryClient.setQueryData(['customer'], customer)
      } catch (error) {
        throw new Error(messageForError(error))
      }
    },
    [client, queryClient],
  )

  const signOut = useCallback(async () => {
    try {
      await client.customer.signOut({})
    } catch {
      // An expired token cannot be revoked again; clearing locally is what matters.
    }
    customerToken.clear()
    queryClient.removeQueries({ queryKey: ['customer'] })
    queryClient.removeQueries({ queryKey: ['orders'] })
  }, [client, queryClient])

  return { requestCode, signIn, update, signOut }
}
