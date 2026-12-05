import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { CustomerOrder, Shop } from '@shopnex/storefront-sdk'
import { AccountPage } from '@/features/account/account-page'
import { useAccount } from '@/features/account/use-account'
import { useSession } from '@/lib/useSession'
import { browserClient } from '@/lib/api/shopnex'
import { ordersQuery, shopQuery } from '@/lib/api/queries'
import type { Connection } from '@/lib/api/queries'

/**
 * `/account` — client-rendered: the customer token is this browser's, and the server never sees it.
 */
export const Route = createFileRoute('/account')({
  head: () => ({ meta: [{ title: 'Account' }, { name: 'robots', content: 'noindex' }] }),
  component: AccountRoute,
})

function AccountRoute() {
  const session = useSession()
  const account = useAccount()
  const client = useMemo(() => browserClient(), [])
  const shopResult = useQuery({ ...shopQuery(client), retry: false })
  const ordersResult = useQuery({ ...ordersQuery(client, session.signedIn), retry: false })

  const orders = (ordersResult.data as Connection<CustomerOrder> | undefined)?.nodes ?? []

  return (
    <AccountPage
      customer={session.customer}
      orders={orders}
      shop={(shopResult.data as Shop | undefined) ?? null}
      onRequestCode={account.requestCode}
      onSignIn={account.signIn}
      onUpdate={account.update}
      onSignOut={account.signOut}
    />
  )
}
