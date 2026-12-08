import { createFileRoute } from '@tanstack/react-router'
import type { Collection, Page, Product, Shop } from '@shopnex/storefront-sdk'
import type { CollectionCardData } from '@/features/home/components/collection-cards'
import { apiClient } from '@/data/api/client'
import { collectionsQuery, pageQuery, productsQuery, shopQuery } from '@/data/api/queries'
import type { Connection } from '@/data/api/queries'
import { log } from '@/lib/log'
import { HomeRoute } from '@/features/home/components/home-route'
import { brandName } from '@/lib/brand'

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
    const heroImage = loaderData?.products[0]?.featuredImage?.url
    return {
      ...(heroImage ? { links: [{ rel: 'preload', as: 'image', href: heroImage, fetchPriority: 'high' }] } : {}),
      meta: [
        { title: shop?.seo.title?.trim() && !/shopnex/i.test(shop.seo.title) ? shop.seo.title.trim() : brandName(shop?.name) },
        ...(shop?.seo.description ? [{ name: 'description', content: shop.seo.description }] : []),
      ],
    }
  },
  component: HomeRoute,
})
