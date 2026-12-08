import { Link } from '@tanstack/react-router'
import { BrandFlame, BrandWordmark } from '@/components/shared/brand-wordmark'

/**
 * The brand in the navbar: the Srishti Artlier wordmark, drawn from the logo itself.
 *
 * The artwork is inline (`BrandWordmark`) rather than an `<img>` for one reason: the nav inverts to cream over a dark
 * section, and a `currentColor` SVG follows it while an image cannot. It is also the reason the nav no longer sets a
 * shop name in the display face — the wordmark *is* the name, and printing both would say it twice.
 *
 * The accessible name still comes from the shop: `shop.name` labels the link, so a screen reader hears "Srishti Artlier —
 * home" and renaming the shop in the admin renames the link, even though the visible mark is the logo.
 *
 * At the tightest widths the full lockup closes up — the wordmark is 1.87:1, so at the nav's 26 px its letters are ~14 px
 * tall and the script's counters fill in. There the flame stands alone (it is legible down to 16 px) and the link keeps
 * its label.
 */
export function BrandMark({ name }: { name: string | null }) {
  const label = name?.trim() ? name : null
  return (
    <Link className="brand" to="/" aria-label={label ? `${label} — home` : 'Home'}>
      <BrandWordmark className="brand-wordmark" />
      <BrandFlame className="brand-flame" />
    </Link>
  )
}
