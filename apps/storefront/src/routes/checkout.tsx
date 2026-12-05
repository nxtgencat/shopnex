import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/checkout')({
  component: Checkout,
})

function Checkout() {
  return <h1 className="disp">Checkout</h1>
}
