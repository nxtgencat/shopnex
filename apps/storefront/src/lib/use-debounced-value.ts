import { useEffect, useState } from 'react'

/**
 * Returns `value` only after it has stopped changing for `delay` ms.
 *
 * The checkout quote is a network request whose key includes the address; without this, every keystroke is a new request.
 * A short delay keeps the totals responsive while a shopper finishes a line, and collapses a burst of typing into one call.
 */
export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [JSON.stringify(value), delay])

  return debounced
}
