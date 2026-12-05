import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/products/$handle')({
  component: Product,
})

function Product() {
  const { handle } = Route.useParams()
  return <h1 className="disp">{handle}</h1>
}
