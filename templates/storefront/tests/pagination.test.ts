// Catalog pagination links: paging is cursor-based (?after=) and forward-only by nature, so each
// page URL carries the stack of cursors that led here (?prev=, nearest first, '' = the first page).
// That is what lets a listing offer a Previous link: it pops the stack. These tests chain the links
// the way a visitor would: page 1 -> Next -> Next -> Previous -> Previous -> First.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { catalogHref, paginateLinks } from '../src/core/catalog'

const page = (url: string, endCursor: string | null) =>
  paginateLinks(new URL(url), { hasNextPage: endCursor !== null, endCursor })

const href = (link: { url: string } | null) => {
  assert.ok(link, 'expected a link')
  return link!.url
}

describe('paginateLinks', () => {
  test('first page: next carries the way back, no previous or first', () => {
    const links = page('https://shop.test/products?sort=price-asc&vendor=Acme', 'c1')
    assert.equal(links.previous, null)
    assert.equal(links.first, null)
    const next = new URL(href(links.next), 'https://shop.test')
    assert.equal(next.searchParams.get('after'), 'c1')
    assert.deepEqual(next.searchParams.getAll('prev'), [''])
    // current listing params ride along
    assert.equal(next.searchParams.get('sort'), 'price-asc')
    assert.equal(next.searchParams.get('vendor'), 'Acme')
  })

  test('second page: previous goes to page 1 (and first is not duplicated)', () => {
    const first = page('https://shop.test/products?sort=price-asc', 'c1')
    const links = page(`https://shop.test${href(first.next)}`, 'c2')
    assert.equal(href(links.previous), '/products?sort=price-asc')
    assert.equal(links.first, null)
    const next = new URL(href(links.next), 'https://shop.test')
    assert.equal(next.searchParams.get('after'), 'c2')
    assert.deepEqual(next.searchParams.getAll('prev'), ['c1', ''])
  })

  test('third page: previous pops one cursor, first resets everything', () => {
    const first = page('https://shop.test/products', 'c1')
    const second = page(`https://shop.test${href(first.next)}`, 'c2')
    const links = page(`https://shop.test${href(second.next)}`, 'c3')
    assert.equal(href(links.previous), '/products?after=c1&prev=')
    assert.equal(href(links.first), '/products')
    // and from that previous page, previous leads home again
    const back = page(`https://shop.test${href(links.previous)}`, 'c2')
    assert.equal(href(back.previous), '/products')
  })

  test('last page: no next, previous still works', () => {
    const first = page('https://shop.test/products', 'c1')
    const second = page(`https://shop.test${href(first.next)}`, null)
    assert.equal(second.next, null)
    assert.equal(href(second.previous), '/products')
  })

  test('a legacy deep link (?after= with no stack) offers first page but no previous', () => {
    const links = page('https://shop.test/products?after=c9', 'c10')
    assert.equal(links.previous, null)
    assert.equal(href(links.first), '/products')
    const next = new URL(href(links.next), 'https://shop.test')
    assert.deepEqual(next.searchParams.getAll('prev'), ['c9'])
  })
})

describe('catalogHref', () => {
  test('resetting the cursor (sort/filter change) also drops the back-stack', () => {
    const url = new URL('https://shop.test/products?after=c2&prev=c1&prev=&sort=old')
    assert.equal(catalogHref(url, { sort: 'new', after: null }), '/products?sort=new')
  })
})
