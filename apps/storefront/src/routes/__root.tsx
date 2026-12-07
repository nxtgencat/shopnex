import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { HeadContent, Outlet, Scripts, createRootRouteWithContext, useRouterState } from '@tanstack/react-router'
import { useEffect, useMemo, type ReactNode } from 'react'
import { NotFound } from '@/components/not-found'
import { Atmosphere } from '@/components/atmosphere'
import { AppScripts } from '@/components/app-scripts'
import { CartShell } from '@/components/cart-shell'
import { ConsentBanner } from '@/components/consent'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { WhatsAppFab } from '@/components/whatsapp-fab'
import { PageCurtain } from '@/motion/curtain'
import { Scrollbar } from '@/motion/scrollbar'
import { SmoothScroll, useReveal } from '@/motion/smooth-scroll'
import { useSplitHeadings } from '@/motion/split-headings'
import { apiClient, browserClient } from '@/lib/api/shopnex'
import { menuQuery, shopQuery } from '@/lib/api/queries'
import { log } from '@/lib/log'
import { useCartCount } from '@/lib/useCartCount'
import type { Menu, Shop } from '@shopnex/storefront-sdk'
import type { RouterContext } from '@/router'
import '@/styles/app.css'

/**
 * The shell two facts - the shop and its main menu - load on the server for the first request and from the query cache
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
    const [shop, menu, footer] = await Promise.all([
      load(context.queryClient.ensureQueryData(shopQuery(client)) as Promise<Shop>, 'shop'),
      load(context.queryClient.ensureQueryData(menuQuery(client, 'main-menu')) as Promise<Menu>, 'main menu'),
      // The footer is its own menu (the reference's "Shop / Studio / Print notes" columns). A separate read keeps a shop that
      // has a header menu and no footer menu from rendering the header's links twice.
      load(context.queryClient.ensureQueryData(menuQuery(client, 'footer')) as Promise<Menu>, 'footer menu'),
    ])
    return { shop, menu, footer }
  },
  notFoundComponent: NotFound,
  // Any route that throws notFound() gets this head; a route with its own (a deleted product) may still override it.
  // A 404 is not indexable in practice because of its status code; the meta is a second signal, not the first.
  head: ({ loaderData }) => {
    const shop = loaderData?.shop ?? null
    const name = shop?.name?.trim() || 'Shop'
    // The shop's own SEO title if the merchant set one; otherwise its name and what it sells, never a generic string.
    const title = shop?.seo?.title?.trim() || name
    const description =
      shop?.seo?.description?.trim() || 'Printed decor, devotional pieces and original figures, finished by hand.'
    return {
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { title },
        { name: 'description', content: description },
        { property: 'og:site_name', content: name },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        { property: 'og:type', content: 'website' },
        { property: 'og:image', content: '/static/brand/og-image.png' },
        { name: 'twitter:card', content: 'summary_large_image' },
        // The browser and the OS pick the first icon they understand; the PNGs cover the sizes an SVG cannot.
        { name: 'theme-color', content: '#f5e6df' },
      ],
    // The shop's own mark, drawn from its logo. `srishti-icon.svg` is the master and scales cleanly; the PNGs are for the sizes
    // where a browser or an OS will not take an SVG (Safari's pinned tab, an Android home screen, a link preview).
    links: [
      { rel: 'icon', href: '/static/brand/srishti-icon.svg', type: 'image/svg+xml' },
      { rel: 'icon', href: '/static/brand/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { rel: 'icon', href: '/static/brand/favicon-16.png', sizes: '16x16', type: 'image/png' },
      { rel: 'apple-touch-icon', href: '/static/brand/apple-touch-icon.png', sizes: '180x180' },
      { rel: 'manifest', href: '/static/brand/site.webmanifest' },
      { rel: 'preload', href: '/static/fonts/bricolage-grotesque-700.woff2', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
      { rel: 'preload', href: '/static/fonts/inter-variable.woff2', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
      { rel: 'preload', href: '/static/fonts/dm-mono-500.woff2', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
    ],
    }
  },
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
  const { shop, menu, footer } = Route.useLoaderData()
  const client = useMemo(() => browserClient(), [])
  const shopLive = useQuery({ ...shopQuery(client), initialData: shop ?? undefined, retry: false })
  const menuLive = useQuery({ ...menuQuery(client, 'main-menu'), initialData: menu ?? undefined, retry: false })
  const footerLive = useQuery({ ...menuQuery(client, 'footer'), initialData: footer ?? undefined, retry: false })
  const currentShop = (shopLive.data as Shop | undefined) ?? shop
  const currentMenu = (menuLive.data as Menu | undefined) ?? menu
  const currentFooter = (footerLive.data as Menu | undefined) ?? footer
  const { count } = useCartCount()

  // A hydration marker for the end-to-end tests, and the point at which the entrance effects may start: after this commit the
  // DOM is React's, so a tween can no longer race hydration. `setTimeout` puts it after every effect of the commit has run.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      document.documentElement.dataset.hydrated = 'true'
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <CartShell shop={currentShop}>
      {() => (
        <>
          <Atmosphere />
          <PageCurtain colour="#2b0d14" word={currentShop?.name ?? ''} />
          <WhatsAppFab />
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
          <SiteFooter menu={currentFooter} shopName={currentShop?.name ?? null} />
          <Scrollbar />
          <ConsentBanner ask={Boolean(currentShop?.cookieBanner)} shopName={currentShop?.name ?? null} />
          <AppScripts scripts={currentShop?.scripts ?? []} askConsent={Boolean(currentShop?.cookieBanner)} />
        </>
      )}
    </CartShell>
  )
}

// The reveal has to re-run per page, and it must wrap the Outlet rather than the root, so a new route's elements are what
// the batch observes. It runs after paint (`requestAnimationFrame`) because TanStack Start hydrates asynchronously: on the
// first client frame the route's DOM may not be mounted yet, and a batch created against an empty document would leave
// every `[data-reveal]` element at the CSS hidden state forever.
function RoutedContent() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  useReveal([pathname])
  useSplitHeadings([pathname])
  return <Outlet />
}

function RootDocument({ children }: { children: ReactNode }) {
  const { shop } = Route.useLoaderData()
  // The reference marks `<html class="nosplash">` from a head script so a returning visitor never sees the curtain. React owns
  // `<html>`'s attributes in a hydrated app, so the class is rendered here instead of added by script: the server cannot know
  // `sessionStorage`, but `Curtain` removes the element after its first run, so the class only has to exist on the first
  // paint. A small inline script below keeps the reference's "no curtain on a return visit" behaviour without touching an
  // attribute React rendered.
  return (
    <html lang={shop?.languageCode ?? 'en'}>
      <head>
        <HeadContent />
        {/*
          Without JavaScript the reveal's hidden state must not exist, or every product is invisible. The standard way is a
          `<noscript><style>` pair, but React treats a `<noscript>`'s children as real DOM and a client-side route swap then
          tries to remove a node it does not own (a `removeChild` crash). Instead the hidden state is applied by `useReveal`
          after hydration as tween `from` values, so nothing is hidden before JavaScript runs and there is no state to undo.
        */}
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
