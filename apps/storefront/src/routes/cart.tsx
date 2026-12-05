import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/cart')({
  component: Cart,
})

function Cart() {
  return <h1 className="disp">Your cart</h1>
}
