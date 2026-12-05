import { Link, useRouterState } from '@tanstack/react-router'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Menu } from '@shopnex/storefront-sdk'
import { BrandMark } from '@/components/brand-mark'
import { Icon } from '@/components/ui/icon'
import { useMagnetic } from '@/motion/magnetic'
import { prefersReducedMotion } from '@/motion/smooth-scroll'

export interface NavItem {
  id: string
  label: string
  to: string
  external?: boolean
}

/**
 * Menu items come from `menu.get('main-menu')`; the type maps to a route, never to a hash. A menu that is null or empty
 * renders no pill rather than invented links.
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

export interface SiteHeaderProps {
  menu: Menu | null
  cartCount: number
  onCartClick: () => void
  /** The shop's own name; the API has no logo field. */
  shopName?: string | null
  /** `shop.customerAccounts`: false means the shop has no sign-in, so no account chip and no dead screen. */
  customerAccounts?: boolean
  variant?: 'default' | 'light' | 'dark'
}

/** A count a screen reader hears as words: "Cart (1 item)", never "Cart (1 items)". */
export function cartLabel(count: number): string {
  return count === 1 ? 'Cart (1 item)' : `Cart (${count} items)`
}

/**
 * The design has no announcement bar, and the Storefront API has no announcement model: there is no field for a merchant
 * note (`Theme` is deliberately not read by this app). Rather than invent a strip of copy, this app renders none. The
 * design's one thin strip is the footer marquee, which is built from real collections.
 */
export function isActiveRoute(pathname: string, to: string): boolean {
  if (to === '/') return pathname === '/'
  if (to.startsWith('http')) return false
  return pathname === to || pathname.startsWith(`${to}/`)
}

/**
 * The design's fixed nav: brand, a centred pill with a white highlight that slides to the active link, and the actions.
 * Three behaviours come from the design's later blocks, not the first one:
 *
 * - **Solid**: once the page has scrolled past the hero's start, the bar gets the cream glass background (`.solid`).
 * - **Hide on scroll down**: the bar leaves upward and returns on scroll up (`.hide`), so content is never blocked.
 * - **Menu**: under 820 px the pill becomes a drop-down panel toggled by the "Menu" chip.
 *
 * The highlight is measured from the link's own geometry (offsetLeft/offsetWidth), exactly as the reference does it, so it
 * follows the true width of a translated label instead of a guessed percentage.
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
  const label = cartLabel(cartCount)

  // The reference's nav behaviour: solid after the first screen, hidden while scrolling down past 160 px.
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 24)
      setHidden(y > 160 && y > last + 4)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // The sliding highlight, measured after layout so it lands on the real link.
  useLayoutEffect(() => {
    const pill = pillRef.current
    const highlight = highlightRef.current
    if (!pill || !highlight) return
    const active = pill.querySelector<HTMLAnchorElement>('a.on')
    if (!active) {
      highlight.style.width = '0px'
      return
    }
    highlight.style.left = `${active.offsetLeft}px`
    highlight.style.width = `${active.offsetWidth}px`
  }, [pathname, items.length])

  // Escape closes the mobile menu and returns focus to its button.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      menuButtonRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const classes = ['nav']
  if (variant !== 'default') classes.push(variant)
  if (scrolled) classes.push('solid')
  if (hidden && !menuOpen) classes.push('hide')
  if (menuOpen) classes.push('menu')

  return (
    <header className={classes.join(' ')}>
      <BrandMark name={shopName} />

      {items.length > 0 ? (
        <nav className="pill" id="main-menu-pill" aria-label="Sections" ref={pillRef}>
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
                className={isActiveRoute(pathname, item.to) ? 'on' : undefined}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>
      ) : null}

      <div className="acts">
        {customerAccounts ? (
          <Link className="chip ic" to="/account" aria-label="Account">
            <Icon name="account" size={19} />
          </Link>
        ) : null}
        <button ref={cartRef} type="button" className="chip ic" onClick={onCartClick} aria-label={label}>
          <Icon name="cart" size={19} />
          <span className="badge" aria-hidden="true">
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
          aria-controls="main-menu-pill"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? 'Close' : 'Menu'}
        </button>
      </div>
    </header>
  )
}

/** The badge's spring, kept as one helper so every surface that changes the count animates the same way. */
export function badgeSpring(element: HTMLElement | null, reduced = prefersReducedMotion()): void {
  if (!element || reduced) return
  void element.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], {
    duration: 520,
    easing: 'cubic-bezier(.22,.8,.24,1)',
  })
}
