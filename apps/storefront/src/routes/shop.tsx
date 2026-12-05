import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/shop')({
  component: Shop,
})

function Shop() {
  return <h1 className="disp">Shop</h1>
}
