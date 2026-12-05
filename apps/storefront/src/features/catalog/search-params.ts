/**
 * The catalog's URL state, in one place so a filter means the same thing on `/shop`, `/search` and a collection.
 *
 * The URL is the source of truth: every control writes a search param, and a refresh restores what the shopper chose. Two
 * rules keep that honest:
 *
 * - An unknown or malformed value is ignored, never fatal. A hand-edited `?sort=hack` shows the default order.
 * - A price band is a named range whose bounds are in **minor units**, matching the API's `minPrice`/`maxPrice`. The
 *   bands are the design's own dropdown options.
 *
 * The bands themselves are fixed rupees because the design's filter is a fixed-price catalogue. A shop in another currency
 * still gets correct minor units; only the labels are Indian-rupee amounts. That is the one place this app states a number,
 * and it is a filter preset, not a price.
 */
import type { CatalogFilterKey } from '@/lib/api/query-keys'

export const PRICE_BANDS = [
  { value: 'all', label: 'Any price' },
  { value: 'u1', label: 'Under ₹1,000' },
  { value: 'm', label: '₹1,000 – ₹1,999' },
  { value: 'o', label: '₹2,000 and above' },
] as const

export const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest' },
] as const

export type PriceBand = (typeof PRICE_BANDS)[number]['value']
export type SortValue = (typeof SORTS)[number]['value']

export interface CatalogSearch {
  q?: string
  sort?: SortValue
  price?: PriceBand
  after?: string
}

const SORT_VALUES = new Set<string>(SORTS.map((sort) => sort.value))
const PRICE_VALUES = new Set<string>(PRICE_BANDS.map((band) => band.value))

/**
 * Reads the router's raw search object. TanStack Router hands back `unknown` per key (and arrays for a repeated key), so
 * every field is narrowed here and nothing invalid reaches a query.
 */
export function parseCatalogSearch(search: Record<string, unknown>): CatalogSearch {
  const result: CatalogSearch = {}

  const q = typeof search.q === 'string' ? search.q.trim() : ''
  if (q.length > 0) result.q = q

  const sort = typeof search.sort === 'string' && SORT_VALUES.has(search.sort) ? search.sort : undefined
  if (sort) result.sort = sort as SortValue

  const price = typeof search.price === 'string' && PRICE_VALUES.has(search.price) ? search.price : undefined
  if (price) result.price = price as PriceBand

  if (typeof search.after === 'string' && search.after.trim().length > 0) result.after = search.after

  return result
}

/** The request the API receives. Only the keys that mean something are sent, so the URL and the cache key agree. */
export function toCatalogQuery(search: CatalogSearch): CatalogFilterKey {
  const query: CatalogFilterKey = {}

  // A query of only spaces is not a search: it is the same as none, and the API should not filter on it.
  if (search.q && search.q.trim().length > 0) query.q = search.q.trim()

  switch (search.price) {
    case 'u1':
      query.maxPrice = 99_999
      break
    case 'm':
      query.minPrice = 100_000
      query.maxPrice = 199_999
      break
    case 'o':
      query.minPrice = 200_000
      break
    default:
      break
  }

  switch (search.sort) {
    case 'price-asc':
      query.sortKey = 'PRICE'
      query.reverse = false
      break
    case 'price-desc':
      query.sortKey = 'PRICE'
      query.reverse = true
      break
    case 'newest':
      query.sortKey = 'CREATED_AT'
      query.reverse = true
      break
    default:
      // "Featured" is the API's own default: MANUAL within a collection, newest first otherwise.
      break
  }

  if (search.after) query.after = search.after

  return query
}

/** Turn a search object back into a query string, dropping the defaults so a shared URL stays short. */
export function toCatalogHref(base: '/shop' | '/search', search: CatalogSearch): string {
  const params = new URLSearchParams()
  if (search.q) params.set('q', search.q)
  if (search.sort && search.sort !== 'featured') params.set('sort', search.sort)
  if (search.price && search.price !== 'all') params.set('price', search.price)
  if (search.after) params.set('after', search.after)
  const query = params.toString()
  return query ? `${base}?${query}` : base
}
