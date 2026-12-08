import { createFileRoute, notFound } from '@tanstack/react-router'
import type { Collection, Product, Shop } from '@shopnex/storefront-sdk'
import { parseCatalogSearch, toCatalogQuery } from '@/features/catalog/search-params'
import { apiClient } from '@/data/api/client'
import { collectionQuery, productsQuery, shopQuery } from '@/data/api/queries'
import type { Connection } from '@/data/api/queries'
import { absoluteUrl, storefrontOrigin } from '@/lib/seo/head'
import { log } from '@/lib/log'
import { CollectionRoute } from '@/features/catalog/components/collection-route'
import { brandName } from '@/lib/brand'

export const Route = createFileRoute('/collections/$handle')({
  validateSearch: (search: Record<string, unknown>) => parseCatalogSearch(search),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, params, deps }) => {
    const client = apiClient()
    const quietly = async <T,>(promise: Promise<T>, what: string): Promise<T | null> => {
      try {
        return await promise
      } catch (error) {
        log.error(`collection ${params.handle}: ${what}`, error)
        return null
      }
    }

    const collection = await quietly(
      context.queryClient.ensureQueryData(collectionQuery(client, params.handle)) as Promise<Collection>,
      'collection',
    )
    if (!collection) throw notFound()

    const [shop, products] = await Promise.all([
      quietly(context.queryClient.ensureQueryData(shopQuery(client)) as Promise<Shop>, 'shop'),
      quietly(
        context.queryClient.ensureQueryData(productsQuery(client, { ...toCatalogQuery(deps), collection: collection.handle })) as Promise<
          Connection<Product>
        >,
        'products',
      ),
    ])

    return {
      shop,
      collection,
      products: products?.nodes ?? [],
      nextCursor: products?.pageInfo.hasNextPage ? (products.pageInfo.endCursor ?? null) : null,
    }
  },
  head: ({ loaderData }) => {
    const collection = loaderData?.collection
    const shop = loaderData?.shop
    const name = collection?.title ?? 'Collection'
    const shopName = brandName(shop?.name)
    const description = collection?.seo?.description?.trim() || collection?.description?.trim()
    const url = absoluteUrl(storefrontOrigin(), `/collections/${collection?.handle ?? ''}`)
    return {
      links: [{ rel: 'canonical', href: url }],
      meta: [
        { property: 'og:url', content: url },
        { title: collection?.seo?.title?.trim() || `${name} — ${shopName}` },
        ...(description ? [{ name: 'description', content: description }] : []),
        ...(collection?.image?.url ? [{ property: 'og:image', content: collection.image.url }] : []),
      ],
    }
  },
  component: CollectionRoute,
})
