import { createFileRoute, notFound } from '@tanstack/react-router'
import type { Page, Shop } from '@shopnex/storefront-sdk'
import { apiClient } from '@/lib/api/shopnex'
import { pageQuery, shopQuery } from '@/lib/api/queries'
import { log } from '@/lib/log'
import { SafeHtml } from '@/lib/safe-html'
import { SplitHeading } from '@/motion/split-headings'
import { absoluteUrl, storefrontOrigin } from '@/lib/seo/head'
import { Icon } from '@/components/ui/icon'
import { Link } from '@tanstack/react-router'

/**
 * `/pages/$handle` — the merchant's own pages (about, contact, policies), server-rendered.
 *
 * This is where all of the shop's editorial copy comes from: the home page's "how it's made", the contact page, the
 * policies. Nothing here is written into the bundle, and a handle the shop has not published is a real 404.
 */
export const Route = createFileRoute('/pages/$handle')({
  loader: async ({ context, params }) => {
    const client = apiClient()
    let page: Page
    try {
      page = (await context.queryClient.ensureQueryData(pageQuery(client, params.handle))) as Page
    } catch (error) {
      log.warn(`page ${params.handle}: not found`, error)
      throw notFound()
    }
    const shop = (await context.queryClient.ensureQueryData(shopQuery(client)).catch(() => null)) as Shop | null
    return { page, shop }
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: 'Not found' }, { name: 'robots', content: 'noindex' }] }
    const { page, shop } = loaderData
    const title = page.seo?.title?.trim() || `${page.title} — ${shop?.name ?? 'Shop'}`
    const description = page.seo?.description?.trim() || page.bodySummary
    const url = absoluteUrl(storefrontOrigin(), `/pages/${page.handle}`)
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
  component: PageRoute,
})

function PageRoute() {
  const { page } = Route.useLoaderData()
  return (
    <>
      <section className="ph mesh" style={{ '--c': '#b5705e' } as React.CSSProperties}>
        <div className="reveal mesh" />
        <div className="rings" />
        <div className="crm">
          <Link className="back" to="/" aria-label="Back home">
            <Icon name="arrowLeft" />
          </Link>
          <nav aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <i>/</i>
            <span>{page.title}</span>
          </nav>
        </div>
        <SplitHeading as="h1" className="disp h1" text={page.title} />
      </section>
      {/* The reference's editorial pages are `.lead` + `.cats` / `.stats` on the page's own gutter; a merchant page is prose,
          so it sits on the same gutter in a `.card2` surface rather than inventing a layout the design does not have. */}
      <div className="pg">
        <article className="card2" style={{ maxWidth: 820 }}>
          <SafeHtml className="prose" html={page.body} />
        </article>
      </div>
    </>
  )
}
