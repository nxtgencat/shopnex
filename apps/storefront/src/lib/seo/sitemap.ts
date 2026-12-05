/**
 * The sitemap, built from the API every time it is requested: a product the merchant publishes appears without a deploy,
 * and a product they unpublish disappears. It lists only pages a crawler should index — never a cart, checkout, account,
 * order or search URL, and never a page the shop has hidden (the API already leaves those out).
 *
 * `lastmod` is the record's own `updatedAt`, not the build time: a deploy that changes nothing should not tell Google
 * every page changed.
 */
export interface SitemapEntry {
  handle: string
  updatedAt: string
}

export interface SitemapInput {
  origin: string
  products: SitemapEntry[]
  collections: SitemapEntry[]
  pages: SitemapEntry[]
  /** The home page's own update time, when known; omitted means no lastmod on `/`. */
  homeUpdatedAt?: string | null
}

export function absolute(origin: string, path: string): string {
  const base = origin.replace(/\/$/, '')
  const suffix = path.startsWith('/') ? path : `/${path}`
  return `${base}${suffix}`
}

export function buildSitemap(input: SitemapInput): string {
  const urls: { loc: string; lastmod?: string }[] = [{ loc: absolute(input.origin, '/'), lastmod: input.homeUpdatedAt ?? undefined }]

  for (const product of input.products) {
    urls.push({ loc: absolute(input.origin, `/products/${encodeURIComponent(product.handle)}`), lastmod: product.updatedAt })
  }
  for (const collection of input.collections) {
    urls.push({
      loc: absolute(input.origin, `/collections/${encodeURIComponent(collection.handle)}`),
      lastmod: collection.updatedAt,
    })
  }
  for (const page of input.pages) {
    urls.push({ loc: absolute(input.origin, `/pages/${encodeURIComponent(page.handle)}`), lastmod: page.updatedAt })
  }

  const body = urls
    .map(
      (url) =>
        `  <url>\n    <loc>${escapeXml(url.loc)}</loc>${
          url.lastmod ? `\n    <lastmod>${escapeXml(url.lastmod)}</lastmod>` : ''
        }\n  </url>`,
    )
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}
