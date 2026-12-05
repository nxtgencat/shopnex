import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { HeadContent, Outlet, Scripts, createRootRouteWithContext, useRouterState } from '@tanstack/react-router'
import { useEffect, useMemo, type ReactNode } from 'react'
import { NotFound } from '@/components/not-found'
import { AppScripts } from '@/components/app-scripts'
import { CartShell } from '@/components/cart-shell'
import { ConsentBanner } from '@/components/consent'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { PageCurtain } from '@/motion/curtain'
import { Scrollbar } from '@/motion/scrollbar'
import { SmoothScroll, useReveal } from '@/motion/smooth-scroll'
import { apiClient, browserClient } from '@/lib/api/shopnex'
import { menuQuery, shopQuery } from '@/lib/api/queries'
import { log } from '@/lib/log'
import { useCartCount } from '@/lib/useCartCount'
import type { Menu, Shop } from '@shopnex/storefront-sdk'
import type { RouterContext } from '@/router'
import '@/styles/app.css'

/**
 * The shell's two facts — the shop and its main menu — load on the server for the first request and from the query cache
 * after that. They are the header, the footer and the document language, so they are read once at the root rather than
 * by every page. A shop with no menu still renders its name; nothing is invented.
 */
export const Route = createRootRouteWithContext<RouterContext>()({
  loader: async ({ context }) => {    const client = apiClient()
    // A shop whose API is briefly unreachable still renders: the shell falls back to the empty state rather than a 500.
    // The reason is logged, in development, so a misconfigured SHOPNEX_URL is not silent.
    const load = async <T,>(promise: Promise<T>, what: string): Promise<T | null> => {
      try {
        return await promise
      } catch (error) {
        log.error(`root loader: ${what}`, error)
        return null
      }
    }
    const [shop, menu] = await Promise.all([
      load(context.queryClient.ensureQueryData(shopQuery(client)) as Promise<Shop>, 'shop'),
      load(context.queryClient.ensureQueryData(menuQuery(client, 'main-menu')) as Promise<Menu>, 'main menu'),
    ])
    return { shop, menu }
  },
  notFoundComponent: NotFound,
  // Any route that throws notFound() gets this head; a route with its own (a deleted product) may still override it.
  // A 404 is not indexable in practice because of its status code; the meta is a second signal, not the first.
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { title: 'Shop' },
    ],
    // The design's three families, preloaded so the first paint has its type instead of a flash of fallback.
    links: [
      {
        rel: 'preload',
        href: '/static/fonts/archivo-black-400.woff2',
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'preload',
        href: '/static/fonts/inter-variable.woff2',
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous',
      },
      { rel: 'preload', href: '/static/fonts/dm-mono-500.woff2', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  return (
    <RootDocument>
      <SmoothScroll>
        <QueryClientProvider client={Route.useRouteContext().queryClient}>
          <Shell />
        </QueryClientProvider>
      </SmoothScroll>
    </RootDocument>
  )
}

function Shell() {
  const { shop, menu } = Route.useLoaderData()
  const client = useMemo(() => browserClient(), [])
  const shopLive = useQuery({ ...shopQuery(client), initialData: shop ?? undefined, retry: false })
  const menuLive = useQuery({ ...menuQuery(client, 'main-menu'), initialData: menu ?? undefined, retry: false })
  const currentShop = (shopLive.data as Shop | undefined) ?? shop
  const currentMenu = (menuLive.data as Menu | undefined) ?? menu
  const { count } = useCartCount()

  // A hydration marker, for end-to-end tests: it exists only after React has run this effect, so a test can wait for it
  // instead of guessing how long hydration takes (a controlled input typed into earlier silently loses its value).
  useEffect(() => {
    document.documentElement.dataset.hydrated = 'true'
  }, [])

  return (
    <CartShell shop={currentShop}>
      {() => (
        <>
          <PageCurtain colour="#2b0d14" word={currentShop?.name ?? ''} />
          <SiteHeader
            menu={currentMenu}
            cartCount={count}
            onCartClick={() => window.dispatchEvent(new CustomEvent('shopnex:open-cart'))}
            shopName={currentShop?.name ?? null}
            customerAccounts={currentShop?.customerAccounts ?? true}
          />
          <main id="main">
            <RoutedContent />
          </main>
          <SiteFooter menu={currentMenu} shopName={currentShop?.name ?? null} />
          <Scrollbar />
          <ConsentBanner ask={Boolean(currentShop?.cookieBanner)} shopName={currentShop?.name ?? null} />
          <AppScripts scripts={currentShop?.scripts ?? []} askConsent={Boolean(currentShop?.cookieBanner)} />
        </>
      )}
    </CartShell>
  )
}

// The reveal has to re-run per page, and it must wrap the Outlet rather than the root, so a new route's elements are what
// the batch observes.
function RoutedContent() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  useReveal([pathname])
  return <Outlet />
}

function RootDocument({ children }: { children: ReactNode }) {
  const { shop } = Route.useLoaderData()
  return (
    <html lang={shop?.languageCode ?? 'en'}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
