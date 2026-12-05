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
      headers.set('content-security-policy', buildCsp({ nonce, scripts: [], apiOrigin: browserApiOrigin() }))

      const contentType = result.response.headers.get('content-type') ?? ''
      if (!contentType.includes('text/html')) {
        return { ...result, response: new Response(result.response.body, { status: result.response.status, headers }) }
      }

      const html = await result.response.text()
      return {
        ...result,
        response: new Response(stampNonce(html, nonce), {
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

function browserApiOrigin(): string | undefined {
  const value = process.env.VITE_SHOPNEX_PUBLIC_URL ?? process.env.VITE_SHOPNEX_URL ?? process.env.SHOPNEX_PUBLIC_URL
  if (!value) return undefined
  try {
    const url = new URL(value)
    return `${url.protocol}//${url.host}`
  } catch {
    return undefined
  }
}
