import { createFileRoute, notFound } from '@tanstack/react-router'
import type { Product, Shop } from '@shopnex/storefront-sdk'
import { apiClient } from '@/data/api/client'
import { productQuery, productsQuery, shopQuery } from '@/data/api/queries'
import type { Connection } from '@/data/api/queries'
import { log } from '@/lib/log'
import { buildProductHead, absoluteUrl, storefrontOrigin } from '@/lib/seo/head'
import { productJsonLd, jsonLdScript } from '@/lib/seo/jsonld'
import { ProductRoute } from '@/features/product/components/product-route'
import { brandName } from '@/lib/brand'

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
    const shop = { ...(loaderData.shop ?? {}), name: brandName(loaderData.shop?.name) } as Shop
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
