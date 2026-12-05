import { QueryClientProvider } from '@tanstack/react-query'
import { HeadContent, Outlet, Scripts, createRootRouteWithContext, useRouterState } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { NotFound } from '@/components/not-found'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { PageCurtain } from '@/motion/curtain'
import { Scrollbar } from '@/motion/scrollbar'
import { SmoothScroll, useReveal } from '@/motion/smooth-scroll'
import type { RouterContext } from '@/router'
import '@/styles/app.css'

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { title: 'Layered' },
    ],
    // The design's three families, preloaded so the first paint has its type instead of a flash of fallback.
    links: [
      {
        rel: 'preload',
        href: '/fonts/archivo-black-400.woff2',
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'preload',
        href: '/fonts/inter-variable.woff2',
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous',
      },
      { rel: 'preload', href: '/fonts/dm-mono-500.woff2', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
    ],
  }),
  notFoundComponent: NotFound,
  component: RootComponent,
})

function RootComponent() {
  return (
    <RootDocument>
      <SmoothScroll>
        <QueryClientProvider client={Route.useRouteContext().queryClient}>
          <PageCurtain colour="#2b0d14" word="Layered" />
          <SiteHeader menu={null} cartCount={0} onCartClick={() => undefined} />
          <main id="main">
            <RoutedContent />
          </main>
          <SiteFooter menu={null} shopName={null} />
          <Scrollbar />
        </QueryClientProvider>
      </SmoothScroll>
    </RootDocument>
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
  return (
    <html lang="en">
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
