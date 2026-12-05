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
// Built assets are content-hashed, so browsers can keep them forever
app.use('/static/*', async (c, next) => {
  await next()
  if (c.res.ok) c.res.headers.set('cache-control', 'public, max-age=31536000, immutable')
})
app.use('*', serveStatic({ root: './dist/client' }))
app.all('*', (c) => handler.fetch(c.req.raw))

const port = Number(process.env.PORT ?? 4321)
serve({ fetch: app.fetch, port, hostname: process.env.HOST }, () => console.log(`Storefront listening on :${port}`))
