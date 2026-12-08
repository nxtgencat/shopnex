import { Link, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import type { Menu } from '@shopnex/storefront-sdk'
import { BrandMark } from '@/components/shared/brand-mark'
import { Icon } from '@/components/ui/icon'
import { useMagnetic } from '@/motion/magnetic'
import { usePageScrollLock } from '@/motion/smooth-scroll'

export interface NavItem {
  id: string
  label: string
  to: string
  external?: boolean
}

/**
 * The nav's own links: a fixed, three-entry structure rather than the merchant menu.
 *
 * The main-menu API is merchant data and in this shop it holds four collection entries, so the nav was listing "Apparel,
 * Accessories, Home, Stationery" — collection links in place of navigation. The storefront's own structure is the front page,
 * the catalogue and the About page; collections belong in the catalogue, where the filter rail already lists them.
 *
 * A merchant page with the handle `about` supplies the About link; without one the link is not rendered, because a nav that
 * points at a 404 is worse than a nav with two entries.
 */
const NAV: NavItem[] = [
  { id: 'nav-home', label: 'Home', to: '/' },
  { id: 'nav-shop', label: 'Shop', to: '/shop' },
  { id: 'nav-about', label: 'About', to: '/pages/about' },
]

/** The page handles that must exist for a static link to be offered. */
const NAV_PAGE_HANDLES = new Set(['about'])

/**
 * Keeps the fixed links whose page the shop actually publishes, and falls back to the merchant menu when that leaves too
 * little to navigate with (a shop whose only page is `about` still gets its own menu rather than a two-item bar).
 */
export function navItemsFor(menu: Menu | null, pages: { handle: string }[] = []): NavItem[] {
  const published = new Set(pages.map((page) => page.handle))
  const links = NAV.filter((item) => {
    const handle = item.to.startsWith('/pages/') ? item.to.slice('/pages/'.length) : null
    return !handle || !NAV_PAGE_HANDLES.has(handle) || published.has(handle)
  })
  return links.length >= 2 ? links : navItemsFromMenu(menu)
}

/**
 * The menu comes from `menu.get('main-menu')`. Each item's type decides its route (never a hash): a collection, a product,
 * a page, the catalogue, a search, the front page, or an external URL. A menu that is null or empty renders no pill at all,
 * because there is nothing honest to put in it.
 */
export function navItemsFromMenu(menu: Menu | null): NavItem[] {
  if (!menu) return []
  return menu.items.map((item) => ({
    id: item.id,
    label: item.title,
    to: routeForMenuItem(item),
    external: item.type === 'http',
  }))
}

function routeForMenuItem(item: NonNullable<Menu['items']>[number]): string {
  // The API also sends `handle`; it is the storefront-facing segment (a deleted resource has none).
  const segment = item.handle ?? item.resourceId ?? ''
  switch (item.type) {
    case 'collection':
      return `/collections/${segment}`
    case 'product':
      return `/products/${segment}`
    case 'page':
      return `/pages/${segment}`
    case 'catalog':
      return '/shop'
    case 'search':
      return '/search'
    case 'frontpage':
      return '/'
    case 'http':
      return item.url
    default:
      return '/shop'
  }
}

function normalizePath(path: string): string {
  return path.split(/[?#]/, 1)[0]?.replace(/\/+$/, '') || '/'
}

export function currentNavItem(pathname: string, items: NavItem[]): string | undefined {
  const current = normalizePath(pathname)
  const links = items.filter((item) => !item.external)
  const matches = (to: string) => links.find((item) => normalizePath(item.to) === to)
  const exact = matches(current)
  if (exact) return exact.id
  if (/^\/(?:products|collections|search)(?:\/|$)/.test(current)) return matches('/shop')?.id
}

/** A count a screen reader hears as words: "Cart (1 item)", never "Cart (1 items)". */
export function cartLabel(count: number): string {
  return count === 1 ? 'Cart (1 item)' : `Cart (${count} items)`
}

export interface SiteHeaderProps {
  menu: Menu | null
  cartCount: number
  onCartClick: () => void
  /** The shop's own name; the API has no logo field. */
  shopName?: string | null
  /** `shop.customerAccounts`: false means the shop has no sign-in, so no account chip and no dead screen. */
  customerAccounts?: boolean
  /** The published pages' handles, so the About link is only offered when the shop has written that page. */
  pageHandles?: string[]
  /** `light` while the page background is cream (every page but the hero), `dark` over a dark section. */
  variant?: 'default' | 'light' | 'dark'
}

export function SiteHeader({
  menu,
  cartCount,
  onCartClick,
  shopName = null,
  customerAccounts = true,
  pageHandles = [],
  variant = 'default',
}: SiteHeaderProps) {
  const items = navItemsFor(menu, pageHandles.map((handle) => ({ handle })))
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const activeItem = currentNavItem(pathname, items)
  const accountActive = /^\/account(?:\/|$)/.test(pathname)
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const pillRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const cartRef = useMagnetic<HTMLButtonElement>()
  usePageScrollLock(menuOpen)

  // `.solid` at 60 px and `.hide` only while moving down past 260 px, the reference's two thresholds.
  useEffect(() => {
    let last = window.scrollY
    let solid = false
    let tucked = false
    const onScroll = () => {
      const y = window.scrollY
      const nextSolid = y > 60
      const nextTucked = y > last && y > 260
      if (nextSolid !== solid) setScrolled(solid = nextSolid)
      if (nextTucked !== tucked) setHidden(tucked = nextTucked)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // A route change closes the mobile panel, as the reference's `render()` does.
  useEffect(() => setMenuOpen(false), [pathname])

  // Escape closes the panel and returns focus to its button; a pointer outside the nav closes it too (line 847).
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      menuButtonRef.current?.focus()
    }
    const onPointer = (event: PointerEvent) => {
      const nav = pillRef.current?.closest('header')
      if (nav && !nav.contains(event.target as Node)) setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [menuOpen])

  const classes = ['nav']
  if (variant !== 'default') classes.push(variant)
  if (scrolled) classes.push('solid')
  if (hidden && !menuOpen) classes.push('hide')
  if (menuOpen) classes.push('menu')

  return (
    <header className={classes.join(' ')}>
      <BrandMark name={shopName} />
      {items.length > 0 || customerAccounts ? (
        <nav id="storefront-sections" className="pill" aria-label="Sections" ref={pillRef} data-lenis-prevent>
          {items.map((item) =>
            item.external ? (
              <a key={item.id} href={item.to} rel="noreferrer">
                {item.label}
              </a>
            ) : (
              <Link
                key={item.id}
                to={item.to}
                className={item.id === activeItem ? 'on' : undefined}
                activeOptions={{ exact: true }}
                aria-current={item.id === activeItem ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </Link>
            ),
          )}
          {customerAccounts ? (
            <Link
              className={accountActive && !activeItem ? 'm-account on' : 'm-account'}
              to="/account"
              aria-label="Account"
              activeOptions={{ exact: true }}
              onClick={() => setMenuOpen(false)}
            >
              <Icon name="account" />
            </Link>
          ) : null}
        </nav>
      ) : null}

      <div className="acts">
        {customerAccounts ? (
          <Link className="chip ic acct" aria-label="Account" to="/account">
            <Icon name="account" />
          </Link>
        ) : null}
        <button ref={cartRef} type="button" className="chip ic mag" onClick={onCartClick} aria-label={cartLabel(cartCount)}>
          <Icon name="bag" />
          <span className="badge" aria-hidden="true" data-empty={cartCount === 0 ? 'true' : 'false'}>
            {cartCount}
          </span>
        </button>
        <Link className="cta" to="/shop">
          Shop all
        </Link>
        <button
          ref={menuButtonRef}
          type="button"
          className="chip ic mbtn"
          aria-label={menuOpen ? 'Close menu' : 'Menu'}
          aria-controls="storefront-sections"
          hidden={items.length === 0 && !customerAccounts}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} />
        </button>
      </div>
    </header>
  )
}
