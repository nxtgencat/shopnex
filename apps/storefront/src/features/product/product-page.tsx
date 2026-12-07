import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Product, ProductOption, ProductVariant } from '@shopnex/storefront-sdk'
import { Icon } from '@/components/ui/icon'
import { entrance } from '@/components/ui/reveal'
import { formatMoney } from '@/lib/domain/money'
import { accentFor, usableImage } from '@/lib/domain/tone'
import { SafeHtml } from '@/lib/safe-html'
import { SplitHeading } from '@/motion/split-headings'

/**
 * The product page, the reference's `.pdp` (temp/index.html 730 and `INIT.pdp` 767—768, styled by `.pdp`, `.viewer`,
 * `.info`, `.sw`, `.opt`, `.qty`, `.specs` at 77–80 and v12's 402–405).
 *
 * Structure, in the reference's order — and the order matters, because `.pdp` is a two-column grid whose first child is the
 * breadcrumb that spans both columns:
 *
 *   section.pdp
 *     div.crm                 grid-column: 1 / -1  (the breadcrumb, above both columns)
 *     div.viewer.mesh[--c]    column 1: .reveal + .rings + .stage
 *     div.info                column 2: type, h1, .price, description, options, .qty + add, .specs, shipping note
 *   div.sbar                  the mobile bar (total + add), display:none above 819px
 *   section.sec               "You may also like"
 *
 * The colour swatches and the size chips are the reference's `.sw` / `.opt` controls. In the reference they are colours and
 * three fixed sizes written in the script; here they are the shop's real options, and a colour swatch is only drawn when the
 * option is genuinely a colour (a hex value), because a swatch for "Gift wrap" would be a lie.
 *
 * Everything else is real: the price is the selected variant's, the button is disabled when that variant is not available,
 * and a combination with no variant says so instead of silently adding something else.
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
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const variant = useMemo(
    () => findVariant(product.variants, product.options, selection),
    [product.variants, product.options, selection],
  )
  const price = variant?.price ?? product.priceRange.minVariantPrice
  const compareAt = variant?.compareAtPrice ?? null
  const available = variant ? variant.availableForSale : product.availableForSale
  const image = usableImage(product.featuredImage?.url) ? product.featuredImage : null
  const colour = accentFor(product)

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

  const addLabel = !variant ? 'Unavailable' : available ? 'Add to cart' : 'Sold out'

  return (
    <>
      <section className="pdp">
        <div className="crm">
          <Link className="back" to="/shop" aria-label="Back to the shop">
            <Icon name="arrowLeft" />
          </Link>
          <nav aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <i>/</i>
            <Link to="/shop">Shop</Link>
            <i>/</i>
            <span>{product.title}</span>
          </nav>
        </div>

        <div className="viewer mesh" style={{ '--c': colour } as React.CSSProperties}>
          <div className="reveal mesh" />
          <div className="rings" />
          <div className="stage">
            {image ? (
              <div className="obj">
                <div className="fl">
                  <img src={image.url} alt={image.altText ?? product.title} />
                </div>
              </div>
            ) : (
              <div className="img-fallback" aria-hidden="true" />
            )}
          </div>
        </div>

        <div className="info">
          {product.productType || product.vendor ? <p className="mono">{product.productType || product.vendor}</p> : null}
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
                {isColourOption(option) ? (
                  <>
                    {' · '}
                    <span>{selection[option.name]}</span>
                  </>
                ) : null}
              </p>
              {isColourOption(option) ? (
                <div className="sw">
                  {option.optionValues.map((value) => {
                    const chosen = selection[option.name] === value.name
                    const swatch = colourForValue(value.name)
                    return (
                      <button
                        key={value.id}
                        type="button"
                        className={chosen ? 'on' : undefined}
                        style={swatch ? { background: swatch } : undefined}
                        aria-label={value.name}
                        aria-pressed={chosen}
                        onClick={() => setSelection((current) => ({ ...current, [option.name]: value.name }))}
                      />
                    )
                  })}
                </div>
              ) : (
                <div className="opt">
                  {option.optionValues.map((value) => {
                    const chosen = selection[option.name] === value.name
                    return (
                      <button
                        key={value.id}
                        type="button"
                        className={`chip${chosen ? ' on' : ''}`}
                        aria-pressed={chosen}
                        onClick={() => setSelection((current) => ({ ...current, [option.name]: value.name }))}
                      >
                        {value.name}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          ))}

          <div className="opt" style={{ alignItems: 'center' }}>
            <div className="qty">
              <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Less">
                <Icon name="less" />
              </button>
              <span>{quantity}</span>
              <button type="button" onClick={() => setQuantity((q) => Math.min(99, q + 1))} aria-label="More">
                <Icon name="more" />
              </button>
            </div>
            <button
              type="button"
              className={`btn pri mag${adding ? ' ld' : ''}`}
              disabled={!available || !variant || adding}
              onClick={add}
            >
              <span>{addLabel}</span>
            </button>
          </div>

          {!variant ? <p className="mono">That combination is not available. Pick another option.</p> : null}
          {variant && !available ? (
            <p className="mono">Sold out in this option. Another option may still be available.</p>
          ) : null}
          {error ? <p className="field-error">{error}</p> : null}

          {specs.length > 0 ? (
            <div className="specs">
              {specs.slice(0, 3).map(([key, value]) => (
                <div key={key}>
                  <b className="disp">{String(value)}</b>
                  <span className="mono">{key}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <div className="sbar">
        <div>
          <span className="mono">Total</span>
          <b>{formatMoney({ amountMinor: price.amountMinor * quantity, currencyCode: price.currencyCode }, language)}</b>
        </div>
        {variant ? (
          <button type="button" className={`btn pri mag${adding ? ' ld' : ''}`} disabled={!available || adding} onClick={add}>
            <span>{addLabel}</span>
          </button>
        ) : null}
      </div>

      {related.length > 0 ? (
        <section className="sec">
          <SplitHeading className="disp big2" text="You may also like" />
          <div className="grid">
            {related.slice(0, 4).map((other) => (
              <RelatedTile key={other.id} product={other} language={language} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  )
}

function RelatedTile({ product, language }: { product: Product; language?: string }) {
  const image = usableImage(product.featuredImage?.url) ? product.featuredImage : null
  return (
    <article className="tile" {...entrance} style={{ '--c': accentFor(product) } as React.CSSProperties}>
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

/** An option whose values are colours (a hex, or a name the shop's own palette defines) is drawn as swatches. */
function isColourOption(option: ProductOption): boolean {
  return option.name.trim().toLowerCase() === 'colour' || option.name.trim().toLowerCase() === 'color'
}

