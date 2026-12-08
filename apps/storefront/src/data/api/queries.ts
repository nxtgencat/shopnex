/**
 * Query options for every read in the app — the only place where a component learns a staleTime. They are functions of a
 * client so the same options serve SSR (serverClient) and the browser (browserClient), and each loader passes the one it
 * is allowed to use.
 *
 * Freshness follows what the data is:
 * - Catalog (shop, products, collections, pages, menus): 60 s. Editing a product is not a per-second event, and a
 *   shopper moving between collection and product should not re-fetch the same product.
 * - Cart, checkout options, customer: 0. These are the shopper's own state and must always be the server's answer.
 */
import { keepPreviousData } from '@tanstack/react-query'
import type { UseQueryOptions } from '@tanstack/react-query'
import type {
  Cart,
  CheckoutOptions,
  CheckoutStatus,
  Collection,
  Customer,
  CustomerOrder,
  Menu,
  Page,
  Product,
  Shop,
} from '@shopnex/storefront-sdk'
import type { StorefrontClient } from '@/data/api/client'
import { queryKeys, type CatalogFilterKey, type CheckoutAddressKey } from '@/data/api/query-keys'

/** The shape of a connection the SDK returns: nodes plus an opaque next cursor. */
export interface Connection<T> {
  nodes: T[]
  pageInfo: { hasNextPage: boolean; endCursor: string | null }
}

type QueryOptions<T> = UseQueryOptions<T, Error, T, readonly unknown[]>

const CATALOG_STALE = 60_000

export function shopQuery(client: StorefrontClient): QueryOptions<Shop> {
  return {
    queryKey: queryKeys.shop(),
    queryFn: async () => (await client.shop.get({})) as Shop,
    staleTime: CATALOG_STALE,
  }
}

export function productsQuery(
  client: StorefrontClient,
  filter: CatalogFilterKey = {},
): QueryOptions<Connection<Product>> {
  return {
    queryKey: queryKeys.products(filter),
    queryFn: async () =>
      (await client.products.list({
        first: 24,
        ...(filter.collection ? { collection: filter.collection } : {}),
        ...(filter.sortKey ? { sortKey: filter.sortKey as 'CREATED_AT' | 'TITLE' | 'PRICE' | 'MANUAL' } : {}),
        ...(filter.reverse !== undefined ? { reverse: filter.reverse } : {}),
        ...(filter.after ? { after: filter.after } : {}),
        ...(filter.q ? { query: filter.q } : {}),
        ...(filter.minPrice !== undefined ? { minPrice: filter.minPrice } : {}),
        ...(filter.maxPrice !== undefined ? { maxPrice: filter.maxPrice } : {}),
        ...(filter.tag?.length ? { tag: filter.tag } : {}),
        ...(filter.productType?.length ? { productType: filter.productType } : {}),
        ...(filter.vendor?.length ? { vendor: filter.vendor } : {}),
      })) as Connection<Product>,
    staleTime: CATALOG_STALE,
    // Loading page 2 keeps page 1 on screen instead of blanking the grid.
    placeholderData: keepPreviousData,
  }
}

export function productQuery(client: StorefrontClient, handle: string): QueryOptions<Product> {
  return {
    queryKey: queryKeys.product(handle),
    queryFn: async () => (await client.products.getByHandle({ handle })) as Product,
    staleTime: CATALOG_STALE,
  }
}

export function facetsQuery(
  client: StorefrontClient,
  filter: Pick<CatalogFilterKey, 'collection' | 'q'> = {},
): QueryOptions<{
  vendors: { value: string; count: number }[]
  productTypes: { value: string; count: number }[]
  tags: { value: string; count: number }[]
  price: {
    min: { amountMinor: number; currencyCode: string }
    max: { amountMinor: number; currencyCode: string }
  } | null
}> {
  return {
    queryKey: queryKeys.facets(filter),
    queryFn: async () =>
      (await client.products.facets({
        ...(filter.collection ? { collection: filter.collection } : {}),
        ...(filter.q ? { query: filter.q } : {}),
      })) as never,
    staleTime: CATALOG_STALE,
  }
}

export function collectionsQuery(client: StorefrontClient, first = 12): QueryOptions<Connection<Collection>> {
  return {
    queryKey: queryKeys.collections(first),
    queryFn: async () => (await client.collections.list({ first })) as Connection<Collection>,
    staleTime: CATALOG_STALE,
  }
}

