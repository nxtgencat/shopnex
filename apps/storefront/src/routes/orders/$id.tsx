import { createFileRoute } from '@tanstack/react-router'
import { OrderRoute } from '@/features/orders/components/order-route'

export const Route = createFileRoute('/orders/$id')({
  head: () => ({ meta: [{ title: 'Your order' }, { name: 'robots', content: 'noindex' }] }),
  component: OrderRoute,
})
