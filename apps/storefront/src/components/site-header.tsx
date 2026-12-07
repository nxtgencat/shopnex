import { Link, useRouterState } from '@tanstack/react-router'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Menu } from '@shopnex/storefront-sdk'
import { BrandMark } from '@/components/brand-mark'
import { Icon } from '@/components/ui/icon'
import { useMagnetic } from '@/motion/magnetic'
import { useSmoothScroll } from '@/motion/smooth-scroll'

export interface NavItem {
  id: string
  label: string
  to: string
  external?: boolean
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

/** The reference's `NAVK` map: which pill link lights up for a page. */
const NAV_KEY: Record<string, string> = {
  '/': 'home',
  '/shop': 'shop',
  '/search': 'shop',
  '/products': 'shop',
  '/collections': 'shop',
  '/pages/about': 'about',
  '/pages/contact': 'contact',
}

/** The section a pathname belongs to, as the reference's `NAVK[k]` resolves it. */
export function activeSection(pathname: string): string | null {
  if (NAV_KEY[pathname]) return NAV_KEY[pathname] ?? null
  const [first] = pathname.split('/').filter(Boolean)
  if (!first) return 'home'
  if (NAV_KEY[`/${first}`]) return NAV_KEY[`/${first}`] ?? null
  // A page's own handle is its section (`/pages/about` → `about`), which is how the reference labels those links.
  if (first === 'pages') {
    const [, handle] = pathname.split('/')
    return handle ?? null
  }
  return null
}

/** Whether a menu item is the section the visitor is in: the one link that gets `.on` and the sliding highlight. */
export function isActiveSection(pathname: string, to: string): boolean {
  if (to.startsWith('http')) return false
  const current = activeSection(pathname)
  if (!current) return false
  if (to === '/') return current === 'home'
  if (to.startsWith('/pages/')) return current === to.replace('/pages/', '')
  if (to === '/shop' || to.startsWith('/collections') || to.startsWith('/search')) return current === 'shop'
  return current === to.replace(/^\//, '')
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
  /** `light` while the page background is cream (every page but the hero), `dark` over a dark section. */
  variant?: 'default' | 'light' | 'dark'
}

/**
 * The design's fixed nav (temp/index.html 606-608), with the four behaviours the reference's later blocks add:
 *
 * - **solid** after 60 px: the cream glass background (line 857, `.nav.solid`).
 * - **hide** scrolling down past 260 px, and never while the menu is open (line 857, `.nav.hide`).
 * - **dark** while a dark section crosses the top of the viewport; the page sets this through `variant`.
 * - **menu** under 820 px: the pill becomes a drop-down panel, toggled by the "Menu" chip (line 856).
 *
 * The highlight is measured from the active link's own geometry (`offsetLeft`/`offsetWidth`), exactly as `moveHl()` does,
 * so it lands on the real width of a translated label rather than a guessed percentage. It re-measures on resize, which the
 * reference does too (line 680).
 */
export function SiteHeader({
  menu,
  cartCount,
  onCartClick,
  shopName = null,
  customerAccounts = true,
  variant = 'default',
}: SiteHeaderProps) {
  const items = navItemsFromMenu(menu)
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const pillRef = useRef<HTMLElement>(null)
  const highlightRef = useRef<HTMLSpanElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const cartRef = useMagnetic<HTMLButtonElement>()
  const { lock } = useSmoothScroll()

  // `.solid` at 60 px and `.hide` only while moving down past 260 px, the reference's two thresholds.
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 60)
      setHidden(y > last && y > 260)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // The highlight, measured from the link the reference would mark `.on`.
  const active = activeSection(pathname)
  useLayoutEffect(() => {
    const pill = pillRef.current
    const highlight = highlightRef.current
    if (!pill || !highlight) return
    const measure = () => {
      const link = pill.querySelector<HTMLAnchorElement>('a.on')
      if (!link) {
        highlight.style.width = '0px'
        highlight.style.left = '0px'
        return
      }
      highlight.style.left = `${link.offsetLeft}px`
      highlight.style.width = `${link.offsetWidth}px`
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [pathname, items.length])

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

  // The mobile panel is a sheet over the page: the reference locks the document while it is open (line 848). The lock is only
  // ever applied in response to a tap, which cannot happen before hydration, so this needs no extra guard.
  useEffect(() => {
    if (window.matchMedia('(min-width: 820px)').matches) return
    lock(menuOpen)
    return () => lock(false)
  }, [menuOpen, lock])

  const classes = ['nav']
  if (variant !== 'default') classes.push(variant)
  if (scrolled) classes.push('solid')
  if (hidden && !menuOpen) classes.push('hide')
  if (menuOpen) classes.push('menu')

  return (
    <header className={classes.join(' ')}>
      <BrandMark name={shopName} />
      {items.length > 0 ? (
        <nav className="pill" aria-label="Sections" ref={pillRef}>
          <span className="hl" ref={highlightRef} aria-hidden="true" />
          {items.map((item) =>
            item.external ? (
              <a key={item.id} href={item.to} rel="noreferrer">
                {item.label}
              </a>
            ) : (
              <Link
                key={item.id}
                to={item.to}
                className={isActiveSection(pathname, item.to) ? 'on' : undefined}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </Link>
            ),
          )}
          {/*
           * The account link's second home. On a phone narrow enough that the bar cannot hold the account chip, the chip is
           * hidden and this row takes its place inside the menu panel, so the visitor never loses the way to their account —
           * only where it is reached from changes. Hidden on every width where the chip is in the bar.
           */}
          {customerAccounts ? (
            <Link className="m-account" to="/account" onClick={() => setMenuOpen(false)}>
              Account
            </Link>
          ) : null}
        </nav>
      ) : null}

      <div className="acts">
        {customerAccounts ? (
          <Link className="chip acct" to="/account">
            Account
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
          className="chip mbtn"
          aria-label="Menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? 'Close' : 'Menu'}
        </button>
      </div>
    </header>
  )
}
