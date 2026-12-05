// Production server for the built storefront (`pnpm build`, then `pnpm start`): static files from dist/client,
// everything else goes to TanStack Start's fetch handler. Run from this folder. PORT and HOST are optional.
//
// `.env` is read here (Vite reads it for dev and build, not for `node server.mjs`), and a real environment variable always
// wins, which is what a container or a platform sets.
import { readFileSync } from 'node:fs'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import handler from './dist/server/server.js'

function loadEnvFile(path = '.env') {
  let text
  try {
    text = readFileSync(path, 'utf8')
  } catch {
    return
  }
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line)
    if (!match) continue
    const key = match[1]
    const value = (match[2] ?? '').replace(/^["']|["']$/g, '')
    if (key && process.env[key] === undefined) process.env[key] = value
  }
}

loadEnvFile()

const app = new Hono()

// Test-only routes, only when the flag is set and this is not production. The e2e suite needs to change stock mid-flow.
// It writes through the API's own admin test hook when one is configured; there is no direct database access here, because
// the storefront's server is plain Node and the repo's DB package is TypeScript source.
if (process.env.NODE_ENV !== 'production' && process.env.SHOPNEX_TEST_ENDPOINTS === '1') {
  app.post('/__test/set-stock', async (c) => {
    const body = await c.req.json().catch(() => null)
    const handle = body?.handle
    const quantity = body?.quantity
    if (!handle || typeof quantity !== 'number' || quantity < 0) {
      return c.json({ error: 'handle and a non-negative quantity are required' }, 400)
    }
    const api = process.env.SHOPNEX_URL
    if (!api) return c.json({ error: 'SHOPNEX_URL is not set' }, 500)
    const response = await fetch(`${api.replace(/\/$/, '')}/api/__test/set-stock`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ handle, quantity }),
    })
    return new Response(await response.text(), {
      status: response.status,
      headers: { 'content-type': 'application/json' },
    })
  })
}

// Built assets are content-hashed, so browsers can keep them forever
app.use('/static/*', async (c, next) => {
  await next()
  if (c.res.ok) c.res.headers.set('cache-control', 'public, max-age=31536000, immutable')
})
app.use('*', serveStatic({ root: './dist/client' }))
app.all('*', (c) => handler.fetch(c.req.raw))

const port = Number(process.env.PORT ?? 4321)
serve({ fetch: app.fetch, port, hostname: process.env.HOST }, () => console.log(`Storefront listening on :${port}`))
