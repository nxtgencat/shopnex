import type { Product } from '@shopnex/storefront-sdk'
import { Link } from '@tanstack/react-router'
import { formatMoney } from '@/lib/domain/money'
import { accentFor, photoUrl, usableImage } from '@/lib/domain/tone'
import { Icon } from '@/components/ui/icon'
import { entrance } from '@/components/ui/reveal'

/**
 * One product card, the reference's `tile()` (temp/index.html 690, styled by `.tile` / `.tm` / `.tb` / `.heart` / `.qv`
 * at 53-59 and v12's 388-389).
 *
 * Structure, in the reference's order:
 *   article.tile[--c] > a.tl > .tm.mesh > img + i.glr
 *                             > .tb   > b.disp + em + span.mono
 *                     > button.heart[.on]
 *                     > button.qv.chip
 *
 * The heart is a wishlist control in the reference; the Storefront API has no wishlist, so it is **not rendered** rather than
 * shown dead — the "no fake features" rule this app already lives by. The quick-view chip is a real modal (Phase 3's
 * QuickView), so it stays, and appears on hover on a pointer device, always on touch, exactly as `@media(hover:none)` does.
 *
 * `em` carries the price (v13 moved it to Inter tabular); a compare-at price and a sold-out note are the two states a real
 * shop has that the demo does not, and both are stated in the design's own voice.
 */
export function ProductTile({
  product,
  language,
  onQuickView,
}: {
  product: Product
  language?: string
  onQuickView?: (product: Product) => void
}) {
  const price = product.priceRange.minVariantPrice
  const compareAt = product.compareAtPriceRange?.minVariantPrice
  const image = usableImage(product.featuredImage?.url) ? product.featuredImage : null
  const onSale = Boolean(compareAt && compareAt.amountMinor > price.amountMinor)

  return (
    <article className="tile" {...entrance} style={{ '--c': accentFor(product) } as React.CSSProperties}>
      <Link to="/products/$handle" params={{ handle: product.handle }} className="tl">
        <div className="tm mesh">
          {image ? (
            <img src={photoUrl(image.url)} alt={image.altText ?? product.title} loading="lazy" width={640} height={800} />
          ) : null}
          <i className="glr" />
        </div>
        <div className="tb">
          <b className="disp">{product.title}</b>
          <em>
            {formatMoney(price, language)}
            {onSale && compareAt ? <s className="was">{formatMoney(compareAt, language)}</s> : null}
          </em>
          <span className="mono">{product.productType || product.vendor || ''}</span>
          {!product.availableForSale ? <span className="mono sold">Sold out</span> : null}
        </div>
      </Link>
      {onQuickView ? (
        <button type="button" className="qv chip" onClick={() => onQuickView(product)} aria-label={`Quick view: ${product.title}`}>
          Quick view
        </button>
      ) : null}
    </article>
  )
}
