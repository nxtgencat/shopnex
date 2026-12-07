import { Link } from '@tanstack/react-router'
import { BrandIcon } from '@/components/brand-icon'

/**
 * The brand in the navbar: the Srishti Artlier flame beside the shop's name.
 *
 * The name is the shop's own (`shop.name` from the API), never a string in the bundle — the nav, the footer, the curtain and the
 * page titles all read the same field, so renaming the shop in the admin renames all of them.
 *
 * The mark is the logo's own flame, inline, so it takes `currentColor` and follows the nav into its dark state. It is
 * deliberately kept as the shop's artwork rather than replaced with an icon-pack glyph: it is the logo, and swapping it for a
 * generic symbol would make the nav stop being the brand.
 *
 * Why the name is set in the display face rather than using the logo's script wordmark: the wordmark in `public/static/brand`
 * is one continuous calligraphic stroke, 1.87:1, and at the nav's 26 px its counters close and it reads as a squiggle (measured
 * and looked at before choosing). The icon is legible down to 16 px, so the lockup is icon + name — the same relationship the
 * logo itself draws, minus the part that cannot survive the size.
 */
export function BrandMark({ name }: { name: string | null }) {
  const label = name?.trim() ? name : null
  return (
    <Link className="brand" to="/" aria-label={label ? `${label} — home` : 'Home'}>
      <span className="brand-mark" aria-hidden="true">
        <BrandIcon />
      </span>
      <span className="bn">{label ?? ''}</span>
    </Link>
  )
}
