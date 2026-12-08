import { isDevelopment } from '@/lib/env'
/**
 * The one place this app logs.
 *
 * A storefront is not a ShopNex "app": it has no client id, no key and no Admin API access, so `@shopnex/app` (and with it
 * `@shopnex/log`) is not its dependency. The repo's rule is that an app imports only the public packages, and the public
 * package for a client app would pull an SDK this app must not have. So this module is the storefront's own logger:
 *
 * - **Development only.** `import.meta.env.DEV` is false in a production build, where a storefront should not print
 *   provider errors or a shopper's own data to a console (and the browser console is not a log sink).
 * - **Redacted by construction.** Callers pass a short context label and the error; the error is logged as an object, never
 *   string-concatenated, and no token, email or request body is ever passed here.
 */
const isDev = (() => {
  try {
    return isDevelopment()
  } catch {
    return false
  }
})()

export const log = {
  error(context: string, error: unknown): void {
    if (!isDev) return
    // eslint-disable-next-line no-restricted-properties -- the single, deliberate console access in this app; see the docblock.
    console.error(`[storefront] ${context}`, error)
  },
  warn(context: string, detail?: unknown): void {
    if (!isDev) return
    // eslint-disable-next-line no-restricted-properties -- the single, deliberate console access in this app; see the docblock.
    console.warn(`[storefront] ${context}`, detail)
  },
}
