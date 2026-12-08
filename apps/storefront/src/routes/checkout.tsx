import { createFileRoute } from '@tanstack/react-router'
import { CheckoutRoute } from '@/features/checkout/components/checkout-route'

export const Route = createFileRoute('/checkout')({
  head: () => ({ meta: [{ title: 'Checkout' }, { name: 'robots', content: 'noindex' }] }),
  component: CheckoutRoute,
})
