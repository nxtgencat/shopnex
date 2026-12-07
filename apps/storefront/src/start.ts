import { createStart, createMiddleware } from '@tanstack/react-start'
import { buildCsp } from '@/server/csp'
/**
 * Per-request security headers for the whole storefront.
 *
 * The nonce is generated here, and **the HTML is stamped with it** before the policy is attached: every inline `<script>`
 * the document contains (TanStack Start's hydration boot, the router's deferred chunks) gets `nonce="…"`, and the policy
 * allows exactly that nonce. That is what lets a strict `script-src` work with SSR hydration — the alternative, passing
 * the nonce through Start's request context into the router, needs a server-only import in a shared module that Start's
 * bundler refuses in the client graph.
 *
 * The stamping is a string replacement on `<script` tags that have no `src`, which is precisely the set CSP governs. It runs
 * only for `text/html` responses; a JSON or XML response passes through untouched.
 */
const NONCE_HEADER = 'x-shopnex-csp-nonce'

export const startInstance = createStart(() => ({
  requestMiddleware: [
    createMiddleware({ type: 'request' }).server(async ({ request, next }) => {
      const nonce = randomNonce()
      request.headers.set(NONCE_HEADER, nonce)

      const result = await next({})
      const headers = new Headers(result.response.headers)
      headers.set('x-content-type-options', 'nosniff')
      headers.set('referrer-policy', 'strict-origin-when-cross-origin')
      headers.set('x-frame-options', 'DENY')
      headers.set(
        'content-security-policy',
        buildCsp({ nonce, scripts: await merchantScripts(), apiOrigins: browserApiOrigins() }),
      )

      const contentType = result.response.headers.get('content-type') ?? ''
      if (!contentType.includes('text/html')) {
        return { ...result, response: new Response(result.response.body, { status: result.response.status, headers }) }
      }

      const html = await result.response.text()
      return {
        ...result,
        response: new Response(stampRuntimeConfig(stampNonce(html, nonce), runtimeConfig(), nonce), {
          status: result.response.status,
          statusText: result.response.statusText,
          headers,
        }),
      }
    }),
  ],
}))

/** Adds `nonce="…"` to every inline `<script>` that does not already have one. */
export function stampNonce(html: string, nonce: string): string {
  return html.replace(/<script(?![^>]*\bsrc=)(?![^>]*\bnonce=)/g, `<script nonce="${nonce}"`)
}

