import { Link } from '@tanstack/react-router'
import type { Menu } from '@shopnex/storefront-sdk'
import { Icon } from '@/components/ui/icon'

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
  variant?: 'default' | 'light' | 'dark'
}

/** A count a screen reader hears as words: "Cart (1 item)", never "Cart (1 items)". */
export function cartLabel(count: number): string {
  return count === 1 ? 'Cart (1 item)' : `Cart (${count} items)`
}

export function SiteHeader({ menu, cartCount, onCartClick, variant = 'default' }: SiteHeaderProps) {
  const items = navItemsFromMenu(menu)
  const label = cartLabel(cartCount)

  return (
    <header className={variant === 'default' ? 'nav' : `nav ${variant}`}>
      <Link className="brand" to="/" aria-label="Home">
        <span className="bn">{menu?.title ?? ''}</span>
      </Link>

      {items.length > 0 ? (
        <nav className="pill" aria-label="Sections">
          {items.map((item) =>
            item.external ? (
              <a key={item.id} href={item.to} rel="noreferrer">
                {item.label}
              </a>
            ) : (
              <Link key={item.id} to={item.to} activeOptions={{ exact: item.to === '/' }}>
                {item.label}
              </Link>
            ),
          )}
        </nav>
      ) : null}

      <div className="acts">
        <Link className="chip ic" to="/account" aria-label="Account">
          <Icon name="account" size={19} />
        </Link>
        <button type="button" className="chip ic" onClick={onCartClick} aria-label={label}>
          <Icon name="cart" size={19} />
          <span className="badge" aria-hidden="true">
            {cartCount}
          </span>
        </button>
        <Link className="cta" to="/shop">
          Shop all
        </Link>
        <button type="button" className="chip mbtn" aria-label="Menu" aria-expanded="false">
          Menu
        </button>
      </div>
    </header>
  )
}
