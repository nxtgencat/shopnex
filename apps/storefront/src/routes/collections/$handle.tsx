import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/collections/$handle')({
  component: Collection,
})

function Collection() {
  const { handle } = Route.useParams()
  return <h1 className="disp">{handle}</h1>
}
