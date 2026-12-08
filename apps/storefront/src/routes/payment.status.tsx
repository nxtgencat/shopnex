import { createFileRoute } from '@tanstack/react-router'
import { OrderReturn } from '@/features/checkout/components/payment-return'

export const Route = createFileRoute('/payment/status')({
  head: () => ({ meta: [{ title: 'Your order' }, { name: 'robots', content: 'noindex' }] }),
  component: OrderReturn,
})
