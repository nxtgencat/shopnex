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
 *                                                     h3.disp + span.n.disp.out + img + span.mono
 *
 * The heading, the ordinals and the layout are the reference's. The three facts on a card are the shop's:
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

  if (cards.length === 0) return null

  /*
   * A heading that describes the cards actually shown, rather than a sentence written for the demo.
   *
   * The reference prints "Three ways to live in layers" because its own data has exactly three collections. Here the phrase
   * is built from the count: "One way", "Two ways", "Three ways", "Four ways"… so it stays true whether the shop has one
   * collection or six. It is a phrase, not data the merchant writes — the count is the only thing that can change it — and
   * the three card caption words come from the design's own vocabulary ("ways to live in layers").
   *
   * Spelled rather than printed as a digit: a heading reads as words, and "3 ways to live in layers" would be the only place
   * on the page where a number appears in a sentence.
   */
  const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
  const count = Math.min(cards.length, 3)
  const word = WORDS[count] ?? String(count)
  const heading = count === 1 ? `${word} way to live in layers` : `${word} ways to live in layers`

  return (
    <section className="sec">
      <p className="mono">Collections</p>
      <SplitHeading className="disp big2" text={heading} />
      <div className="cats" ref={sectionRef}>
        {cards.slice(0, 3).map(({ collection, lead, count }, index) => {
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
              <span className="n disp out">{String(index + 1).padStart(2, '0')}</span>
              {image ? <img src={photoUrl(image.url)} alt={image.altText ?? lead?.title ?? collection.title} loading="lazy" /> : null}
              <span className="mono">{count > 0 ? `${count} ${count === 1 ? 'piece' : 'pieces'}` : 'View collection'}</span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
