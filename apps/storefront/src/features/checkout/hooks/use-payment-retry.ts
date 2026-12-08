import { useState } from 'react'
import { browserClient } from '@/data/api/client'

const fallback = 'The payment could not be started. Try again in a moment.'

export function usePaymentRetry(readCartToken: () => string | null) {
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function retry() {
    const token = readCartToken()
    if (!token) return
    setStarting(true)
    setError(null)
    try {
      const result = await browserClient().checkout.retry({ cartId: token })
      if (result.paymentUrl) {
        window.location.assign(result.paymentUrl)
        return
      }
      setError(result.error ?? fallback)
    } catch {
      setError(fallback)
    }
    setStarting(false)
  }

  return { starting, error, retry }
}
