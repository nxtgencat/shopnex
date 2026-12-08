import { getRouteApi } from '@tanstack/react-router'
import { useRouter } from '@tanstack/react-router'
import { useEffect, useMemo } from 'react'
import { ProductPage } from '@/features/product/components/product-page'
import { useAddToCart } from '@/features/cart/hooks/use-add-to-cart'

const route = getRouteApi('/products/$handle')

export function ProductRoute() {
  const { product, shop, related } = route.useLoaderData()
  const addToCart = useAddToCart()
  const router = useRouter()

  // The page is a real navigation target: after a client-side visit, the new document title is already correct because the
  // route's head ran. This only scrolls to the top, as a new page should.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [product.handle])

  const onAddToCart = useMemo(
    () => async (variantId: string, quantity: number) => {
      await addToCart(variantId, quantity)
      void router.invalidate()
    },
    [addToCart, router],
  )

  return (
    <ProductPage
      product={product}
      language={shop?.languageCode}
      related={related}
      onAddToCart={onAddToCart}
    />
  )
}
