import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/orders/$id')({
  component: Order,
})

function Order() {
  const { id } = Route.useParams()
  return <h1 className="disp">{id}</h1>
}
