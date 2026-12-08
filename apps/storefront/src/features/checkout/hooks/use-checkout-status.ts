import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { CheckoutStatus } from '@shopnex/storefront-sdk'
import { browserClient } from '@/data/api/client'
import { checkoutStatusQuery } from '@/data/api/queries'
import { isRetryable, isSettled } from '@/lib/domain/order'

/**
 * The placed order's live payment state, read with the cart token so it works for a guest.
 *
 * Both placed pages — the provider's return and the order page — ask the same three questions of it: is there something
 * to show, is the money still moving, and can this buyer try again.
 */
export function useCheckoutStatus(token: string | null) {
  const client = useMemo(() => browserClient(), [])
  const query = useQuery(checkoutStatusQuery(client, token))
  const status = query.data as CheckoutStatus | undefined
  return {
    status,
    loading: query.isPending && Boolean(token),
    settled: Boolean(status?.order && isSettled(status.order)),
    retryable: Boolean(
      status?.order && isRetryable({ payment: status.payment, cancelledAt: status.order.cancelledAt }),
    ),
  }
}
