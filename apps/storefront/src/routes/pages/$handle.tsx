import { createFileRoute, notFound } from '@tanstack/react-router'
import type { Page, Shop } from '@shopnex/storefront-sdk'
import { apiClient } from '@/data/api/client'
import { pageQuery, shopQuery } from '@/data/api/queries'
import { log } from '@/lib/log'
import { absoluteUrl, storefrontOrigin } from '@/lib/seo/head'
import { ABOUT_INTRO } from '@/data/about-content'
import { AboutPage } from '@/features/editorial/components/about-page'
import { PageRoute } from '@/features/editorial/components/editorial-route'
import { brandName } from '@/lib/brand'

/**
 * The storefront's own pages.
 *
 * These are *not* merchant content and do not read the pages table. The storefront ships a written, designed About page, and
 * the seeded shop's `about` row is demo boilerplate ("This is a demo store running on ShopNex…") that has no business
 * appearing on it. Rendering it fixed is also the point: a storefront with no admin content still has a complete site.
 *
 * Every other handle under `/pages/` is merchant content and is read normally.
 */
const STUDIO_PAGES = new Set(['about'])

export const Route = createFileRoute('/pages/$handle')({
  loader: async ({ context, params }) => {
    const client = apiClient()
    const isStudio = STUDIO_PAGES.has(params.handle)
    const shop = (await context.queryClient.ensureQueryData(shopQuery(client)).catch(() => null)) as Shop | null

    // A studio page never reads the pages table, so a stale merchant row cannot leak into it.
    if (isStudio) return { page: null, shop, handle: params.handle }

    let page: Page
    try {
      page = (await context.queryClient.ensureQueryData(pageQuery(client, params.handle))) as Page
    } catch (error) {
      log.warn(`page ${params.handle}: not found`, error)
      throw notFound()
    }
    return { page, shop, handle: params.handle }
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: 'Not found' }, { name: 'robots', content: 'noindex' }] }
    const { page, shop, handle } = loaderData
    const url = absoluteUrl(storefrontOrigin(), `/pages/${handle}`)
    if (STUDIO_PAGES.has(handle)) {
      const title = `${ABOUT_INTRO.title} — ${brandName(shop?.name)}`
      const description = ABOUT_INTRO.lead
      return {
        links: [{ rel: 'canonical', href: url }],
        meta: [
          { property: 'og:type', content: 'website' },
          { property: 'og:url', content: url },
          { title },
          { name: 'description', content: description },
          { property: 'og:title', content: title },
          { property: 'og:description', content: description },
        ],
      }
    }
    if (!page) return { meta: [{ title: 'Not found' }, { name: 'robots', content: 'noindex' }] }
    const title = page.seo?.title?.trim() || `${page.title} — ${brandName(shop?.name)}`
    const description = page.seo?.description?.trim() || page.bodySummary
    return {
      links: [{ rel: 'canonical', href: url }],
      meta: [
        { property: 'og:type', content: 'article' },
        { property: 'og:url', content: url },
        { title },
        ...(description ? [{ name: 'description', content: description }] : []),
        { property: 'og:title', content: page.title },
        ...(description ? [{ property: 'og:description', content: description }] : []),
      ],
    }
  },
  component: PagesRoute,
})

function PagesRoute() {
  const { handle } = Route.useLoaderData()
  if (STUDIO_PAGES.has(handle)) return <AboutPage />
  return <PageRoute />
}
