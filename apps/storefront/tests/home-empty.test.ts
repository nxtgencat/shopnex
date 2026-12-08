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
import { Home } from '../src/features/home/components/home'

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
const noExtras = { kindWords: null, newsletter: null }

test('a shop with no products renders an authored empty state, not a crash', async () => {
  const html = await renderHome({
    shop, products: [], collections: [], page: null,
    extras: noExtras,
  })
  assert.match(html, /Nothing here yet/i)
  assert.doesNotMatch(html, /undefined/)
})

test('a missing process page renders a labeled example and a collections placeholder', async () => {
  const html = await renderHome({
    shop, products: [], collections: [], page: null,
    extras: noExtras,
  })
  assert.match(html, /class="how mesh"/)
  assert.match(html, /Example process/)
  assert.match(html, /Collections will appear here/)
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
  assert.doesNotMatch(html, /Example process/)
})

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

test('missing testimonials and newsletter pages render honest placeholders', async () => {
  const html = await renderHome({ shop, products: [], collections: [], page: null, extras: noExtras })
  // The review band keeps the reference's card shape when there are no reviews: three cards, each saying it is a placeholder
  // rather than inventing a customer. `From your shop` is the attribution that makes that plain.
  assert.match(html, /The ribbing on the vase catches the evening light/)
  assert.match(html, /class="tst mesh"/)
  assert.match(html, /class="nl mesh"/)
  assert.match(html, /Newsletter signup will appear here/)
  assert.doesNotMatch(html, /<input[^>]*type="email"/)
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
