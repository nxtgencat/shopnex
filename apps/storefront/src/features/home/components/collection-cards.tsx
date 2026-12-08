import { useRef } from 'react'
import { Link } from '@tanstack/react-router'
import type { Collection, Product } from '@shopnex/storefront-sdk'
import { accentFor, photoUrl, usableImage } from '@/lib/domain/tone'
import { entrance } from '@/components/ui/reveal'
import { useCategoryParallax } from '@/motion/tile-hover'
import { SplitHeading } from '@/motion/split-headings'

/** One collection card's facts: the collection itself, its lead product, and how many pieces it holds. */
export interface CollectionCardData {
  collection: Collection
  lead: Product | null
  count: number
}

/**
 * The collection cards, the reference's home section 3 (temp/index.html 724, styled by `.cats` / `.cat` at 48-51 and v12's
 * 386):
 *
 *   section.sec > p.mono > h2.disp.big2 > div.cats > a.cat.mesh[--c] — 3
 *                                                     h3.disp + img + span.mono
 *
 * The heading and the layout are the reference's; its oversized ordinals (`span.n`) are not carried — a card's number said
 * nothing the title did not, and it competed with the collection name at the top of the card.
 *
 * The three facts on a card are the shop's:
 *
 * - **Image** is the collection's lead product — the object its own grid would open with. `Collection.image` is null in this
 *   contract, and the reference's card is a product floating on the mesh, so the product *is* the design's visual.
 * - **Count** is the number of products the API returned for that collection (`first: 1` gives the lead; the count comes
 *   from a dedicated read), never a guess from a title.
 * - **Colour** is the collection's accent from server data.
 *
 * A collection with no products keeps the mesh and says "View collection" rather than printing "0 pieces".
 */
export function CollectionCards({ cards }: { cards: CollectionCardData[] }) {
  const sectionRef = useRef<HTMLDivElement>(null)
  useCategoryParallax(sectionRef)

  if (cards.length === 0) {
    return (
      <section className="sec">
        <SplitHeading className="disp big2" text="Collections" />
        <div className="empty">
          <p className="lead">Collections will appear here when they are published.</p>
          <Link className="btn pri" to="/shop">Browse the shop</Link>
        </div>
      </section>
    )
  }

  /*
   * One static line above the cards, whatever the shop sells.
   *
   * This is the storefront's own copy — a short editorial line, not data and not a count. It replaced the reference's
   * "Three ways to live in layers", which was written for its demo's three categories and quietly became untrue on any other
   * shop. Because it never mentions a number or a category name, it stays right for one collection or six.
   *
   * The collection names are still on the cards themselves, in each card's own heading, so nothing is lost by keeping this
   * line generic.
   */
  const heading = 'Collected, in layers'

  return (
    <section className="sec">
      <p className="mono">Collections</p>
      <SplitHeading className="disp big2" text={heading} />
      <div className="cats" ref={sectionRef}>
        {cards.slice(0, 3).map(({ collection, lead, count }) => {
          const image = lead && usableImage(lead.featuredImage?.url) ? lead.featuredImage : null
          return (
            <Link
              key={collection.id}
              className="cat mesh"
              {...entrance}
              style={{ '--c': accentFor(collection) } as React.CSSProperties}
              to="/collections/$handle"
              params={{ handle: collection.handle }}
            >
              <h3 className="disp">{collection.title}</h3>
              {image ? <img src={photoUrl(image.url)} alt={image.altText ?? lead?.title ?? collection.title} loading="lazy" /> : null}
              <span className="mono">{count > 0 ? `${count} ${count === 1 ? 'piece' : 'pieces'}` : 'View collection'}</span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
