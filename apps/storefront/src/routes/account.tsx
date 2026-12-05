import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/account')({
  component: Account,
})

function Account() {
  return <h1 className="disp">Account</h1>
}
