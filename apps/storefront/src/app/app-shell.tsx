import { Atmosphere } from '@/components/shared/atmosphere'
import { AppScripts } from '@/features/consent/components/app-scripts'
import { CartShell } from '@/features/cart/components/cart-shell'
import { ConsentBanner } from '@/features/consent/components/consent'
import { SiteFooter } from '@/app/site-footer'
import { SiteHeader } from '@/app/site-header'
import { WhatsAppFab } from '@/components/shared/whatsapp-fab'
import { PageCurtain } from '@/motion/curtain'
import { Scrollbar } from '@/motion/scrollbar'
import { useSplitHeadings } from '@/motion/split-headings'
import { menuQuery, pagesQuery, shopQuery } from '@/data/api/queries'
import { useCartCount } from '@/features/cart/hooks/use-cart-count'
import type { Menu, Shop } from '@shopnex/storefront-sdk'
import { useEffect, useMemo } from 'react'
import { Outlet, useRouterState } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useReveal } from '@/motion/smooth-scroll'
import { browserClient } from '@/data/api/client'
import { brandName } from '@/lib/brand'

export function AppShell({ shop, menu, footer }: { shop: Shop | null; menu: Menu | null; footer: Menu | null }) {
  const client = useMemo(() => browserClient(), [])
  const shopLive = useQuery({ ...shopQuery(client), initialData: shop ?? undefined, retry: false })
  const menuLive = useQuery({ ...menuQuery(client, 'main-menu'), initialData: menu ?? undefined, retry: false })
  const footerLive = useQuery({ ...menuQuery(client, 'footer'), initialData: footer ?? undefined, retry: false })
  // Which pages the shop publishes, so the nav offers About only when "about" has been written (see navItemsFor).
  const pagesLive = useQuery({ ...pagesQuery(client, 50), retry: false })
  const currentShop = (shopLive.data as Shop | undefined) ?? shop
  const currentMenu = (menuLive.data as Menu | undefined) ?? menu
  const currentFooter = (footerLive.data as Menu | undefined) ?? footer
  const pageHandles = useMemo(
    () => ((pagesLive.data as { nodes: { handle: string }[] } | undefined)?.nodes ?? []).map((page) => page.handle),
    [pagesLive.data],
  )

  // A hydration marker for the end-to-end tests, and the point at which the entrance effects may start: after this commit the
  // DOM is React's, so a tween can no longer race hydration. `setTimeout` puts it after every effect of the commit has run.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      document.documentElement.dataset.hydrated = 'true'
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <>
      <Atmosphere />
      <PageCurtain colour="var(--color-ink)" name={brandName(currentShop?.name)} />
      <WhatsAppFab />
      <StorefrontHeader shop={currentShop} menu={currentMenu} pageHandles={pageHandles} />
      <main id="main">
        <RoutedContent />
      </main>
      <SiteFooter menu={currentFooter} shopName={brandName(currentShop?.name)} />
      <Scrollbar />
      <ConsentBanner ask={Boolean(currentShop?.cookieBanner)} shopName={brandName(currentShop?.name)} />
      <AppScripts scripts={currentShop?.scripts ?? []} askConsent={Boolean(currentShop?.cookieBanner)} />
      <CartShell shop={currentShop} />
    </>
  )
}

function StorefrontHeader({ menu, shop, pageHandles }: { menu: Menu | null; shop: Shop | null; pageHandles: string[] }) {
  const count = useCartCount()
  return (
    <SiteHeader
      menu={menu}
      cartCount={count}
      onCartClick={() => window.dispatchEvent(new CustomEvent('shopnex:open-cart'))}
      shopName={brandName(shop?.name)}
      customerAccounts={shop?.customerAccounts ?? true}
      pageHandles={pageHandles}
    />
  )
}

function RoutedContent() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  useReveal(pathname)
  useSplitHeadings(pathname)
  return <Outlet />
}
