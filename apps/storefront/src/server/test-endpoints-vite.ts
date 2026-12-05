/**
 * The dev server's test-only route: `POST /__test/set-stock { handle, quantity }`.
 *
 * It exists only when `SHOPNEX_TEST_ENDPOINTS=1` and `NODE_ENV !== 'production'`, which is how the e2e suite reproduces a
 * product selling out after it was added to a cart. The built server mounts the same route from `server.mjs`; this is the
 * Vite dev equivalent, so `pnpm dev` behaves like the production server for the suite.
 *
 * It uses the repo's `@shopnex/db` (the same client and `DATABASE_URL` as the API), not a second pool of its own.
 */
interface MiddlewareRequest {
  method?: string
  on(event: 'data', handler: (chunk: Buffer) => void): void
  on(event: 'end', handler: () => void): void
}

interface MiddlewareResponse {
  statusCode: number
  setHeader(name: string, value: string): void
  end(body?: string): void
}

export function testEndpointsPlugin() {
  return {
    name: 'shopnex-test-endpoints',
    configureServer(server: {
      middlewares: { use: (path: string, handler: (request: MiddlewareRequest, response: MiddlewareResponse, next: () => void) => void) => void }
    }) {
      if (process.env.NODE_ENV === 'production' || process.env.SHOPNEX_TEST_ENDPOINTS !== '1') return

      server.middlewares.use('/__test/set-stock', (request, response, next) => {
        if (request.method !== 'POST') {
          next()
          return
        }
        let body = ''
        request.on('data', (chunk) => {
          body += chunk.toString()
        })
        request.on('end', () => {
          void (async () => {
            try {
              const { handle, quantity } = JSON.parse(body || '{}') as { handle?: string; quantity?: number }
              if (!handle || typeof quantity !== 'number' || quantity < 0) {
                response.statusCode = 400
                response.end(JSON.stringify({ error: 'handle and a non-negative quantity are required' }))
                return
              }
              const { db } = await import('@shopnex/db')
              const { sql } = await import('drizzle-orm')
              const rows = (
                await db.execute(sql`
                  update product_variants v
                  set inventory_quantity = ${quantity}, updated_at = now()
                  from products p
                  where v.product_id = p.id and p.slug = ${handle}
                  returning v.id
                `)
              ).rows
              response.statusCode = rows.length === 0 ? 404 : 200
              response.setHeader('content-type', 'application/json')
              response.end(JSON.stringify(rows.length === 0 ? { error: 'no such product' } : { updated: rows.length }))
            } catch (error) {
              response.statusCode = 500
              response.end(JSON.stringify({ error: String(error) }))
            }
          })()
        })
      })
    },
  }
}
