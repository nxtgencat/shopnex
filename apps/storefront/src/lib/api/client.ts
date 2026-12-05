/**
 * The storefront process is not the API process, so they are two different origins: server-side loaders call the API
 * directly at SHOPNEX_URL, and the browser calls SHOPNEX_PUBLIC_URL (which may be the same host, or a public one).
 *
 * The one mistake this function exists to prevent: a storefront served at https://shop.example whose SHOPNEX_PUBLIC_URL
 * is https://shop.example would call itself from the server and loop. SSR never uses the public URL.
 */
export interface BaseUrlEnv {
  runtime: 'server' | 'browser'
  SHOPNEX_URL?: string
  SHOPNEX_PUBLIC_URL?: string
}

export function resolveBaseUrl(env: BaseUrlEnv): string {
  const url = env.runtime === 'browser' ? (env.SHOPNEX_PUBLIC_URL ?? env.SHOPNEX_URL) : env.SHOPNEX_URL
  if (!url) throw new Error('SHOPNEX_URL is not set')
  return url.replace(/\/$/, '')
}
