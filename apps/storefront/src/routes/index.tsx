import { createFileRoute } from '@tanstack/react-router'
import type { Collection, Page, Product } from '@shopnex/storefront-sdk'
import { Home } from '@/features/home/home'
import { apiClient } from '@/lib/api/shopnex'
import { collectionsQuery, pageQuery, productsQuery, shopQuery } from '@/lib/api/queries'
import type { Connection } from '@/lib/api/queries'
import { log } from '@/lib/log'
import type { Shop } from '@shopnex/storefront-sdk'

/**
 * The home page, server-rendered: the hero product, the collections, the featured grid and the process page are all in the
 * HTML before any JavaScript runs, which is what makes the first paint (and a link preview) honest.
 *
 * Every read is individually optional: a shop with no collections still has products, a shop with no page has no
 * process section. A failure is logged and the section is omitted rather than taking the page down.
 */
export const Route = createFileRoute('/')({
  loader: async ({ context }) => {
    const client = apiClient()
    const quietly = async <T,>(promise: Promise<T>, what: string): Promise<T | null> => {
      try {
        return await promise
      } catch (error) {
        log.error(`home: ${what}`, error)
        return null
      }
    }

    const [shop, products, collections, page] = await Promise.all([
      quietly(context.queryClient.ensureQueryData(shopQuery(client)) as Promise<Shop>, 'shop'),
      quietly(context.queryClient.ensureQueryData(productsQuery(client, {})) as Promise<Connection<Product>>, 'products'),
      quietly(context.queryClient.ensureQueryData(collectionsQuery(client, 3)) as Promise<Connection<Collection>>, 'collections'),
      quietly(context.queryClient.ensureQueryData(pageQuery(client, 'made-in-layers')) as Promise<Page>, 'process page'),
    ])

    return {
      shop,
      products: products?.nodes ?? [],
      collections: collections?.nodes ?? [],
      page: page ? { title: page.title, body: page.body } : null,
    }
  },
  head: ({ loaderData }) => {
    const shop = loaderData?.shop
    return {
      meta: [
        { title: shop?.seo.title?.trim() || shop?.name || 'Shop' },
        ...(shop?.seo.description ? [{ name: 'description', content: shop.seo.description }] : []),
      ],
    }
  },
  component: HomeRoute,
})

function HomeRoute() {
  const { shop, products, collections, page } = Route.useLoaderData()
  const brand = shop ?? { name: 'Shop', currencyCode: 'USD', languageCode: 'en' }
  return <Home shop={brand} products={products} collections={collections} page={page} />
}
