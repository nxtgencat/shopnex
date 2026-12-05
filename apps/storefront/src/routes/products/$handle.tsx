import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { useEffect, useMemo } from 'react'
import type { Product, Shop } from '@shopnex/storefront-sdk'
import { ProductPage } from '@/features/product/product-page'
import { apiClient } from '@/lib/api/shopnex'
import { productQuery, productsQuery, shopQuery } from '@/lib/api/queries'
import type { Connection } from '@/lib/api/queries'
import { log } from '@/lib/log'
import { buildProductHead, absoluteUrl } from '@/lib/seo/head'
import { productJsonLd, jsonLdScript } from '@/lib/seo/jsonld'
import { useAddToCart } from '@/features/cart/use-add-to-cart'

/** The storefront's own origin: `APP_URL` on the server, the current origin in the browser. One canonical shape. */
export function storefrontOrigin(): string {
  if (typeof window !== 'undefined') return window.location.origin
  return (typeof process !== 'undefined' && process.env.APP_URL) || ''
}

/**
 * `/products/$handle` — the product page, fully server-rendered: title, meta, canonical, OG image, price meta and JSON-LD
 * are in the HTML before JavaScript runs, which is what makes WhatsApp and search previews correct.
 *
 * A handle the shop does not publish throws `notFound()`: a deleted product is a 404, not an empty page with a 200.
 * The "you may also like" grid comes from the same product type when there is one, else the newest others.
 */
export const Route = createFileRoute('/products/$handle')({
  loader: async ({ context, params }) => {
    const client = apiClient()
    let product: Product
    try {
      product = (await context.queryClient.ensureQueryData(productQuery(client, params.handle))) as Product
    } catch (error) {
      log.warn(`product ${params.handle}: not readable`, error)
      throw notFound()
    }

    const [shop, related] = await Promise.all([
      context.queryClient.ensureQueryData(shopQuery(client)).catch(() => null) as Promise<Shop | null>,
      context.queryClient
        .ensureQueryData(productsQuery(client, {}))
        .catch(() => null) as Promise<Connection<Product> | null>,
    ])

    const others = (related?.nodes ?? []).filter((candidate) => candidate.handle !== product.handle)
    const sameType = others.filter((candidate) => candidate.productType === product.productType)
    const ordered = [...sameType, ...others.filter((candidate) => candidate.productType !== product.productType)]

    return { product, shop, related: ordered.slice(0, 4) }
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return { meta: [{ title: 'Not found' }, { name: 'robots', content: 'noindex' }] }
    const url = absoluteUrl(storefrontOrigin(), `/products/${params.handle}`)
    const shop = loaderData.shop ?? { name: 'Shop' }
    const head = buildProductHead(loaderData.product, shop, url, loaderData.shop?.languageCode)
    const ld = productJsonLd(loaderData.product, shop, url)
    const crumbs = productJsonLd.crumbs(loaderData.product, shop, url)
    return {
      meta: head.meta,
      links: head.links,
      scripts: [
        { type: 'application/ld+json', children: jsonLdScript(ld) },
        { type: 'application/ld+json', children: jsonLdScript(crumbs) },
      ],
    }
  },
  component: ProductRoute,
})

function ProductRoute() {
  const { product, shop, related } = Route.useLoaderData()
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
