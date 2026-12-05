/**
 * One storefront client per runtime. The SDK does the transport; this module owns the three decisions around it:
 *
 * 1. **Which origin.** Server loaders call the API directly; the browser calls the public one. See `resolveBaseUrl`.
 * 2. **Which key.** The publishable key (`pk_…`) is public by design and baked into the browser bundle. The secret key
 *    is never present in this app.
 * 3. **Which customer.** The token lives in `localStorage` through the auth module, which registers its reader here at
 *    import time. A late-bound reader keeps this module free of a cycle (auth imports the client, the client asks auth).
 */
import { createStorefrontClient, type StorefrontClient } from '@shopnex/storefront-sdk'
import { resolveBaseUrl } from '@/lib/api/client'

type TokenReader = () => string | null

let readCustomerToken: TokenReader = () => null

/** Called once by `src/lib/auth.ts`. Kept separate so a test can point the client at a fake token. */
export function configureCustomerToken(reader: TokenReader): void {
  readCustomerToken = reader
}

interface ImportMetaEnvLike {
  VITE_SHOPNEX_PUBLIC_URL?: string
  VITE_SHOPNEX_URL?: string
  VITE_SHOPNEX_PUBLISHABLE_KEY?: string
  VITE_SHOPNEX_LANGUAGE?: string
}

const isBrowser = typeof window !== 'undefined'

function metaEnv(): ImportMetaEnvLike {
  const inlined = (import.meta as ImportMeta & { env?: ImportMetaEnvLike }).env
  if (inlined && Object.keys(inlined).length > 0) return inlined
  // Under `tsx --test` there is no Vite, so `import.meta.env` is empty. A real browser bundle has it inlined and has no
  // `process`, so this fallback cannot leak a server value into the page.
  if (typeof process === 'undefined') return {}
  return {
    VITE_SHOPNEX_PUBLIC_URL: process.env.VITE_SHOPNEX_PUBLIC_URL,
    VITE_SHOPNEX_URL: process.env.VITE_SHOPNEX_URL,
    VITE_SHOPNEX_PUBLISHABLE_KEY: process.env.VITE_SHOPNEX_PUBLISHABLE_KEY,
    VITE_SHOPNEX_LANGUAGE: process.env.VITE_SHOPNEX_LANGUAGE,
  }
}

function processEnv(key: string): string | undefined {
  if (isBrowser) return undefined
  return typeof process === 'undefined' ? undefined : process.env[key]
}

export function publishableKey(): string | undefined {
  const value = isBrowser ? metaEnv().VITE_SHOPNEX_PUBLISHABLE_KEY : processEnv('SHOPNEX_PUBLISHABLE_KEY')
  // An empty .env line is "no key", not a key of "".
  return value && value.trim().length > 0 ? value : undefined
}

export function storefrontBaseUrl(runtime: 'server' | 'browser'): string {
  if (runtime === 'browser') {
    // Vite only exposes VITE_* names to the browser bundle. The plain names are a server-only fallback for a build that
    // inlined them (or a dev server that set them); the VITE_* pair is what a deployment must provide.
    const env = metaEnv()
    return resolveBaseUrl({
      runtime,
      SHOPNEX_URL: env.VITE_SHOPNEX_URL,
      SHOPNEX_PUBLIC_URL: env.VITE_SHOPNEX_PUBLIC_URL,
    })
  }
  return resolveBaseUrl({
    runtime,
    SHOPNEX_URL: processEnv('SHOPNEX_URL'),
    SHOPNEX_PUBLIC_URL: processEnv('SHOPNEX_PUBLIC_URL'),
  })
}

/** Reads the store in the shop's own language. A language picker, if ever added, sets this. */
let readLanguage: () => string | null = () => null
export function configureLanguage(reader: () => string | null): void {
  readLanguage = reader
}

export function createApiClient(options: {
  runtime: 'server' | 'browser'
  fetch?: typeof fetch
  customerToken?: TokenReader
}): StorefrontClient {
  return createStorefrontClient({
    baseUrl: storefrontBaseUrl(options.runtime),
    publishableKey: publishableKey(),
    customerToken: options.customerToken ?? (options.runtime === 'browser' ? () => readCustomerToken() : undefined),
    language: () => readLanguage(),
    fetch: options.fetch,
  })
}

/** The SSR client. Always the API origin, never the storefront's own public origin. */
export function serverClient(): StorefrontClient {
  return createApiClient({ runtime: 'server' })
}

/** The browser client. Carries the customer token when signed in. */
export function browserClient(): StorefrontClient {
  return createApiClient({ runtime: 'browser' })
}

/**
 * Whichever client this runtime is allowed to use. Loaders run on the server for the first request and in the browser
 * after that, so they ask here rather than importing one client and being wrong half the time.
 */
export function apiClient(): StorefrontClient {
  return typeof window === 'undefined' ? serverClient() : browserClient()
}

export type { StorefrontClient }
