import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Product, ProductOption, ProductVariant } from '@shopnex/storefront-sdk'
import { Icon } from '@/components/ui/icon'
import { formatMoney } from '@/lib/domain/money'
import { accentFor, usableImage } from '@/lib/domain/tone'
import { SafeHtml } from '@/lib/safe-html'

/**
 * The product page, the design's `.pdp`: a large mesh stage with the product's images on the left, and the information
 * column on the right (title, price, description, options, quantity, add-to-cart, specs).
 *
 * Everything is real:
 * - **Images** are the product's own; a missing image keeps the mesh, never a broken image.
 * - **Options** come from `product.options`; a chosen combination resolves to a variant, and the variant's own price and
 *   availability drive the price line and the button. A combination with no variant disables add-to-cart with a reason.
 * - **Specs** are the custom fields the merchant actually set (`material`, `weight`…), never an invented material list.
 * - **Out of stock** disables the button and says why; it does not hide the product.
 *
 * Add-to-cart is a prop: the cart feature owns the network call and the drawer, this page owns the form.
 */
export function ProductPage({
  product,
  language,
  onAddToCart,
  related = [],
}: {
  product: Product
  language?: string
  onAddToCart: (variantId: string, quantity: number) => Promise<void> | void
  related?: Product[]
}) {
  const [selection, setSelection] = useState<Record<string, string>>(() => preferredSelection(product.options, product.variants))
  const [quantity, setQuantity] = useState(1)
  const [activeImage, setActiveImage] = useState(0)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const variant = useMemo(() => findVariant(product.variants, product.options, selection), [product.variants, product.options, selection])
  const price = variant?.price ?? product.priceRange.minVariantPrice
  const compareAt = variant?.compareAtPrice ?? null
  const available = variant ? variant.availableForSale : product.availableForSale
  const images = product.images.length > 0 ? product.images : product.featuredImage ? [product.featuredImage] : []
  const image = images[activeImage]

  const specs = Object.entries(product.customFields).filter(
    ([key, value]) => key !== 'accent' && (typeof value === 'string' ? value.trim().length > 0 : true),
  )

  const add = async () => {
    if (!variant || adding) return
    setAdding(true)
    setError(null)
    try {
      await onAddToCart(variant.id, quantity)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'That piece could not be added.')
    } finally {
      setAdding(false)
    }
  }

  return (
    <>
      <section className="pdp">
        <div className="cr">
          <Link className="back" to="/shop" aria-label="Back to the shop">
            <Icon name="arrowLeft" size={18} />
          </Link>
          <nav aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <i>/</i>
            <Link to="/shop">Shop</Link>
            <i>/</i>
            <span>{product.title}</span>
          </nav>
        </div>

        <div className="viewer mesh" style={{ '--c': accentFor(product) } as React.CSSProperties}>
          <div className="reveal mesh" />
          <div className="rings" />
          <div className="stage">
            {image && usableImage(image.url) ? (
              <div className="obj">
                <div className="fl">
                  <img src={image.url} alt={image.altText ?? product.title} />
                </div>
              </div>
            ) : (
              <div className="img-fallback" aria-hidden="true" />
            )}
          </div>
          {images.length > 1 ? (
            <div className="thumbs" role="tablist" aria-label="Product images">
              {images.map((candidate, index) => (
                <button
                  key={`${candidate.url}-${index}`}
                  type="button"
                  role="tab"
                  aria-selected={index === activeImage}
                  className={index === activeImage ? 'on' : undefined}
                  onClick={() => setActiveImage(index)}
                  aria-label={`Image ${index + 1}`}
                >
                  <span className="mesh" style={{ '--c': accentFor(product) } as React.CSSProperties}>
                    {usableImage(candidate.url) ? <img src={candidate.url} alt="" /> : null}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="info">
          <p className="mono">{product.productType || product.vendor || ''}</p>
          <h1 className="disp">{product.title}</h1>
          <div className="price">
            {formatMoney(price, language)}
            {compareAt && compareAt.amountMinor > price.amountMinor ? (
              <s className="was">{formatMoney(compareAt, language)}</s>
            ) : null}
          </div>

          {product.descriptionHtml ? (
            <SafeHtml className="desc" html={product.descriptionHtml} />
          ) : product.description ? (
            <p style={{ lineHeight: 1.55, maxWidth: 460 }}>{product.description}</p>
          ) : null}

          {product.options.map((option) => (
            <div key={option.id}>
              <p className="mono" style={{ marginBottom: 8 }}>
                {option.name}
              </p>
              <div className="opt">
                {option.optionValues.map((value) => {
                  const chosen = selection[option.name] === value.name
                  return (
                    <button
                      key={value.id}
                      type="button"
                      className={`chip${chosen ? ' on' : ''}`}
                      data-option-chip
                      aria-pressed={chosen}
                      onClick={() => setSelection((current) => ({ ...current, [option.name]: value.name }))}
                    >
                      {value.name}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}

          <div className="opt" style={{ alignItems: 'center' }}>
            <div className="qty">
              <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Less">
                −
              </button>
              <span>{quantity}</span>
              <button type="button" onClick={() => setQuantity((q) => Math.min(999, q + 1))} aria-label="More">
                +
              </button>
            </div>
            <button
              type="button"
              className={`btn pri mag${adding ? ' ld' : ''}`}
              disabled={!available || !variant || adding}
              onClick={add}
            >
              {available ? 'Add to cart' : 'Sold out'}
            </button>
          </div>

          {!variant ? <p className="mono">That combination is not available. Pick another option.</p> : null}
          {variant && !available ? (
            <p className="mono">Sold out in this option. Another option may still be available.</p>
          ) : null}
          {error ? <p className="field-error">{error}</p> : null}

          {specs.length > 0 ? (
            <div className="specs">
              {specs.map(([key, value]) => (
                <div key={key}>
                  <b className="disp">{String(value)}</b>
                  <span className="mono">{key}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {related.length > 0 ? (
        <section className="sec">
          <h2 className="disp big2">You may also like</h2>
          <div className="grid">
            {related.slice(0, 4).map((other) => (
              <ProductTileLink key={other.id} product={other} language={language} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  )
}

// Kept separate so the related grid does not import the tile's quick-view behaviour, which belongs to the catalogue.
function ProductTileLink({ product, language }: { product: Product; language?: string }) {
  const image = usableImage(product.featuredImage?.url) ? product.featuredImage : null
  return (
    <article className="tile" style={{ '--c': accentFor(product) } as React.CSSProperties}>
      <Link to="/products/$handle" params={{ handle: product.handle }} className="tl">
        <div className="tm mesh">
          {image ? <img src={image.url} alt={image.altText ?? product.title} loading="lazy" /> : null}
          <i className="glr" />
        </div>
        <div className="tb">
          <b className="disp">{product.title}</b>
          <em>{formatMoney(product.priceRange.minVariantPrice, language)}</em>
          <span className="mono">{product.productType || product.vendor || ''}</span>
        </div>
      </Link>
    </article>
  )
}

/**
 * The default selection: a variant that can actually be bought, so a product whose first size is sold out still opens on
 * a purchasable option.
 *
 * The API's `firstSelectableVariantId` on the first value of each option is exactly that hint — it names the variant formed
 * with the first value of every *other* option. When it is absent (or the product has no options), each option's first value
 * is the fallback, which is what a product without stock tracking does anyway.
 */
export function firstSelection(options: ProductOption[]): Record<string, string> {
  const selection: Record<string, string> = {}
  for (const option of options) {
    const first = option.optionValues[0]
    if (first) selection[option.name] = first.name
  }
  return selection
}

/** The selection for the variant `firstSelectableVariantId` points at, when the API offers one. */
export function preferredSelection(
  options: ProductOption[],
  variants: ProductVariant[],
): Record<string, string> {
  for (const option of options) {
    for (const value of option.optionValues) {
      if (!value.firstSelectableVariantId) continue
      const variant = variants.find((candidate) => candidate.id === value.firstSelectableVariantId && candidate.availableForSale)
      if (!variant) continue
      return Object.fromEntries(variant.selectedOptions.map((selected) => [selected.name, selected.value]))
    }
  }
  return firstSelection(options)
}

/**
 * The variant matching every option in the selection. A product without options has one variant, which is returned when
 * the selection is empty. A partial match returns undefined, which the page renders as "not available".
 */
export function findVariant(
  variants: ProductVariant[],
  options: ProductOption[],
  selection: Record<string, string>,
): ProductVariant | undefined {
  if (variants.length === 0) return undefined
  if (options.length === 0) return variants[0]
  return variants.find((variant) =>
    variant.selectedOptions.every((selected) => selection[selected.name] === selected.value),
  )
}
