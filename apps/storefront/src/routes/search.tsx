import { createFileRoute } from '@tanstack/react-router'
import type { Product, Shop } from '@shopnex/storefront-sdk'
import { parseCatalogSearch, toCatalogQuery } from '@/features/catalog/search-params'
import { apiClient } from '@/data/api/client'
import { productsQuery, shopQuery } from '@/data/api/queries'
import type { Connection } from '@/data/api/queries'
import { log } from '@/lib/log'
import { SearchRoute } from '@/features/catalog/components/search-route'
import { brandName } from '@/lib/brand'

export const Route = createFileRoute('/search')({
  validateSearch: (search: Record<string, unknown>) => parseCatalogSearch(search),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    const client = apiClient()
    const quietly = async <T,>(promise: Promise<T>, what: string): Promise<T | null> => {
      try {
        return await promise
      } catch (error) {
        log.error(`search: ${what}`, error)
        return null
      }
    }

    const filter = toCatalogQuery(deps)
    const [shop, products] = await Promise.all([
      quietly(context.queryClient.ensureQueryData(shopQuery(client)) as Promise<Shop>, 'shop'),
      deps.q
        ? quietly(context.queryClient.ensureQueryData(productsQuery(client, filter)) as Promise<Connection<Product>>, 'products')
        : Promise.resolve<Connection<Product> | null>({ nodes: [], pageInfo: { hasNextPage: false, endCursor: null } }),
    ])

    return {
      shop,
      products: products?.nodes ?? [],
      nextCursor: products?.pageInfo.hasNextPage ? (products.pageInfo.endCursor ?? null) : null,
    }
  },
  head: ({ loaderData }) => {
    const shop = loaderData?.shop
    const name = brandName(shop?.name)
    return {
      meta: [
        { title: `Search — ${name}` },
        { name: 'robots', content: 'noindex' },
      ],
    }
  },
  component: SearchRoute,
})
