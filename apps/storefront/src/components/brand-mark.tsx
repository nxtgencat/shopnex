import { Link } from '@tanstack/react-router'
import { Layers } from 'lucide-react'

/**
 * The brand: the shop's own name, set in the display face, beside the icon pack's layered mark.
 *
 * The API exposes no shop logo (`shops.logo` is not in the storefront contract), so the mark is generic by design — a stack of
 * layers, which is the shop's own idea — drawn from `lucide-react` at the same weight as every other icon rather than as a
 * bespoke inline SVG. The `.mk-bg`/`.mk-fg` classes the design uses for inverting the mark with the nav are applied to the
 * icon's two paths through `currentColor`, so it still flips to cream over a dark section.
 */
export function BrandMark({ name }: { name: string | null }) {
  const label = name?.trim() ? name : null
  return (
    <Link className="brand" to="/" aria-label={label ? `${label} — home` : 'Home'}>
      <span className="brand-mark" aria-hidden="true">
        <Layers size={34} strokeWidth={1.75} />
      </span>
      <span className="bn">{label ? label.toUpperCase() : ''}</span>
    </Link>
  )
}
