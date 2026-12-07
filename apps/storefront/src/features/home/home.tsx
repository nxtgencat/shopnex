import { Link } from '@tanstack/react-router'
import type { Product, Shop } from '@shopnex/storefront-sdk'
import { CollectionCards, type CollectionCardData } from '@/features/home/collection-cards'
import { Hero } from '@/features/home/hero'
import { HowItsMade } from '@/features/home/how-its-made'
import { KindWords, Newsletter, type HomeExtras } from '@/features/home/home-extras'
import { Marquee } from '@/components/marquee'
import { ProductTile } from '@/components/product-tile'
import { entrance } from '@/components/ui/reveal'
import { SplitHeading } from '@/motion/split-headings'

export interface HomePage {
  title: string
  body: string
}

/**
 * The home page, in the reference's order (temp/index.html 722-728):
 *
 *   1. hero            (`.hero#hero`, the rotating product)
 *   2. marquee         (`.mq`, the shop's collections)
 *   3. collections     (`.sec`, the shop's own collections)
 *   4. featured pieces (`.sec`, the first four products, with the "All pieces" outline button)
 *   5. how it's made   (`.how`, the pinned merchant page)
 *   6. kind words      (`.sec` + `.tst`, the `kind-words` page — the reference's testimonials)
 *   7. newsletter      (`.nl`, the `newsletter` page — the reference's signup form)
 *
 * The reference draws 6 and 7 from invented data: its testimonials are commented "Placeholder praise" in its own source, and
 * its form answers "Placeholder only: nothing was sent". Neither has a Storefront API, so here both are read from pages the
 * merchant owns and simply absent when those pages do not exist. See `home-extras.tsx`.
 *
 * Every section is conditional on real data, and each empty state is the design's own `.empty` rather than a blank gap.
 */
export function Home({
  shop,
  products,
  collections,
  page,
  extras,
}: {
  shop: Pick<Shop, 'name' | 'currencyCode' | 'languageCode'>
  products: Product[]
  collections: CollectionCardData[]
  page: HomePage | null
  extras: HomeExtras
}) {
  const language = shop.languageCode || 'en'
  const featured = products.slice(0, 4)
  const marqueeWords =
    collections.length > 0
      ? collections.map(({ collection }) => collection.title)
      : [...new Set(products.map((product) => product.productType).filter(Boolean))]

  return (
    <>
      <Hero products={products} language={language} />
      <Marquee words={marqueeWords} />
      <CollectionCards cards={collections} />
      {featured.length > 0 ? (
        <section className="sec" style={{ paddingTop: 0 }}>
          <div className="row">
            <SplitHeading className="disp big2" style={{ marginBottom: 0 }} text="Featured pieces" />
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
          <div className="empty" {...entrance}>
            <h3 className="disp">Nothing here yet</h3>
            <p className="lead">Pieces appear here as soon as the shop publishes them.</p>
            <Link className="btn pri" to="/shop">
              Browse the shop
            </Link>
          </div>
        </section>
      )}
      <HowItsMade page={page} />
      <KindWords page={extras.kindWords} />
      <Newsletter page={extras.newsletter} />
    </>
  )
}
