import { useEffect, useMemo, useState } from 'react'
import type { Collection, Product } from '@shopnex/storefront-sdk'
import { Link, useNavigate } from '@tanstack/react-router'
import { ProductTile } from '@/components/product-tile'
import { Icon } from '@/components/ui/icon'
import { useDropdown } from '@/components/ui/dropdown'
import { QuickView } from '@/components/quick-view'
import { useTileHover } from '@/motion/tile-hover'
import { usableImage } from '@/lib/domain/tone'
import { PRICE_BANDS, SORTS, type CatalogSearch } from '@/features/catalog/search-params'
import { SplitHeading } from '@/motion/split-headings'

export interface CatalogPageProps {
  title: string
  description?: string | null
  /** The mesh colour for the page header. */
  accent?: string
  language: string
  products: Product[]
  /** The API's opaque cursor for the next page; null when there is none. */
  nextCursor: string | null
  search: CatalogSearch
  /** `/shop`, `/search`, or `/collections/decor` — where a filter writes its params. */
  basePath: string
  /** The shop's collections, each with its API count, for the rail's category chips. */
  categories?: { collection: Collection; count: number }[]
  /** The total in the shop, for the "n of m pieces" readout. */
  totalCount?: number
}

/**
 * One filter dropdown: the design's `.dd` markup with `useDropdown` driving the `.open` class, which is the only thing that makes
 * `.dd-l` visible.
 */
