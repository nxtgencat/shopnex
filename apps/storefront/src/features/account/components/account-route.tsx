import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { CustomerOrder, Shop } from '@shopnex/storefront-sdk'
import { AccountPage } from '@/features/account/components/account-page'
import { useAccount } from '@/features/account/hooks/use-account'
import { useSession } from '@/features/account/hooks/use-session'
import { browserClient } from '@/data/api/client'
import { ordersQuery, shopQuery } from '@/data/api/queries'
import type { Connection } from '@/data/api/queries'

export function AccountRoute() {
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
