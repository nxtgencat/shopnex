import { createFileRoute } from '@tanstack/react-router'
import type { Product, Shop } from '@shopnex/storefront-sdk'
import { CatalogPage } from '@/features/catalog/catalog-page'
import { parseCatalogSearch, toCatalogQuery } from '@/features/catalog/search-params'
import { apiClient } from '@/lib/api/shopnex'
import { productsQuery, shopQuery } from '@/lib/api/queries'
import type { Connection } from '@/lib/api/queries'
import { log } from '@/lib/log'

/**
 * `/search` — the same catalogue grid, with the query as its title. An empty or unmatched search is `noindex`: a result
 * page for a typo has no business in a search engine.
 */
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
    const name = shop?.name ?? 'Shop'
    return {
      meta: [
        { title: `Search — ${name}` },
        { name: 'robots', content: 'noindex' },
      ],
    }
  },
  component: SearchRoute,
})

function SearchRoute() {
  const { shop, products, nextCursor } = Route.useLoaderData()
  const search = Route.useSearch()
  return (
    <CatalogPage
      title={search.q ? `Search: ${search.q}` : 'Search'}
      language={shop?.languageCode || 'en'}
      products={products}
      nextCursor={nextCursor}
      search={search}
      basePath="/search"
    />
  )
}
