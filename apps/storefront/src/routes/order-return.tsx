import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/order-return')({
  component: OrderReturn,
})

function OrderReturn() {
  return <h1 className="disp">Order</h1>
}
