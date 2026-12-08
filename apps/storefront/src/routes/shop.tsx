import { createFileRoute } from '@tanstack/react-router'
import type { Collection, Product, Shop } from '@shopnex/storefront-sdk'
import { absoluteUrl, storefrontOrigin } from '@/lib/seo/head'
import { parseCatalogSearch, toCatalogQuery } from '@/features/catalog/search-params'
import { apiClient } from '@/data/api/client'
import { collectionsQuery, productsQuery, shopQuery } from '@/data/api/queries'
import type { Connection } from '@/data/api/queries'
import { log } from '@/lib/log'
import { ShopRoute } from '@/features/catalog/components/shop-route'
import { brandName } from '@/lib/brand'

export const Route = createFileRoute('/shop')({
  validateSearch: (search: Record<string, unknown>) => parseCatalogSearch(search),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    const client = apiClient()
    const quietly = async <T,>(promise: Promise<T>, what: string): Promise<T | null> => {
      try {
        return await promise
      } catch (error) {
        log.error(`shop: ${what}`, error)
        return null
      }
    }

    const filter = toCatalogQuery(deps)
    const [shop, products, collections] = await Promise.all([
      quietly(context.queryClient.ensureQueryData(shopQuery(client)) as Promise<Shop>, 'shop'),
      quietly(context.queryClient.ensureQueryData(productsQuery(client, filter)) as Promise<Connection<Product>>, 'products'),
      quietly(context.queryClient.ensureQueryData(collectionsQuery(client, 12)) as Promise<Connection<Collection>>, 'collections'),
    ])

    // Each rail chip needs the category's own count, which the collection record does not carry. One read per collection,
    // cached with the rest of the catalogue, is the only honest source (an invented "0 pieces" would mislead a filter).
    const categories = await Promise.all(
      (collections?.nodes ?? []).map(async (collection) => {
        const members = await quietly(
          context.queryClient.ensureQueryData(productsQuery(client, { collection: collection.handle })) as Promise<
            Connection<Product>
          >,
          `collection ${collection.handle}`,
        )
        return { collection, count: members?.nodes.length ?? 0 }
      }),
    )

    return {
      shop,
      products: products?.nodes ?? [],
      nextCursor: products?.pageInfo.hasNextPage ? (products.pageInfo.endCursor ?? null) : null,
      categories,
    }
  },
  head: ({ loaderData }) => {
    const shop = loaderData?.shop
    const name = brandName(shop?.name)
    return {
      meta: [
        { title: `Shop — ${name}` },
        {
          name: 'description',
          content: `Every piece in the ${name} catalogue: browse, filter and sort the collection.`,
        },
      ],
      links: [{ rel: 'canonical', href: absoluteUrl(storefrontOrigin(), '/shop') }],
    }
  },
  component: ShopRoute,
})
