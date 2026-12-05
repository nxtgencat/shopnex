/**
 * The only place this app writes to the console. Every call site goes through here so logging is one decision, and
 * production quiet except for real failures. `context` is a short, human label ("cart add", "checkout options"), never
 * a customer's email or a token.
 */
export const log = {
  error(context: string, error: unknown): void {
    if (!import.meta.env.DEV) return
    // eslint-disable-next-line no-console
    console.error(`[storefront] ${context}`, error)
  },
  warn(context: string, detail?: unknown): void {
    if (!import.meta.env.DEV) return
    // eslint-disable-next-line no-console
    console.warn(`[storefront] ${context}`, detail)
  },
}
