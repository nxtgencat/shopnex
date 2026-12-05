/**
 * The storefront's Content-Security-Policy, generated per request with a fresh nonce.
 *
 * Why a nonce and not `'unsafe-inline'` for scripts: TanStack Start hydrates the page with inline boot scripts, and a nonce
 * lets exactly those run while refusing any other inline script — including one injected through a merchant's page HTML
 * that slipped past sanitizing. `style-src` is different: the design sets inline `--c` custom properties on dozens of
 * elements, so inline styles are the design, not a risk (a style cannot read a token or call an API).
 *
 * The policy changes what an attacker can do, not just what the browser reports:
 * - `frame-ancestors 'none'`: this storefront is never embedded, so clickjacking has no surface.
 * - `object-src 'none'`, `base-uri 'self'`: no plugin objects, no injected `<base>`.
 * - `connect-src` names the API origin, so a script cannot exfiltrate a token to another host even if it runs.
 * - Merchant script origins are allow-listed by **origin**, never by full URL, so a path cannot be swapped for another
 *   resource on the same host.
 */
export interface CspInput {
  nonce: string
  /** Full script URLs from `shop.scripts`; only their origins are used. */
  scripts: string[]
  /** The API origin the browser calls. Its scheme is allowed for images too (media is served from there). */
  apiOrigin?: string
  /** Extra image hosts, e.g. a CDN a merchant uses for product media. */
  imageOrigins?: string[]
}

export function buildCsp(input: CspInput): string {
  const scriptOrigins = unique(input.scripts.map(originOf).filter((value): value is string => Boolean(value)))
  // Product media is served by the API itself (`APP_URL/api/files/...`), which is https in production and http on
  // localhost. Allowing only `https:` would block every product image in development, so the API origin is named.
  const imageOrigins = unique(["'self'", 'https:', ...(input.apiOrigin ? [input.apiOrigin] : []), ...(input.imageOrigins ?? [])])
  const connect = unique(["'self'", ...(input.apiOrigin ? [input.apiOrigin] : []), ...scriptOrigins])

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${input.nonce}'${scriptOrigins.length > 0 ? ` ${scriptOrigins.join(' ')}` : ''}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src ${imageOrigins.join(' ')} data: blob:`,
    "font-src 'self'",
    `connect-src ${connect.join(' ')}`,
    "media-src 'self' https:",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

function originOf(value: string): string | null {
  try {
    const url = new URL(value)
    return `${url.protocol}//${url.host}`
  } catch {
    return null
  }
}

function unique(values: string[]): string[] {
  return [...new Set(values)]
}
