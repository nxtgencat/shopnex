/**
 * The one guard in front of "place order". A slow network plus an impatient double click must never place two orders; the
 * API is idempotent server-side, but a second request would still show the shopper an error for an order that exists.
 *
 * It is a tiny object rather than a `useState` flag so the rule can be tested without React: `run` does nothing while a
 * request is pending, and always clears the flag, whether the request resolved or threw.
 */
export interface SubmitGuard {
  readonly pending: boolean
  run<T>(operation: () => Promise<T>): Promise<T | undefined>
}

export function createSubmitGuard(onChange?: (pending: boolean) => void): SubmitGuard {
  let pending = false

  return {
    get pending() {
      return pending
    },
    async run<T>(operation: () => Promise<T>): Promise<T | undefined> {
      if (pending) return undefined
      pending = true
      onChange?.(true)
      try {
        return await operation()
      } finally {
        pending = false
        onChange?.(false)
      }
    },
  }
}
