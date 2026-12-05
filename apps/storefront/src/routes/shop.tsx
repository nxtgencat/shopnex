import { createFileRoute } from '@tanstack/react-router'
import type { Collection, Product, Shop } from '@shopnex/storefront-sdk'
import { absoluteUrl, storefrontOrigin } from '@/lib/seo/head'
import { CatalogPage } from '@/features/catalog/catalog-page'
import { parseCatalogSearch, toCatalogQuery } from '@/features/catalog/search-params'
import { apiClient } from '@/lib/api/shopnex'
import { collectionsQuery, productsQuery, shopQuery } from '@/lib/api/queries'
import type { Connection } from '@/lib/api/queries'
import { log } from '@/lib/log'

/**
 * `/shop` — the whole catalogue, server-rendered. The filters come from the URL and are applied by the API, so the HTML for
 * `?sort=price-asc` is already the sorted page.
 */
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

    return {
      shop,
      products: products?.nodes ?? [],
      nextCursor: products?.pageInfo.hasNextPage ? (products.pageInfo.endCursor ?? null) : null,
      collections: collections?.nodes ?? [],
    }
  },
  head: ({ loaderData }) => {
    const shop = loaderData?.shop
    const name = shop?.name ?? 'Shop'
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

function ShopRoute() {
  const { shop, products, nextCursor, collections } = Route.useLoaderData()
  const search = Route.useSearch()
  return (
    <CatalogPage
      title="Shop"
      language={shop?.languageCode || 'en'}
      products={products}
      nextCursor={nextCursor}
      search={search}
      basePath="/shop"
      collections={collections}
    />
  )
}