const NAMED_COLOURS: Record<string, string> = {
  clay: '#b5705e',
  crimson: '#a3203a',
  brass: '#d1a45f',
  raspberry: '#d9788a',
  rose: '#e9a3ad',
}

function colourForValue(name: string): string | null {
  if (/^#[0-9a-fA-F]{3,8}$/.test(name)) return name
  return NAMED_COLOURS[name.trim().toLowerCase()] ?? null
}

/**
 * The default selection: a variant that can actually be bought, so a product whose first size is sold out still opens on a
 * purchasable option. `firstSelectableVariantId` on the first value of each option is the API's own hint; each option's first
 * value is the fallback.
 */
export function preferredSelection(options: ProductOption[], variants: ProductVariant[]): Record<string, string> {
  for (const option of options) {
    for (const value of option.optionValues) {
      if (!value.firstSelectableVariantId) continue
      const variant = variants.find((candidate) => candidate.id === value.firstSelectableVariantId && candidate.availableForSale)
      if (!variant) continue
      return Object.fromEntries(variant.selectedOptions.map((selected) => [selected.name, selected.value]))
    }
  }
  const selection: Record<string, string> = {}
  for (const option of options) {
    const first = option.optionValues[0]
    if (first) selection[option.name] = first.name
  }
  return selection
}

/** The variant matching every option in the selection; undefined when a combination has no variant. */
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
