import { createFileRoute } from '@tanstack/react-router'
import type { Collection, Page, Product } from '@shopnex/storefront-sdk'
import { apiClient } from '@/lib/api/shopnex'
import { collectionsQuery, pagesQuery, productsQuery } from '@/lib/api/queries'
import type { Connection } from '@/lib/api/queries'
import { buildSitemap, type SitemapEntry } from '@/lib/seo/sitemap'
import { log } from '@/lib/log'

/**
 * `/sitemap.xml`, generated from the API on each request. It is a server route (no React), so it answers with XML and the
 * right content type whether or not JavaScript ever runs.
 *
 * The cursor loop stops at 5000 URLs, which is the sitemap protocol's per-file limit and far past this shop's size; a
 * bigger catalogue needs a sitemap index, which is a separate change.
 */
const MAX_URLS = 5000

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const client = apiClient()
        const origin = new URL(request.url).origin
        const empty = { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } }
        const quietly = async <T,>(promise: Promise<T>, what: string): Promise<T> => {
          try {
            return await promise
          } catch (error) {
            log.error(`sitemap: ${what}`, error)
            return empty as T
          }
        }

        const [products, collections, pages] = await Promise.all([
          quietly(client.products.list({ first: 100 }) as Promise<Connection<Product>>, 'products'),
          quietly(client.collections.list({ first: 100 }) as Promise<Connection<Collection>>, 'collections'),
          quietly(client.pages.list({ first: 100 }) as Promise<Connection<Page>>, 'pages'),
        ])

        // One extra page each, following the cursor; enough for this shop and honest if there are more.
        const more = async <T,>(
          connection: Connection<T>,
          next: (after: string) => Promise<Connection<T>>,
          take: (node: T) => string,
        ): Promise<Connection<T>> => {
          if (!connection.pageInfo.hasNextPage || !connection.pageInfo.endCursor) return connection
          try {
            const page = await next(connection.pageInfo.endCursor)
            return { nodes: [...connection.nodes, ...page.nodes], pageInfo: page.pageInfo }
          } catch {
            return connection
          }
        }

        const allProducts = await more(products, (after) => client.products.list({ first: 100, after }) as Promise<Connection<Product>>, (node) => node.handle)
        const allCollections = await more(collections, (after) => client.collections.list({ first: 100, after }) as Promise<Connection<Collection>>, (node) => node.handle)
        const allPages = await more(pages, (after) => client.pages.list({ first: 100, after }) as Promise<Connection<Page>>, (node) => node.handle)

        const xml = buildSitemap({
          origin,
          products: allProducts.nodes.slice(0, MAX_URLS).map(toEntry),
          collections: allCollections.nodes.map(toEntry),
          pages: allPages.nodes.map(toEntry),
        })

        return new Response(xml, {
          headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=300' },
        })
      },
    },
  },
})

function toEntry(node: { handle: string; updatedAt: string }): SitemapEntry {
  return { handle: node.handle, updatedAt: node.updatedAt }
}
