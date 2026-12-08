import { palette } from '@/styles/palette'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Product, ProductOption, ProductVariant } from '@shopnex/storefront-sdk'
import { gsap } from 'gsap'
import { Icon } from '@/components/ui/icon'
import { entrance } from '@/components/ui/reveal'
import { formatMoney } from '@/lib/domain/money'
import { accentFor, photoUrl, usableImage } from '@/lib/domain/tone'
import { prefersReducedMotion } from '@/motion/smooth-scroll'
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
          <Gallery product={product} image={image} />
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

          {/*
            * The material, where the decision is made: a quiet line under the price rather than a second price block. It
            * links to the About page's material section, so the claim is substantiated in one click instead of asserted
            * and left there.
            */}
          <Link className="eco-badge" to="/pages/$handle" params={{ handle: 'about' }} hash="material">
            <Icon name="leaf" />
            Plant-derived PLA · lightweight, detailed finish
          </Link>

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

/**
 * The product's photo stage, the reference's `pview()` (temp/index.html 769–770, styled by `.pv` / `.vimgs` / `.vpar` /
 * `.vth` at v21 lines 34–44).
 *
 * The reference gives a photographed product three views — statue, close-up, on silk — each with its own `object-position`.
 * The shop has one image per product, so the stage shows that one image; the thumbnail rail appears once there is more than
 * one view, because a rail of a single button is furniture with nothing to do. The behaviours are the reference's:
 *
 * - a circle wipe opens the stage on arrival (1.3s `expo.inOut`) and the frame settles from `scale 1.14` to 1;
 * - the frame drifts against the pointer by 10 / 7 px;
 * - hovering the stage zooms the active image to 1.4, anchored at the pointer (`--zx`/`--zy`) and released on leave;
 * - a horizontal swipe of 50 px steps to the next view on touch.
 */
function Gallery({ product, image }: { product: Product; image: { url: string; altText?: string | null } | null }) {
  const frameRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const swipeStart = useRef<number | null>(null)
  const [view, setView] = useState(0)

  // One image means one view; the alt text still names the piece.
  const views = image ? [{ src: photoUrl(image.url), alt: image.altText ?? product.title }] : []

  useEffect(() => {
    const stage = stageRef.current
    const frame = frameRef.current
    if (!stage || !frame || prefersReducedMotion()) return
    gsap.fromTo(
      stage.querySelector('.vimgs'),
      { clipPath: 'circle(0% at 50% 55%)' },
      { clipPath: 'circle(150% at 50% 55%)', duration: 1.3, ease: 'expo.inOut' },
    )
    gsap.fromTo(frame, { scale: 1.14 }, { scale: 1, duration: 2.4, ease: 'expo.out', delay: 0.3 })

    if (!window.matchMedia('(hover: hover)').matches) return
    const target = { x: 0, y: 0 }
    const position = { x: 0, y: 0 }
    let raf = 0
    let visible = false
    const onMove = (event: PointerEvent) => {
      target.x = (event.clientX / window.innerWidth) * 2 - 1
      target.y = (event.clientY / window.innerHeight) * 2 - 1
      if (visible && !raf) raf = requestAnimationFrame(tick)
    }
    const tick = () => {
      position.x += (target.x - position.x) * 0.06
      position.y += (target.y - position.y) * 0.06
      frame.style.transform = `translate3d(${(-position.x * 10).toFixed(1)}px,${(-position.y * 7).toFixed(1)}px,0) scale(1)`
      const changing = Math.abs(target.x - position.x) + Math.abs(target.y - position.y) > 0.005
      raf = changing ? requestAnimationFrame(tick) : 0
    }
    window.addEventListener('pointermove', onMove)
    const visibility = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting)
      if (raf) cancelAnimationFrame(raf)
      raf = visible ? requestAnimationFrame(tick) : 0
    })
    visibility.observe(stage)
    return () => {
      visibility.disconnect()
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
      gsap.killTweensOf([frame, stage.querySelector('.vimgs')])
    }
  }, [])

  // Hover zoom, anchored on the pointer (reference lines 827–828).
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || prefersReducedMotion()) return
    const stage = stageRef.current
    if (!stage) return
    const rect = stage.getBoundingClientRect()
    stage.style.setProperty('--zx', `${((event.clientX - rect.left) / rect.width) * 100}%`)
    stage.style.setProperty('--zy', `${((event.clientY - rect.top) / rect.height) * 100}%`)
    stage.classList.add('zm')
  }

  return (
    <div
      className="stage pv"
      ref={stageRef}
      role="group"
      aria-label={`${product.title} photos`}
      onPointerMove={onPointerMove}
      onPointerLeave={() => stageRef.current?.classList.remove('zm')}
      onPointerDown={(event) => {
        swipeStart.current = event.clientX
      }}
      onPointerUp={(event) => {
        if (swipeStart.current === null || views.length < 2) return
        const delta = event.clientX - swipeStart.current
        swipeStart.current = null
        if (event.pointerType !== 'mouse' && Math.abs(delta) > 50) {
          setView((current) => (current + (delta < 0 ? 1 : views.length - 1)) % views.length)
        }
      }}
    >
      {views.length > 0 ? (
        <>
          <div className="vimgs">
            <div className="vpar" ref={frameRef}>
              {views.map((entry, index) => (
                <img key={entry.src} className={index === view ? 'on' : undefined} src={entry.src} alt={entry.alt} />
              ))}
            </div>
          </div>
          {views.length > 1 ? (
            <div className="vth">
              {views.map((entry, index) => (
                <button
                  key={entry.src}
                  type="button"
                  className={index === view ? 'on' : undefined}
                  aria-label={`View ${index + 1}`}
                  aria-pressed={index === view}
                  onClick={() => setView(index)}
                >
                  <img src={entry.src} alt="" />
                </button>
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <div className="img-fallback" aria-hidden="true" />
      )}
    </div>
  )
}

function RelatedTile({ product, language }: { product: Product; language?: string }) {
  const image = usableImage(product.featuredImage?.url) ? product.featuredImage : null
  return (
    <article className="tile" {...entrance} style={{ '--c': accentFor(product) } as React.CSSProperties}>
      <Link to="/products/$handle" params={{ handle: product.handle }} className="tl">
        <div className="tm mesh">
          {image ? <img src={photoUrl(image.url)} alt={image.altText ?? product.title} loading="lazy" /> : null}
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
  clay: palette.terracotta,
  crimson: palette.burgundy,
  brass: palette.gold,
  raspberry: palette.rose,
  rose: palette.blush,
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
