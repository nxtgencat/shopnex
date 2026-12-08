import { palette } from '@/styles/palette'
import { getRouteApi, Link, notFound } from '@tanstack/react-router'
import { SafeHtml } from '@/lib/safe-html'
import { SplitHeading } from '@/motion/split-headings'
import { Icon } from '@/components/ui/icon'

const route = getRouteApi('/pages/$handle')

/**
 * A merchant page — anything under `/pages/<handle>` except `about`, which has the storefront's own layout.
 *
 * The loader loads a page for every handle, but `null` is possible: the About route tolerates a missing page because the
 * studio copy stands on its own, and this component is only rendered for handles with no studio page. Throwing `notFound()`
 * here keeps that invariant honest instead of rendering an empty shell.
 */
export function PageRoute() {
  const { page } = route.useLoaderData()
  if (!page) throw notFound()

  return (
    <>
      <section className="ph mesh" style={{ '--c': palette.terracotta } as React.CSSProperties}>
        <div className="reveal mesh" />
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
