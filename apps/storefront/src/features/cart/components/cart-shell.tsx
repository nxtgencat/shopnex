import { lazy, Suspense, useEffect } from 'react'
import type { Shop } from '@shopnex/storefront-sdk'
import { openCartDrawer, useCartDrawer } from '@/features/cart/store'

const ConnectedDrawer = lazy(() =>
  import('./connected-drawer').then(({ ConnectedDrawer }) => ({ default: ConnectedDrawer })),
)

export function CartShell({ shop }: { shop: Shop | null }) {
  const mounted = useCartDrawer((state) => state.mounted)
  const open = useCartDrawer((state) => state.open)

  useEffect(() => {
    window.addEventListener('shopnex:open-cart', openCartDrawer)
    return () => window.removeEventListener('shopnex:open-cart', openCartDrawer)
  }, [])

  const shadow = <div className="closed-cart-shadow" aria-hidden="true" />
  if (!mounted) return shadow
  return (
    <Suspense fallback={shadow}>
      {!open ? shadow : null}
      <ConnectedDrawer shop={shop} />
    </Suspense>
  )
}
