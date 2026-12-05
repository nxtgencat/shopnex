// The catalog's URL state: unknown values are ignored rather than fatal, a price band maps to the API's minor units, and
// every filter that survives goes to the API under its own name.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCatalogSearch, toCatalogQuery, PRICE_BANDS, SORTS } from '../src/features/catalog/search-params'

test('unknown params are ignored, never fatal', () => {
  assert.equal(parseCatalogSearch({ sort: 'nope', page: 'x' }).sort, undefined)
  assert.equal(parseCatalogSearch({ director: 'lucas' }).sort, undefined)
})

test('price drop-down maps to the facet range', () => {
  assert.deepEqual(toCatalogQuery({ price: 'm' }), { minPrice: 100000, maxPrice: 199999 }) // ₹1,000–₹1,999 in paise
})

test('search terms survive', () => assert.equal(parseCatalogSearch({ q: 'vase' }).q, 'vase'))

test('a known sort maps to the API key, and only a known one', () => {
  assert.equal(toCatalogQuery({ sort: 'price-asc' }).sortKey, 'PRICE')
  assert.equal(toCatalogQuery({ sort: 'price-asc' }).reverse, false)
  assert.equal(toCatalogQuery({ sort: 'price-desc' }).reverse, true)
  assert.equal(toCatalogQuery({ sort: 'newest' }).sortKey, 'CREATED_AT')
  // A hand-edited URL is narrowed by parseCatalogSearch before it ever reaches this function.
  assert.equal(toCatalogQuery({}).sortKey, undefined)
})

test('the first page sends no cursor; a later one does', () => {
  assert.equal(toCatalogQuery({}).after, undefined)
  assert.equal(toCatalogQuery({ after: 'abc' }).after, 'abc')
})

test('the bands are the design’s own options, not free text', () => {
  assert.deepEqual(
    PRICE_BANDS.map((band) => band.value),
    ['all', 'u1', 'm', 'o'],
  )
  assert.deepEqual(
    SORTS.map((sort) => sort.value),
    ['featured', 'price-asc', 'price-desc', 'newest'],
  )
})

test('a blank query is not a filter', () => {
  assert.equal(parseCatalogSearch({ q: '   ' }).q, undefined)
  assert.equal(toCatalogQuery({ q: '   ' }).q, undefined)
})
