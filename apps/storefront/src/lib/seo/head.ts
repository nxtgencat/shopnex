import { serverEnvironment } from '@/lib/env'
import type { Product, Shop } from '@shopnex/storefront-sdk'

/**
 * The product page's head. Social previews (WhatsApp, Slack, X, iMessage) do not run JavaScript, so these tags must be in
 * the server's HTML — which is why the product route loads on the server.
 *
 * Precedence, as Shopify documents it: the product's own SEO title/description win; otherwise the title is
 * `"{product} — {shop}"` and the description is the product's plain-text description, cut to a preview-safe length.
 *
 * The image is the product's own, never the shop's logo: a shared vase should look like the vase. A product with no image
 * declares no `og:image` at all, rather than an empty one.
 */
export interface HeadMeta {
  title?: string
  name?: string
  property?: string
  content?: string
}

export interface HeadLink {
  rel: string
  href: string
}

export interface Head {
  meta: HeadMeta[]
  links?: HeadLink[]
}

const DESCRIPTION_LIMIT = 300

export function buildProductHead(
  product: Pick<Product, 'title' | 'description' | 'featuredImage' | 'priceRange' | 'availableForSale' | 'seo'>,
  shop: Pick<Shop, 'name'> & { currencyCode?: string },
  url: string,
  language?: string,
): Head {
  const title = product.seo?.title?.trim() || `${product.title} — ${shop.name}`
  const description = cut(product.seo?.description?.trim() || product.description)
  const image = product.featuredImage?.url
  const price = product.priceRange.minVariantPrice

  const meta: HeadMeta[] = [
    { title },
    { name: 'description', content: description },
    { name: 'robots', content: 'index,follow' },
    { property: 'og:type', content: 'product' },
    { property: 'og:title', content: product.seo?.title?.trim() || product.title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: url },
    ...(image ? [{ property: 'og:image', content: image }] : []),
    ...(image ? [{ property: 'og:image:alt', content: product.featuredImage?.altText ?? product.title }] : []),
    // The price the preview shows must be the price the shopper sees. Minor units go to major here, as a string.
    { property: 'product:price:amount', content: majorUnits(price.amountMinor, price.currencyCode, language).toFixed(2) },
    { property: 'product:price:currency', content: price.currencyCode },
    { property: 'product:availability', content: product.availableForSale ? 'in stock' : 'out of stock' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: product.seo?.title?.trim() || product.title },
    { name: 'twitter:description', content: description },
    ...(image ? [{ name: 'twitter:image', content: image }] : []),
  ]

  return { meta, links: [{ rel: 'canonical', href: url }] }
}

function cut(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > DESCRIPTION_LIMIT ? `${clean.slice(0, DESCRIPTION_LIMIT - 1).trimEnd()}…` : clean
}

/** Minor units to the major-unit number the preview and structured data need. */
export function majorUnits(amountMinor: number, currencyCode: string, language?: string): number {
  const digits = (() => {
    try {
      return (
        new Intl.NumberFormat(currencyCode === 'INR' ? 'en-IN' : (language ?? 'en'), {
          style: 'currency',
          currency: currencyCode,
        }).resolvedOptions().maximumFractionDigits ?? 2
      )
    } catch {
      return 2
    }
  })()
  return amountMinor / 10 ** digits
}

/** An absolute URL for the current page, from the configured origin. Canonical URLs must never be relative. */
export function absoluteUrl(origin: string, path: string): string {
  return `${origin.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`
}

/**
 * The storefront's own origin, for absolute canonicals and sitemap URLs.
 *
 * On the server it is `APP_URL`, because behind Caddy the request host is `127.0.0.1:4321` and a canonical built from it
 * would leak the internal address and split the index when the shop sits behind a proxy or CDN. In the browser it is the
 * page's own origin, which is already correct.
 */
export function storefrontOrigin(): string {
  if (typeof window !== 'undefined') return window.location.origin
  return serverEnvironment().APP_URL || ''
}
