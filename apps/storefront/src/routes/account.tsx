import { createFileRoute } from '@tanstack/react-router'
import { AccountRoute } from '@/features/account/components/account-route'

export const Route = createFileRoute('/account')({
  head: () => ({ meta: [{ title: 'Account' }, { name: 'robots', content: 'noindex' }] }),
  component: AccountRoute,
})
