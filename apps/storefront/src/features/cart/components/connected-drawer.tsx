import type { Shop } from '@shopnex/storefront-sdk'
import { CartDrawer } from '@/features/cart/components/cart-drawer'
import { useCart } from '@/features/cart/hooks/use-cart'
import { useCartDrawer, closeCartDrawer } from '@/features/cart/store'

export function ConnectedDrawer({ shop }: { shop: Shop | null }) {
  const open = useCartDrawer((state) => state.open)
  const cart = useCart()
  return (
    <CartDrawer
      open={open}
      onClose={closeCartDrawer}
      cart={cart.cart}
      options={cart.options}
      shop={shop}
      onSetQuantity={cart.setQuantity}
      onRemove={cart.removeLine}
      onApplyDiscount={cart.applyDiscount}
      onRemoveDiscount={cart.removeDiscount}
    />
  )
}
