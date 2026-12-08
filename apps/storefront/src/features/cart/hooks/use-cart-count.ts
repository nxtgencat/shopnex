import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { browserClient } from '@/data/api/client'
import { cartQuery } from '@/data/api/queries'
import { useShopperToken } from '@/lib/use-shopper-token'
import { shoppingCart } from '@/lib/domain/order'

export function useCartCount(): number {
  const client = useMemo(() => browserClient(), [])
  const token = useShopperToken('cart')
  return useQuery({
    ...cartQuery(client, token),
    retry: false,
    select: (cart) => shoppingCart(cart)?.totalQuantity ?? 0,
  }).data ?? 0
}