export function collectionQuery(client: StorefrontClient, handle: string): QueryOptions<Collection> {
  return {
    queryKey: queryKeys.collection(handle),
    queryFn: async () => (await client.collections.getByHandle({ handle })) as Collection,
    staleTime: CATALOG_STALE,
  }
}

export function pagesQuery(client: StorefrontClient, first = 20): QueryOptions<Connection<Page>> {
  return {
    queryKey: queryKeys.pages(first),
    queryFn: async () => (await client.pages.list({ first })) as Connection<Page>,
    staleTime: CATALOG_STALE,
  }
}

export function pageQuery(client: StorefrontClient, handle: string): QueryOptions<Page> {
  return {
    queryKey: queryKeys.page(handle),
    queryFn: async () => (await client.pages.getByHandle({ handle })) as Page,
    staleTime: CATALOG_STALE,
  }
}

export function menuQuery(client: StorefrontClient, handle: string): QueryOptions<Menu> {
  return {
    queryKey: queryKeys.menu(handle),
    queryFn: async () => (await client.menu.get({ handle })) as Menu,
    staleTime: CATALOG_STALE,
  }
}

export function cartQuery(client: StorefrontClient, token: string | null): QueryOptions<Cart> {
  return {
    queryKey: queryKeys.cart(token),
    queryFn: async () => (await client.cart.get({ id: token ?? '' })) as Cart,
    enabled: Boolean(token),
    staleTime: 0,
  }
}

/**
 * Whether the cart's order has been paid, read with the cart token so a guest sees it. Polls only while a provider
 * payment is genuinely moving — a webhook lands whenever it lands — and stops once the order settles or the attempt ends.
 */
export function checkoutStatusQuery(client: StorefrontClient, token: string | null): QueryOptions<CheckoutStatus> {
  return {
    queryKey: queryKeys.checkoutStatus(token ?? ''),
    queryFn: async () => (await client.cart.checkoutStatus({ cartId: token ?? '' })) as CheckoutStatus,
    enabled: Boolean(token),
    staleTime: 0,
    refetchInterval: (query) => {
      const status = query.state.data as CheckoutStatus | undefined
      if (!status?.order) return false
      if (status.order.cancelledAt) return false
      // Only an app payment has something to wait for. A manual method (cash on delivery, bank transfer) stays pending
      // until staff mark it paid: polling would ask the API every 3 s about something no webhook can change.
      if (status.payment?.status !== 'pending') return false
      if (['paid', 'refunded', 'partially_refunded', 'voided'].includes(status.order.financialStatus)) return false
      return 3_000
    },
  }
}

export function customerQuery(client: StorefrontClient, signedIn: boolean): QueryOptions<Customer> {
  return {
    queryKey: queryKeys.customer(),
    queryFn: async () => (await client.customer.get({})) as Customer,
    enabled: signedIn,
    staleTime: 0,
  }
}

export function ordersQuery(
  client: StorefrontClient,
  signedIn: boolean,
  after?: string,
): QueryOptions<Connection<CustomerOrder>> {
  return {
    queryKey: queryKeys.orders(after),
    queryFn: async () => (await client.customer.orders(after ? { after } : {})) as Connection<CustomerOrder>,
    enabled: signedIn,
    staleTime: 0,
  }
}

export function orderQuery(client: StorefrontClient, id: string, signedIn: boolean): QueryOptions<CustomerOrder> {
  return {
    queryKey: queryKeys.order(id),
    queryFn: async () => (await client.customer.order({ id })) as CustomerOrder,
    enabled: signedIn && Boolean(id),
    staleTime: 0,
  }
}

export function checkoutOptionsQuery(
  client: StorefrontClient,
  cartId: string | null,
  address: CheckoutAddressKey = {},
): QueryOptions<CheckoutOptions> {
  return {
    queryKey: queryKeys.checkoutOptions(cartId ?? '', address),
    // The API prices rates for this cart and address; the address fields are optional, which is how the first load
    // prices them before the shopper has typed anything.
    queryFn: async () =>
      (await client.checkout.options({
        cartId: cartId ?? '',
        ...(address.shippingRateId ? { shippingRateId: address.shippingRateId } : {}),
        ...(address.countryCode ? { countryCode: address.countryCode } : {}),
        ...(address.province ? { province: address.province } : {}),
        ...(address.city ? { city: address.city } : {}),
        ...(address.zip ? { zip: address.zip } : {}),
        ...(address.address1 ? { address1: address.address1 } : {}),
      })) as CheckoutOptions,
    enabled: Boolean(cartId),
    staleTime: 0,
  }
}
