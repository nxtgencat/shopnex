import { palette } from '@/styles/palette'
import { QueryClientProvider } from '@tanstack/react-query'
import { HeadContent, Scripts, createRootRouteWithContext } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { NotFound } from '@/components/shared/not-found'
import { SmoothScroll } from '@/motion/smooth-scroll'
import { apiClient } from '@/data/api/client'
import { menuQuery, shopQuery } from '@/data/api/queries'
import { log } from '@/lib/log'
import type { Menu, Shop } from '@shopnex/storefront-sdk'
import type { RouterContext } from '@/app/query-client'
import '@/styles/app.css'

import { AppShell } from '@/app/app-shell'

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
        { name: 'theme-color', content: palette.cream },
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
  const data = Route.useLoaderData()
  return (
    <RootDocument language={data.shop?.languageCode ?? 'en'}>
      <SmoothScroll>
        <QueryClientProvider client={Route.useRouteContext().queryClient}>
          <AppShell {...data} />
        </QueryClientProvider>
      </SmoothScroll>
    </RootDocument>
  )
}

function RootDocument({ language, children }: { language: string; children: ReactNode }) {
  return (
    <html lang={language}>
      <head><HeadContent /></head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
