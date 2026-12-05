import { Link } from '@tanstack/react-router'
import type { Collection, Product, Shop } from '@shopnex/storefront-sdk'
import { CollectionCards } from '@/features/home/collection-cards'
import { Hero } from '@/features/home/hero'
import { HowItsMade } from '@/features/home/how-its-made'
import { Marquee } from '@/components/marquee'
import { ProductTile } from '@/components/product-tile'

export interface HomePage {
  title: string
  body: string
}

/**
 * The home page, in the design's order: hero, marquee, collections, featured pieces, how it's made.
 *
 * Every section is conditional on real data. A new shop with no products shows the authored empty state instead of a
 * broken hero, and a shop with no page simply has no "how it's made" section. Nothing here is written into the bundle:
 * the product, the price, the image, the collection names and the process copy all come from the API.
 *
 * The design's testimonial row and newsletter are absent by decision (the platform has neither); the footer marquee
 * carries the collection names.
 */
export function Home({
  shop,
  products,
  collections,
  page,
}: {
  shop: Pick<Shop, 'name' | 'currencyCode' | 'languageCode'>
  products: Product[]
  collections: Collection[]
  page: HomePage | null
}) {
  const language = shop.languageCode || 'en'
  const featured = products.slice(0, 4)
  const marqueeWords =
    collections.length > 0
      ? collections.map((collection) => collection.title)
      : [...new Set(products.map((product) => product.productType).filter(Boolean))]

  return (
    <>
      <Hero products={products} language={language} />
      <Marquee words={marqueeWords} />
      <CollectionCards collections={collections} />
      {featured.length > 0 ? (
        <section className="sec" style={{ paddingTop: 0 }}>
          <div className="row">
            <h2 className="disp big2">Featured pieces</h2>
            <Link className="btn ol mag" to="/shop">
              All pieces
            </Link>
          </div>
          <div className="grid" style={{ marginTop: 30 }}>
            {featured.map((product) => (
              <ProductTile key={product.id} product={product} language={language} />
            ))}
          </div>
        </section>
      ) : (
        <section className="sec">
          <div className="empty-state">
            <h2 className="disp big2">Nothing here yet</h2>
            <p>The shop is still being set up. Pieces appear here as soon as they are published.</p>
            <Link className="btn" to="/shop">
              Browse the shop
            </Link>
          </div>
        </section>
      )}
      <HowItsMade page={page} />
    </>
  )
}
