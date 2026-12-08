import { serverEnvironment } from '@/lib/env'
import { createFileRoute } from '@tanstack/react-router'

/**
 * `/robots.txt` — the catalogue is public, everything that holds a person's state is not. The disallowed list mirrors the
 * routes this app actually has: a cart, checkout, an order, an account and a search result are all per-shopper pages.
 */
export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: ({ request }) => {
        const origin = serverEnvironment().APP_URL || new URL(request.url).origin
        const body = [
          'User-agent: *',
          'Allow: /',
          'Disallow: /cart',
          'Disallow: /checkout',
          'Disallow: /payment/status',
          'Disallow: /account',
          'Disallow: /orders/',
          'Disallow: /search',
          '',
          `Sitemap: ${origin}/sitemap.xml`,
          '',
        ].join('\n')
        return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } })
      },
    },
  },
})