function FilterDropdown({
  label,
  value,
  options,
  selected,
  onSelect,
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  selected: string
  onSelect: (value: string) => void
}) {
  const dropdown = useDropdown()
  return (
    <div className={`dd${dropdown.open ? ' open' : ''}${dropdown.up ? ' up' : ''}`} ref={dropdown.rootRef}>
      <button
        type="button"
        className="dd-b"
        aria-haspopup="listbox"
        aria-expanded={dropdown.open}
        ref={dropdown.buttonRef}
        onClick={dropdown.toggle}
      >
        <small className="mono">{label}</small>
        <span>{value}</span>
        <Icon name="chevronDown" />
      </button>
      <div className="dd-l" role="listbox">
        <p className="dd-h mono">{label}</p>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="option"
            aria-selected={selected === option.value}
            className={`dd-o${selected === option.value ? ' on' : ''}`}
            onClick={() => {
              dropdown.close()
              onSelect(option.value)
            }}
          >
            <span>{option.label}</span>
            <Icon name="check" className="tk" />
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * The catalogue, in the reference's shape (temp/index.html 729, 836–845, styled by `.ph`, `.shopl`, `#fl`, `.fcats`,
 * `.ftool` and the —819 bottom sheet).
 *
 * Layout, exactly as the reference:
 *
 *   section.ph.mesh[--c]        the mesh header, breadcrumb and oversized title
 *   div.pg.shopl                a two-column grid: the rail, then the results
 *     aside.fwrap#fl            `.fhd` (desktop title + clear), `.frow` (mobile trigger + count), `.fh`,
 *                               `.fcats` (All + each category with its count), `.ftool.flw` (sort, price, switches,
 *                               result count, "Show results")
 *     div.grid#sg               the tiles
 *
 * The rail is a **sticky left column on desktop** and a **bottom sheet under 820 px** — the reference does both with the
 * same markup and `.flw.open`, which is why the sheet is in the rail rather than a second component.
 *
 * Filters write the URL (the app's own rule), so a shared link keeps them. The reference keeps them in a JS object; the
 * difference is invisible and the URL wins on refresh.
 */
export function CatalogPage({
  title,
  description,
  accent = '#a3203a',
  language,
  products,
  nextCursor,
  search,
  basePath,
  categories = [],
  totalCount,
}: CatalogPageProps) {
  const navigate = useNavigate()
  const [loadingMore, setLoadingMore] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [quickView, setQuickView] = useState<Product | null>(null)
  useTileHover()

  const activePrice = search.price ?? 'all'
  const activeSort = search.sort ?? 'featured'
  const priceLabel = PRICE_BANDS.find((band) => band.value === activePrice)?.label ?? PRICE_BANDS[0]?.label ?? ''
  const sortLabel = SORTS.find((sort) => sort.value === activeSort)?.label ?? SORTS[0]?.label ?? ''
  const hasFilters = activePrice !== 'all' || activeSort !== 'featured' || Boolean(search.q)

  const apply = (patch: Partial<CatalogSearch>) => {
    void navigate({
      to: basePath,
      search: (previous: Record<string, unknown>) => ({ ...previous, ...patch, after: undefined }),
    })
  }
  const clear = () => {
    void navigate({ to: basePath, search: {} })
  }

  // The reference locks the page while the bottom sheet is open (line 848) and closes it above 820 px (line 851).
  useEffect(() => {
    if (!sheetOpen) return
    document.documentElement.classList.add('lock')
    const media = window.matchMedia('(min-width: 820px)')
    const onChange = () => {
      if (media.matches) setSheetOpen(false)
    }
    media.addEventListener('change', onChange)
    return () => {
      document.documentElement.classList.remove('lock')
      media.removeEventListener('change', onChange)
    }
  }, [sheetOpen])

  useEffect(() => {
    if (!sheetOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheetOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheetOpen])

  const count = products.length
  const total = totalCount ?? count
  const resultLabel = useMemo(() => `${count} of ${total} pieces`, [count, total])
  // The reference's shop header shows a photograph only when the grid has one (temp/index.html 779). The lead product's
  // image is that photograph, so the band is never empty and never invents an image the shop does not have.
  const headerPhoto = products.find((product) => usableImage(product.featuredImage?.url))?.featuredImage?.url

  return (
    <>
      <section className={`ph mesh${headerPhoto ? ' pf dk' : ''}`} style={{ '--c': accent } as React.CSSProperties}>
        <div className="reveal mesh" />
        <div className="rings" />
        {/*
         * The reference's dark photo band behind the shop heading (temp/index.html 629–634): `.pbg` is a photograph at
         * `--k` oversize, offset by `--cx`, with a left-to-right black gradient over it so the breadcrumb and title stay
         * readable. It cross-fades in on `.pf`, which is the reference's own state class.
         */}
        {headerPhoto ? (
          <div className="pbg" aria-hidden="true">
            <img src={headerPhoto} alt="" />
          </div>
        ) : null}
        <div className="crm">
          <Link className="back" to="/" aria-label="Go back">
            <Icon name="arrowLeft" />
          </Link>
          <nav aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <i>/</i>
            <span>{title}</span>
          </nav>
        </div>
        <SplitHeading as="h1" className="disp h1" text={title} />
      </section>

      <div className="pg shopl">
        <aside className="fwrap" id="fl" aria-label="Filters">
          <div className="fhd">
            <b className="disp">Filters</b>
            {hasFilters ? (
              <button type="button" className="lnk mono" onClick={clear}>
                Clear all
              </button>
            ) : null}
          </div>

          <div className="frow">
            <button type="button" className="btn ol ftrig" onClick={() => setSheetOpen(true)}>
              Filters
              {hasFilters ? <span className="cnt">!</span> : null}
            </button>
            <span className="mono">{count} pieces</span>
          </div>

          {description ? <p className="lead" style={{ fontSize: 15, marginBottom: 18 }}>{description}</p> : null}

          <p className="fh mono">Category</p>
          <div className="fcats" role="group" aria-label="Category">
            <Link
              className={`fchip${search.q ? '' : ' on'}`}
              role="checkbox"
              aria-checked={!search.q}
              to="/shop"
              search={(previous: Record<string, unknown>) => ({ ...previous, q: undefined, after: undefined })}
            >
              <i>
                <Icon name="check" />
              </i>
              <span>All</span>
              <small>{total}</small>
            </Link>
            {categories.map(({ collection, count: pieces }) => (
              <Link
                key={collection.id}
                className="fchip"
                role="checkbox"
                aria-checked={false}
                to="/collections/$handle"
                params={{ handle: collection.handle }}
              >
                <i>
                  <Icon name="check" />
                </i>
                <span>{collection.title}</span>
                <small>{pieces}</small>
              </Link>
            ))}
          </div>

          <div className={`ftool flw${sheetOpen ? ' open' : ''}`}>
            <div className="fsh">
              <b className="disp">Filters</b>
              <button type="button" className="cx" onClick={() => setSheetOpen(false)} aria-label="Close filters">
                <Icon name="close" />
              </button>
            </div>

            <FilterDropdown
              label="Price"
              value={priceLabel}
              options={PRICE_BANDS.map((band) => ({ value: band.value, label: band.label }))}
              selected={activePrice}
              onSelect={(value) => {
                setSheetOpen(false)
                apply({ price: value === 'all' ? undefined : (value as CatalogSearch['price']) })
              }}
            />

            <FilterDropdown
              label="Sort by"
              value={sortLabel}
              options={SORTS.map((sort) => ({ value: sort.value, label: sort.label }))}
              selected={activeSort}
              onSelect={(value) => {
                setSheetOpen(false)
                apply({ sort: value === 'featured' ? undefined : (value as CatalogSearch['sort']) })
              }}
            />

            <div className="fmeta">
              <span className="mono">{resultLabel}</span>
              {hasFilters ? (
                <button type="button" className="lnk mono fclr" onClick={clear}>
                  Clear all
                </button>
              ) : null}
            </div>

            <button type="button" className="btn pri fdone" onClick={() => setSheetOpen(false)}>
              Show results
            </button>
          </div>
        </aside>

        {products.length > 0 ? (
          <div className="grid" id="sg">
            {products.map((product) => (
              <ProductTile key={product.id} product={product} language={language} onQuickView={setQuickView} />
            ))}
          </div>
        ) : (
          <div className="empty" style={{ gridColumn: '1 / -1' }}>
            <h3 className="disp">No pieces match</h3>
            <p className="lead">Try removing a filter.</p>
            <button type="button" className="btn pri mag" onClick={clear}>
              Clear filters
            </button>
          </div>
        )}
      </div>

      {nextCursor ? (
        <div className="pg" style={{ paddingTop: 0 }}>
          <div className="ar" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              className={`btn${loadingMore ? ' ld' : ''}`}
              disabled={loadingMore}
              onClick={() => {
                setLoadingMore(true)
                void navigate({
                  to: basePath,
                  search: (previous: Record<string, unknown>) => ({ ...previous, after: nextCursor }),
                }).finally(() => setLoadingMore(false))
              }}
            >
              <span>Load more</span>
            </button>
          </div>
        </div>
      ) : null}

      <QuickView product={quickView} language={language} onClose={() => setQuickView(null)} />
    </>
  )
}
