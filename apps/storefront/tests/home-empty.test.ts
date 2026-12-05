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

const shop = { name: 'Layered', currencyCode: 'INR', languageCode: 'en' }

test('a shop with no products renders an authored empty state, not a crash', async () => {
  const html = await renderHome({ shop, products: [], collections: [], page: null })
  assert.match(html, /Nothing here yet/i)
  assert.doesNotMatch(html, /undefined/)
})

test('a missing page omits the how-it-is-made section instead of inventing copy', async () => {
  const html = await renderHome({ shop, products: [], collections: [], page: null })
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
  })
  assert.match(html, /class="how mesh"/)
  assert.match(html, /Design/)
  assert.match(html, /Layer by layer/)
})
