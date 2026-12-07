import { createFileRoute } from '@tanstack/react-router'
import type { Collection, Page, Product, Shop } from '@shopnex/storefront-sdk'
import { Home } from '@/features/home/home'
import type { CollectionCardData } from '@/features/home/collection-cards'
import { apiClient } from '@/lib/api/shopnex'
import { collectionsQuery, pageQuery, productsQuery, shopQuery } from '@/lib/api/queries'
import type { Connection } from '@/lib/api/queries'
import { log } from '@/lib/log'

/**
 * The home page, server-rendered: the hero product, the collections, the featured grid and the process page are all in the
 * HTML before any JavaScript runs, which is what makes the first paint (and a link preview) honest.
 *
 * Every read is individually optional: a shop with no collections still has products, a shop with no page has no process
 * section. A failure is logged and the section is omitted rather than taking the page down.
 *
 * The three collection cards need a lead product and a count. `Collection` carries neither on this contract, so each card is
 * composed from a genuine read of that collection's products (`products.list({ collection })`), with `first: 1` for the lead
 * and the returned total for the count. That is three extra requests on the home page, cached by the query layer with the
 * same 60 s catalogue freshness, and it is the only way to show a real count instead of inventing one from a title.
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

    const [shop, products, collections, page, kindWords, newsletter] = await Promise.all([
      quietly(context.queryClient.ensureQueryData(shopQuery(client)) as Promise<Shop>, 'shop'),
      quietly(context.queryClient.ensureQueryData(productsQuery(client, {})) as Promise<Connection<Product>>, 'products'),
      quietly(context.queryClient.ensureQueryData(collectionsQuery(client, 3)) as Promise<Connection<Collection>>, 'collections'),
      quietly(context.queryClient.ensureQueryData(pageQuery(client, 'made-in-layers')) as Promise<Page>, 'process page'),
      // The reference's testimonials and newsletter, as pages the shop owns. No page, no section — see home-extras.tsx.
      quietly(context.queryClient.ensureQueryData(pageQuery(client, 'kind-words')) as Promise<Page>, 'kind words page'),
      quietly(context.queryClient.ensureQueryData(pageQuery(client, 'newsletter')) as Promise<Page>, 'newsletter page'),
    ])

    const cards = await Promise.all(
      (collections?.nodes ?? []).slice(0, 3).map(async (collection): Promise<CollectionCardData> => {
        const members = await quietly(
          context.queryClient.ensureQueryData(productsQuery(client, { collection: collection.handle })) as Promise<
            Connection<Product>
          >,
          `collection ${collection.handle}`,
        )
        return { collection, lead: members?.nodes[0] ?? null, count: members?.nodes.length ?? 0 }
      }),
    )

    return {
      shop,
      products: products?.nodes ?? [],
      cards,
      page: page ? { title: page.title, body: page.body } : null,
      extras: { kindWords, newsletter },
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
  const { shop, products, cards, page, extras } = Route.useLoaderData()
  const brand = shop ?? { name: 'Shop', currencyCode: 'USD', languageCode: 'en' }
  return <Home shop={brand} products={products} collections={cards} page={page} extras={extras} />
}
