import { useState } from 'react'
import type { Collection, Product } from '@shopnex/storefront-sdk'
import { Link, useNavigate } from '@tanstack/react-router'
import { ProductTile } from '@/components/product-tile'
import { Icon } from '@/components/ui/icon'
import { PRICE_BANDS, SORTS, type CatalogSearch } from '@/features/catalog/search-params'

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
  collections?: Collection[]
  totalLabel?: string
}

/**
 * The design's catalogue, shared by `/shop`, `/search` and a collection: a mesh page header with the breadcrumb and the
 * oversized title, then the filter bar and the grid.
 *
 * The filter bar is three controls from the design's `.dd` vocabulary: collection chips (only when the page has
 * collections to show), a price band, and a sort. Every change writes the URL and the loader re-reads, so a refresh keeps
 * the shopper's filters and a shared link carries them.
 *
 * Pagination is "Load more", following the API's cursor. The button is disabled while a page is in flight, and an empty
 * result renders the authored empty state, never a blank grid.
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
  collections = [],
  totalLabel,
}: CatalogPageProps) {
  const navigate = useNavigate()
  const [loadingMore, setLoadingMore] = useState(false)

  const apply = (patch: Partial<CatalogSearch>) => {
    void navigate({
      to: basePath,
      search: (previous: Record<string, unknown>) => ({ ...previous, ...patch, after: undefined }),
    })
  }

  return (
    <>
      <section className="ph mesh" style={{ '--c': accent } as React.CSSProperties}>
        <div className="reveal mesh" />
        <div className="rings" />
        <div className="cr">
          <Link className="back" to="/" aria-label="Go back">
            <Icon name="arrowLeft" size={18} />
          </Link>
          <nav aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <i>/</i>
            <span>{title}</span>
          </nav>
        </div>
        <h1 className="disp h1">{title}</h1>
      </section>

      <div className="pg">
        <div className="fb">
          {collections.length > 0 && basePath === '/shop' ? (
            <div className="fcats" role="group" aria-label="Collections" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link
                className={`chip${search.q ? '' : ' on'}`}
                to="/shop"
                search={(previous: Record<string, unknown>) => ({ ...previous, q: undefined, after: undefined })}
              >
                All
              </Link>
              {collections.map((collection) => (
                <Link key={collection.id} className="chip" to="/collections/$handle" params={{ handle: collection.handle }}>
                  {collection.title}
                </Link>
              ))}
            </div>
          ) : null}

          <div className="dd">
            <button
              type="button"
              className="dd-b"
              aria-label="Filter by price"
              onClick={(event) => event.currentTarget.parentElement?.classList.toggle('open')}
            >
              <small className="mono">Price</small>
              <span>{PRICE_BANDS.find((band) => band.value === (search.price ?? 'all'))?.label}</span>
              <Icon name="chevronDown" size={12} />
            </button>
            <div className="dd-l" role="listbox">
              {PRICE_BANDS.map((band) => (
                <button
                  key={band.value}
                  type="button"
                  role="option"
                  aria-selected={(search.price ?? 'all') === band.value}
                  className={`dd-o${(search.price ?? 'all') === band.value ? ' on' : ''}`}
                  onClick={(event) => {
                    event.currentTarget.closest('.dd')?.classList.remove('open')
                    apply({ price: band.value === 'all' ? undefined : band.value })
                  }}
                >
                  <span>{band.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="dd">
            <button
              type="button"
              className="dd-b"
              aria-label="Sort products"
              onClick={(event) => event.currentTarget.parentElement?.classList.toggle('open')}
            >
              <small className="mono">Sort</small>
              <span>{SORTS.find((sort) => sort.value === (search.sort ?? 'featured'))?.label}</span>
              <Icon name="chevronDown" size={12} />
            </button>
            <div className="dd-l" role="listbox">
              {SORTS.map((sort) => (
                <button
                  key={sort.value}
                  type="button"
                  role="option"
                  aria-selected={(search.sort ?? 'featured') === sort.value}
                  className={`dd-o${(search.sort ?? 'featured') === sort.value ? ' on' : ''}`}
                  onClick={(event) => {
                    event.currentTarget.closest('.dd')?.classList.remove('open')
                    apply({ sort: sort.value === 'featured' ? undefined : sort.value })
                  }}
                >
                  <span>{sort.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {search.q ? (
          <p className="mono" style={{ marginBottom: 18 }}>
            {totalLabel ?? `${products.length} result${products.length === 1 ? '' : 's'} for “${search.q}”`}
          </p>
        ) : null}

        {description ? (
          <p className="lead" style={{ marginBottom: 28 }}>
            {description}
          </p>
        ) : null}

        {products.length > 0 ? (
          <>
            <div className="grid">
              {products.map((product) => (
                <ProductTile key={product.id} product={product} language={language} />
              ))}
            </div>
            {nextCursor ? (
              <div className="ar" style={{ justifyContent: 'center', marginTop: 40 }}>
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
                  Load more
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <div className="empty-state">
            <h2 className="disp big2">No pieces here</h2>
            <p>
              {search.q
                ? `Nothing matches “${search.q}”. Try a shorter word, or browse everything.`
                : 'This view has no products yet.'}
            </p>
            <Link className="btn" to="/shop">
              Browse all pieces
            </Link>
          </div>
        )}
      </div>
    </>
  )
}
