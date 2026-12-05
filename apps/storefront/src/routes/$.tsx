import { createFileRoute, notFound } from '@tanstack/react-router'

// Any URL that matches no page. Throwing notFound() (rather than rendering inside a 200 page) is what makes the server
// answer 404, which search engines and link checkers rely on.
export const Route = createFileRoute('/$')({
  beforeLoad: () => {
    throw notFound()
  },
  head: () => ({
    meta: [
      { title: 'Not found' },
      { name: 'robots', content: 'noindex' },
    ],
  }),
})
