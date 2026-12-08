import { createFileRoute } from '@tanstack/react-router'
import { CartRoute } from '@/features/cart/components/cart-route'

export const Route = createFileRoute('/cart')({
  head: () => ({ meta: [{ title: 'Your cart' }, { name: 'robots', content: 'noindex' }] }),
  component: CartRoute,
})
