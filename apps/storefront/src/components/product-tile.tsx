import type { Product } from '@shopnex/storefront-sdk'
import { formatMoney } from '@/lib/domain/money'
import { accentFor, usableImage } from '@/lib/domain/tone'
import { Link } from '@tanstack/react-router'

/**
 * One product card, the design's `.tile`: a mesh stage with the real product image, the name in the display face, the
 * price in mono, and the product type as the quiet label. The quick-view chip appears on hover on pointer devices and is
 * always visible on touch (the reference's `@media(hover:none)` rule does the same).
 *
 * A product with no image renders the mesh alone — the stage is the design's own fallback, so the layout never collapses.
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

  return (
    <article className="tile" style={{ '--c': accentFor(product) } as React.CSSProperties}>
      <Link to="/products/$handle" params={{ handle: product.handle }} className="tl">
        <div className="tm mesh">
          {image ? (
            <img src={image.url} alt={image.altText ?? product.title} loading="lazy" width={640} height={800} />
          ) : null}
          <i className="glr" />
        </div>
        <div className="tb">
          <b className="disp">{product.title}</b>
          <em>
            {formatMoney(price, language)}
            {compareAt && compareAt.amountMinor > price.amountMinor ? (
              <s className="was">{formatMoney(compareAt, language)}</s>
            ) : null}
          </em>
          <span className="mono">{product.productType || product.vendor || ''}</span>
          {!product.availableForSale ? <span className="mono sold">Sold out</span> : null}
        </div>
      </Link>
      {onQuickView ? (
        <button type="button" className="qv chip" onClick={() => onQuickView(product)}>
          Quick view
        </button>
      ) : null}
    </article>
  )
}
