import { Link } from '@tanstack/react-router'
import type { Product, Shop } from '@shopnex/storefront-sdk'
import { CollectionCards, type CollectionCardData } from '@/features/home/components/collection-cards'
import { Hero } from '@/features/home/components/hero'
import { HowItsMade } from '@/features/home/components/how-its-made'
import { KindWords, Newsletter, type HomeExtras } from '@/features/home/components/home-extras'
import { Marquee } from '@/features/home/components/marquee'
import { ProductTile } from '@/components/shared/product-tile'
import { entrance } from '@/components/ui/reveal'
import { SplitHeading } from '@/motion/split-headings'

export interface HomePage {
  title: string
  body: string
}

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
      <Marquee words={marqueeWords.some((word) => word.trim()) ? marqueeWords : ['Explore the shop', 'Discover the collections']} />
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
          <SplitHeading className="disp big2" text="Featured pieces" />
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
