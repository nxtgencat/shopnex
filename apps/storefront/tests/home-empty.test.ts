// Review Focus #4: a brand-new shop with no products, collections or pages must look intentional on every catalog page.
// The home page renders through a small code-defined router, so its links must resolve without pulling the app's route
// tree (whose CSS import the test runner cannot load).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderToString } from 'react-dom/server'
import { createElement } from 'react'
import {
  RouterContextProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { Home } from '../src/features/home/home'

const Page = () => null
const rootRoute = createRootRoute({ component: () => null })
const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: '/', component: Page }),
  createRoute({ getParentRoute: () => rootRoute, path: '/shop', component: Page }),
  createRoute({ getParentRoute: () => rootRoute, path: '/products/$handle', component: Page }),
  createRoute({ getParentRoute: () => rootRoute, path: '/collections/$handle', component: Page }),
])

async function renderHome(props: Parameters<typeof Home>[0]): Promise<string> {
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/'] }) })
  await router.load()
  return renderToString(
    createElement(RouterContextProvider, { router, children: createElement(Home, props) }),
  )
}

const shop = { name: 'Srishti Artlier', currencyCode: 'INR', languageCode: 'en' }
// The two reference sections that read merchant pages; absent unless a test provides them.
const noExtras = { kindWords: null, newsletter: null }

test('a shop with no products renders an authored empty state, not a crash', async () => {
  const html = await renderHome({
    shop, products: [], collections: [], page: null,
    extras: noExtras,
  })
  assert.match(html, /Nothing here yet/i)
  assert.doesNotMatch(html, /undefined/)
})

test('a missing page omits the how-it-is-made section instead of inventing copy', async () => {
  const html = await renderHome({
    shop, products: [], collections: [], page: null,
    extras: noExtras,
  })
  assert.doesNotMatch(html, /class="how mesh"/)
})

test('a page with steps drives the pinned section, including its own headings', async () => {
  const html = await renderHome({
    shop,
    products: [],
    collections: [],
    page: {
      title: 'Made in layers',
      body: '<p>An intro.</p><h2>Design</h2><p>Drawn first.</p><h2>Print</h2><p>Layer by layer.</p>',
    },
    extras: noExtras,
  })
  assert.match(html, /class="how mesh"/)
  assert.match(html, /Design/)
  assert.match(html, /Layer by layer/)
})

// The reference's testimonial row and newsletter are read from merchant pages rather than invented; absent pages mean
// absent sections, and a page that exists renders its own words.
const pageFixture = {
  id: '00000000-0000-0000-0000-000000000000',
  handle: 'x',
  title: 'X',
  body: '',
  bodySummary: '',
  seo: { title: null, description: null },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

test('without a kind-words or newsletter page, neither section is rendered', async () => {
  const html = await renderHome({ shop, products: [], collections: [], page: null, extras: noExtras })
  assert.doesNotMatch(html, /Kind words/)
  assert.doesNotMatch(html, /class="nl mesh"/)
})

test('a kind-words page renders one card per blockquote, with its attribution', async () => {
  const html = await renderHome({
    shop,
    products: [],
    collections: [],
    page: null,
    extras: {
      kindWords: {
        ...pageFixture,
        title: 'Folk say',
        body: '<blockquote>The ribbing catches the light.</blockquote><cite>Asha, Hyderabad</cite>',
      },
      newsletter: null,
    },
  })
  assert.match(html, /Kind words/)
  assert.match(html, /class="tst mesh"/)
  assert.match(html, /The ribbing catches the light/)
  assert.match(html, /Asha, Hyderabad/)
})

test('a newsletter page with a mailto renders the email field, and no form without one', async () => {
  // With a mailto the reference's field is restored; the submission opens the shopper's mail app, never a server this app
  // does not have.
  const withMail = await renderHome({
    shop,
    products: [],
    collections: [],
    page: null,
    extras: {
      kindWords: null,
      newsletter: {
        ...pageFixture,
        title: 'New drops, first',
        body: '<p>Write to <a href="mailto:hello@example.test">hello@example.test</a>.</p>',
      },
    },
  })
  assert.match(withMail, /class="nl mesh"/)
  assert.match(withMail, /<input[^>]*type="email"/)
  assert.match(withMail, /Subscribe/)

  // Without a mailto there is nowhere for the address to go, so the field is not shown at all.
  const withoutMail = await renderHome({
    shop,
    products: [],
    collections: [],
    page: null,
    extras: {
      kindWords: null,
      newsletter: { ...pageFixture, title: 'New drops, first', body: '<p>Follow on Instagram.</p>' },
    },
  })
  assert.match(withoutMail, /class="nl mesh"/)
  assert.doesNotMatch(withoutMail, /<input[^>]*type="email"/, 'a field with nowhere to go is not rendered')
})
