import { Link } from '@tanstack/react-router'
import type { Menu } from '@shopnex/storefront-sdk'

/**
 * The brand. The API exposes no shop logo (`shops.logo` is not in the storefront contract), so the mark is the shop's
 * own name set in the display face — the design's wordmark treatment, with no invented SVG and no invented brand.
 *
 * The reference pairs a circular mark with the name; a name alone keeps the same alignment and weight, and a shop that
 * later gets a logo field can render an `<img>` here without touching the header.
 */
export function BrandMark({ name }: { name: string | null }) {
  return (
    <Link className="brand" to="/" aria-label={name ? `${name} — home` : 'Home'}>
      <span className="bn disp">{name ?? ''}</span>
    </Link>
  )
}
