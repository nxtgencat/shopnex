/**
 * One place that decides what a query is called in the cache. Two rules carried from the API's own semantics:
 *
 * - Anything keyed by a secret (the cart token) includes it, so signing out or starting a new cart can never read the
 *   previous owner's cached lines.
 * - A filter object is part of the key in full, so two URLs that differ only by a price range are two cache entries.
 */
export interface CatalogFilterKey {
  collection?: string
  sortKey?: string
  reverse?: boolean
  q?: string
  after?: string
  minPrice?: number
  maxPrice?: number
  tag?: string[]
  productType?: string[]
  vendor?: string[]
}

export interface CheckoutAddressKey {
  shippingRateId?: string
  countryCode?: string
  province?: string
  city?: string
  zip?: string
  address1?: string
}

export const queryKeys = {
  shop: () => ['shop'] as const,
  products: (filter: CatalogFilterKey = {}) => ['products', filter] as const,
  product: (handle: string) => ['product', handle] as const,
  facets: (filter: Pick<CatalogFilterKey, 'collection' | 'q'> = {}) => ['facets', filter] as const,
  collections: (first: number) => ['collections', first] as const,
  collection: (handle: string) => ['collection', handle] as const,
  pages: (first: number) => ['pages', first] as const,
  page: (handle: string) => ['page', handle] as const,
  menu: (handle: string) => ['menu', handle] as const,
  // A null token means "no cart", which is one stable key rather than a key with null inside it.
  cart: (token: string | null) => (token ? (['cart', token] as const) : (['cart'] as const)),
  checkoutOptions: (cartId: string, address: CheckoutAddressKey = {}) => ['checkout-options', cartId, address] as const,
  customer: () => ['customer'] as const,
  orders: (after?: string) => (after ? (['orders', after] as const) : (['orders'] as const)),
  order: (id: string) => ['order', id] as const,
  // Keyed by the cart token, like the cart itself: it is what authorises the read
  checkoutStatus: (token: string) => ['checkout-status', token] as const,
}
