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

/**
 * The runtime configuration the server writes into the document (`stampRuntimeConfig` in `src/start.ts`).
 *
 * The bundle is built in the Docker image, where no `VITE_*` value exists, so the build-time names are empty in every
 * deployment. This is the value that actually reaches the browser there.
 */
interface RuntimeConfig {
  apiUrl?: string
}

function runtimeConfig(): RuntimeConfig {
  if (typeof window === 'undefined') return {}
  return (window as Window & { __SHOPNEX_CONFIG__?: RuntimeConfig }).__SHOPNEX_CONFIG__ ?? {}
}

const isBrowser = typeof window !== 'undefined'

function metaEnv(): ImportMetaEnvLike {
  const inlined = (import.meta as ImportMeta & { env?: ImportMetaEnvLike }).env
  // A Vite bundle always inlines *some* env (`BASE_URL`, `DEV`, `MODE`…), so "the object is non-empty" does not mean
  // "the two URL names are there". Check the names this app actually needs; a bundle with them absent falls through to
  // the process env below, which only exists on the server. That is the case a clean build (no `.env` at build time)
  // produces, and it must not make SSR throw.
  if (inlined?.VITE_SHOPNEX_URL || inlined?.VITE_SHOPNEX_PUBLIC_URL) return inlined
  if (typeof process === 'undefined') return inlined ?? {}
  return {
    VITE_SHOPNEX_PUBLIC_URL: process.env.VITE_SHOPNEX_PUBLIC_URL ?? inlined?.VITE_SHOPNEX_PUBLIC_URL,
    VITE_SHOPNEX_URL: process.env.VITE_SHOPNEX_URL ?? inlined?.VITE_SHOPNEX_URL,
    VITE_SHOPNEX_PUBLISHABLE_KEY: process.env.VITE_SHOPNEX_PUBLISHABLE_KEY ?? inlined?.VITE_SHOPNEX_PUBLISHABLE_KEY,
    VITE_SHOPNEX_LANGUAGE: process.env.VITE_SHOPNEX_LANGUAGE ?? inlined?.VITE_SHOPNEX_LANGUAGE,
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
    // Order matters. The runtime config the server wrote into the document wins: this bundle is built in the Docker image
    // with no VITE_* set, so in a deployment it is the only value that exists. The VITE_* names are next, for `pnpm dev`
    // and a build that does have them; the plain names are the SSR fallback, which matters while the same module runs on
    // the server for the first request.
    const env = metaEnv()
    const config = runtimeConfig()
    return resolveBaseUrl({
      runtime,
      SHOPNEX_URL: config.apiUrl ?? env.VITE_SHOPNEX_URL ?? processEnv('SHOPNEX_URL'),
      SHOPNEX_PUBLIC_URL: config.apiUrl ?? env.VITE_SHOPNEX_PUBLIC_URL ?? processEnv('SHOPNEX_PUBLIC_URL'),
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
