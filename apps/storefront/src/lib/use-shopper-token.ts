import { useEffect } from 'react'
import { useStore } from 'zustand'
import { cartToken, customerToken, shopperTokens } from '@/lib/auth'

export function useShopperToken(kind: 'cart' | 'customer'): string | null {
  const token = useStore(shopperTokens, (state) => state[kind])
  useEffect(() => {
    const sync = () => shopperTokens.setState({ [kind]: (kind === 'cart' ? cartToken : customerToken).get() })
    sync()
    if (kind === 'cart') return
    window.addEventListener('storage', sync)
    window.addEventListener('focus', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('focus', sync)
    }
  }, [kind])
  return token
}
