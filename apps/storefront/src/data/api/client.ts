/**
 * One storefront client per runtime. The SDK does the transport; this module owns the three decisions around it:
 *
 * 1. **Which origin.** Server loaders call the API directly; the browser calls the public one. See `resolveBaseUrl`.
 * 2. **Which key.** The publishable key (`pk_…`) is public by design and baked into the browser bundle. The secret key
 *    is never present in this app.
 * 3. **Which customer.** The token lives in `localStorage` through the auth module, which registers its reader here at
 *    import time. A late-bound reader keeps this module free of a cycle (auth imports the client, the client asks auth).
 */
import type { StorefrontClient as SdkClient } from '@shopnex/storefront-sdk'
import { shopRepository } from '@/data/api/shop-repository'
import { productsRepository } from '@/data/api/products-repository'
import { collectionsRepository } from '@/data/api/collections-repository'
import { pagesRepository } from '@/data/api/pages-repository'
import { menuRepository } from '@/data/api/menu-repository'
import { cartRepository } from '@/data/api/cart-repository'
import { checkoutRepository } from '@/data/api/checkout-repository'
import { customerRepository } from '@/data/api/customer-repository'
import { resolveBaseUrl } from '@/data/api/base-url'
import { clientEnvironment, serverEnvironment } from '@/lib/env'

type TokenReader = () => string | null

let readCustomerToken: TokenReader = () => null

/** Called once by `src/lib/auth.ts`. Kept separate so a test can point the client at a fake token. */
export function configureCustomerToken(reader: TokenReader): void {
  readCustomerToken = reader
}

function runtimeConfig(): { apiUrl?: string } {
  if (typeof window === 'undefined') return {}
  return (window as Window & { __SHOPNEX_CONFIG__?: { apiUrl?: string } }).__SHOPNEX_CONFIG__ ?? {}
}

const isBrowser = typeof window !== 'undefined'

export function publishableKey(): string | undefined {
  const value = isBrowser
    ? clientEnvironment().VITE_SHOPNEX_PUBLISHABLE_KEY
    : serverEnvironment().SHOPNEX_PUBLISHABLE_KEY
  // An empty .env line is "no key", not a key of "".
  return value && value.trim().length > 0 ? value : undefined
}

export function storefrontBaseUrl(runtime: 'server' | 'browser'): string {
  if (runtime === 'browser') {
    // Order matters. The runtime config the server wrote into the document wins: this bundle is built in the Docker image
    // with no VITE_* set, so in a deployment it is the only value that exists. The VITE_* names are next, for `pnpm dev`
    // and a build that does have them; the plain names are the SSR fallback, which matters while the same module runs on
    // the server for the first request.
    const env = clientEnvironment()
    const server = serverEnvironment()
    const config = runtimeConfig()
    return resolveBaseUrl({
      runtime,
      SHOPNEX_URL: config.apiUrl ?? env.VITE_SHOPNEX_URL ?? server.SHOPNEX_URL,
      SHOPNEX_PUBLIC_URL: config.apiUrl ?? env.VITE_SHOPNEX_PUBLIC_URL ?? server.SHOPNEX_PUBLIC_URL,
    })
  }
  return resolveBaseUrl({ ...serverEnvironment(), runtime })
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
}) {
  let pending: Promise<SdkClient> | undefined
  const transport = () =>
    (pending ??= import('@shopnex/storefront-sdk').then(({ createStorefrontClient }) =>
      createStorefrontClient({
        baseUrl: storefrontBaseUrl(options.runtime),
        publishableKey: publishableKey(),
        customerToken: options.customerToken ?? (options.runtime === 'browser' ? () => readCustomerToken() : undefined),
        language: () => readLanguage(),
        fetch: options.fetch,
      }),
    ))
  return {
    shop: shopRepository(transport),
    products: productsRepository(transport),
    collections: collectionsRepository(transport),
    pages: pagesRepository(transport),
    menu: menuRepository(transport),
    cart: cartRepository(transport),
    checkout: checkoutRepository(transport),
    customer: customerRepository(transport),
  }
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

export type StorefrontClient = ReturnType<typeof createApiClient>
