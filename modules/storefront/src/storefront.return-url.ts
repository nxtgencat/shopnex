// Where a buyer may be sent back after paying.
//
// A `returnUrl` from a client is untrusted: accepting an arbitrary one would make the checkout an open redirect. Only
// origins the shop is actually served on are allowed. A mismatch falls back to the hosted confirmation rather than
// failing the order — a stale setting must not stop a shop selling.

/** What the allowlist needs: the shop row's Storefront URL. The public `Shop` schema does not expose it. */
export interface ShopWithStorefront {
  storefrontUrl: string | null
}

const originOf = (value: string | null | undefined): string | null => {
  if (!value) return null
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

/**
 * Every origin this shop's storefront can legitimately be reached at.
 *
 * Three sources, because no single one covers every way a shop is served:
 * - the saved Storefront URL (multi mode derives it from the shop's verified domains);
 * - STOREFRONT_URL (single mode's fallback, and what `pnpm dev` sets);
 * - the host of the request itself. A headless storefront resolved by publishable key never passes through
 *   `withStorefrontUrl`, so its row's column is usually null; the origin it is actually calling from is the truth.
 */
export function allowedStorefrontOrigins(shop: ShopWithStorefront, requestOrigin?: string | null): Set<string> {
  const origins = new Set<string>()
  for (const candidate of [shop.storefrontUrl, process.env.STOREFRONT_URL, requestOrigin]) {
    const origin = originOf(candidate)
    if (origin) origins.add(origin)
  }
  return origins
}

/** The `scheme://host[:port]` a request came from, honouring the proxy headers a deployment sets */
export function requestOrigin(headers: Headers): string | null {
  const host = headers.get('x-forwarded-host') ?? headers.get('host')
  if (!host) return null
  const proto = headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ?? 'http'
  return originOf(`${proto}://${host}`)
}

/** The shop's own hosted confirmation page, which polls the provider and is the source of truth */
export const hostedConfirmationUrl = (cartId: string): string =>
  `${(process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? 'http://localhost:3000').replace(/\/$/, '')}/checkout/${cartId}`

export interface ReturnUrlResolution {
  /** Where the buyer is actually sent after paying */
  url: string
  /** The origin that was refused, for the log. Null when the request was fine (or absent) */
  rejected: string | null
}

/**
 * Where a retry sends the buyer.
 *
 * There is no `returnUrl` input on `checkout.retry` (a retry must not let a caller choose a redirect), so the shop's own
 * storefront is the destination: the first allowed origin, with the payment status path. Only a shop with no storefront
 * at all falls back to the hosted confirmation.
 */
export function retryReturnUrl(input: {
  shop: ShopWithStorefront
  cartId: string
  from?: string | null
}): ReturnUrlResolution {
  const [origin] = [...allowedStorefrontOrigins(input.shop, input.from)]
  if (!origin) return { url: hostedConfirmationUrl(input.cartId), rejected: null }
  return { url: `${origin}/payment/status`, rejected: null }
}

export function resolveReturnUrl(input: {
  shop: ShopWithStorefront
  requested?: string
  cartId: string
  /** The origin the request came from; see `allowedStorefrontOrigins` */
  from?: string | null
}): ReturnUrlResolution {
  const hosted = hostedConfirmationUrl(input.cartId)
  if (!input.requested) return { url: hosted, rejected: null }
  const origin = originOf(input.requested)
  if (origin && allowedStorefrontOrigins(input.shop, input.from).has(origin)) {
    return { url: input.requested, rejected: null }
  }
  // Log only a parsed origin: a malformed URL is arbitrary client text
  return { url: hosted, rejected: origin }
}