/** 16 random bytes, base64: the CSP grammar's base64-value, long enough that guessing is not a concern. */
function randomNonce(): string {
  const bytes = new Uint8Array(16)
  globalThis.crypto.getRandomValues(bytes)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

/**
 * The merchant's installed-app script URLs, for `script-src`.
 *
 * The policy must name these origins or `AppScripts` injects a widget the same page then refuses. The read is best-effort
 * and cached for a minute: an API that is down yields no origins, and the policy stays closed rather than open. The URLs
 * never reach the client from here — `buildCsp` keeps only their origins.
 */
let scriptsCache: { at: number; urls: string[] } | null = null

async function merchantScripts(): Promise<string[]> {
  const now = Date.now()
  if (scriptsCache && now - scriptsCache.at < 60_000) return scriptsCache.urls
  try {
    const { createStorefrontClient } = await import('@shopnex/storefront-sdk')
    const client = createStorefrontClient({
      baseUrl: resolveServerBaseUrl(),
      publishableKey: process.env.SHOPNEX_PUBLISHABLE_KEY || undefined,
    })
    const shop = (await client.shop.get({})) as { scripts?: string[] }
    scriptsCache = { at: now, urls: shop.scripts ?? [] }
    return scriptsCache.urls
  } catch {
    return []
  }
}

/**
 * The API origin the **browser** should call, as a string, from whatever the process actually has.
 *
 * One value, not two: the storefront's public origin and the API origin are the same host in this deployment (Caddy puts
 * `/api/*` and the storefront on one port), so serving two build args would mean two things to keep in sync for a URL that
 * does not vary. `SHOPNEX_PUBLIC_URL` wins, then `SHOPNEX_URL`, then `APP_URL` — the same precedence `resolveBaseUrl` uses.
 */
function publicUrl(): string | undefined {
  const value = process.env.SHOPNEX_PUBLIC_URL ?? process.env.SHOPNEX_URL ?? process.env.APP_URL
  return value && value.trim().length > 0 ? value.replace(/\/$/, '') : undefined
}

/**
 * The runtime configuration the browser cannot work out for itself, written into the document.
 *
 * Why this exists: the browser bundle is built once, in the Docker image, where no `VITE_*` variable is set — so
 * `import.meta.env.VITE_SHOPNEX_PUBLIC_URL` is `undefined` in every deployment, and `resolveBaseUrl` then threw
 * "SHOPNEX_URL is not set" in the browser while the server rendered fine. Passing `VITE_*` as Docker build args would fix
 * that one deployment, but it would bake one host into an image that is meant to run on any host (`:edge` is pulled by the
 * demo and by every self-hosted install).
 *
 * So the value is written at request time instead, as one small inline script, and `storefrontBaseUrl('browser')` reads it
 * before falling back to the build-time names. The key is namespaced and the value is JSON-encoded, so a URL containing a
 * quote or a `</script>` cannot break out of the tag.
 */
function runtimeConfig(): { apiUrl?: string } {
  return { apiUrl: publicUrl() }
}

/**
 * Inserts the runtime config script into `<head>`, next to Start's own boot scripts.
 *
 * The nonce is passed explicitly rather than relying on `stampNonce` running afterwards: this tag is written after the
 * document is already stamped, and CSP refuses an inline script without the nonce (the repro showed exactly that — the
 * config arrived but the browser would not run it).
 */
export function stampRuntimeConfig(html: string, config: { apiUrl?: string }, nonce: string): string {
  const value = JSON.stringify(config).replace(/</g, '\\u003c')
  const script = `<script nonce="${nonce}">window.__SHOPNEX_CONFIG__=${value}</script>`
  return html.includes('</head>') ? html.replace('</head>', `${script}</head>`) : `${script}${html}`
}

function resolveServerBaseUrl(): string {
  const url = process.env.SHOPNEX_URL
  if (!url) throw new Error('SHOPNEX_URL is not set')
  return url.replace(/\/$/, '')
}

/**
 * The origin product media is served from, for `img-src` and `connect-src`.
 *
 * Two different answers exist depending on the deployment, and getting it wrong blocks every image:
 *
 * - **One host** (the Docker image, the dev server): Caddy serves the storefront and `/api/*` on the same origin, so the
 *   public origin — `SHOPNEX_PUBLIC_URL` — is the right one. `SHOPNEX_URL` cannot be used here: inside the container it is
 *   `http://localhost:3001`, the admin's *internal* port, which no browser can reach and which is not where `/api` is served
 *   from the outside.
 * - **Split hosts** (storefront on one domain, API on another): `SHOPNEX_PUBLIC_URL` is the storefront's own origin, so the
 *   API origin has to be named separately.
 *
 * The choice is made by what the two variables actually are: when the public URL is set it is an origin the browser reaches;
 * `SHOPNEX_URL` is only the answer when no public URL exists at all (a server-rendered-only install). Both are allowed, so a
 * deployment where they genuinely differ still loads its images.
 */
function browserApiOrigins(): string[] {
  const candidates = [process.env.SHOPNEX_PUBLIC_URL, process.env.APP_URL, process.env.SHOPNEX_URL]
  const origins: string[] = []
  for (const value of candidates) {
    if (!value || value.trim().length === 0) continue
    try {
      const url = new URL(value)
      origins.push(`${url.protocol}//${url.host}`)
    } catch {
      // a malformed value names nothing; the policy stays closed rather than open
    }
  }
  return [...new Set(origins)]
}
