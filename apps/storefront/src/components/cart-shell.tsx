import { useCallback, useEffect, useState } from 'react'
import type { Shop } from '@shopnex/storefront-sdk'
import { CartDrawer } from '@/components/cart-drawer'
import { useCart } from '@/features/cart/use-cart'

/**
 * The drawer's open state and the header's handler, kept in one component so the header, the drawer and the badge share a
 * single cart query (never three copies of the count).
 *
 * The header dispatches a `shopnex:open-cart` event (the add-to-cart hook does the same after a successful add); this
 * component listens, so no feature has to import the header to open a cart.
 */
export function CartShell({ shop, children }: { shop: Shop | null; children: (state: { openCart: () => void }) => React.ReactNode }) {
  const cart = useCart()
  const [open, setOpen] = useState(false)
  const openCart = useCallback(() => setOpen(true), [])
  const closeCart = useCallback(() => setOpen(false), [])

  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener('shopnex:open-cart', onOpen)
    return () => window.removeEventListener('shopnex:open-cart', onOpen)
  }, [])

  return (
    <>
      {children({ openCart })}
      <CartDrawer
        open={open}
        onClose={closeCart}
        cart={cart.cart}
        options={cart.options}
        shop={shop}
        onSetQuantity={cart.setQuantity}
        onRemove={cart.removeLine}
        onApplyDiscount={cart.applyDiscount}
        onRemoveDiscount={cart.removeDiscount}
      />
    </>
  )
}
