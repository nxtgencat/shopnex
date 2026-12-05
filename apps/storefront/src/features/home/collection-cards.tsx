import { useEffect, useRef } from 'react'
import { Link } from '@tanstack/react-router'
import type { Collection } from '@shopnex/storefront-sdk'
import { gsap } from 'gsap'
import { accentFor, usableImage } from '@/lib/domain/tone'
import { prefersReducedMotion } from '@/motion/smooth-scroll'

/**
 * The design's three collection cards: the collection's own image, its title, its ordinal and its product count, each on a
 * mesh in its own accent. A collection without an image keeps the mesh; the card never grows a hole.
 *
 * The images drift with a small vertical parallax, the reference's `yPercent 6 → -8, sine.inOut, scrub`, so the section
 * has depth without motion sickness. Under reduced motion they sit still.
 */
export function CollectionCards({
  collections,
  counts,
}: {
  collections: Collection[]
  /** Product count per collection handle, from `collection.productsCount` when the API sends it. */
  counts?: Record<string, number>
}) {
  const sectionRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const section = sectionRef.current
    if (!section || prefersReducedMotion()) return
    const images = section.querySelectorAll<HTMLElement>('.cat img')
    if (images.length === 0) return
    const tweens = [...images].map((image) =>
      gsap.fromTo(
        image,
        { yPercent: 6 },
        {
          yPercent: -8,
          ease: 'sine.inOut',
          scrollTrigger: { trigger: image.closest('.cat'), start: 'top bottom', end: 'bottom top', scrub: true },
        },
      ),
    )
    return () => tweens.forEach((tween) => tween.kill())
  }, [collections.length])

  if (collections.length === 0) return null

  return (
    <section className="sec">
      <p className="mono">Collections</p>
      <h2 className="disp big2">Browse by collection</h2>
      <div className="cats" ref={sectionRef}>
        {collections.slice(0, 3).map((collection, index) => {
          const image = usableImage(collection.image?.url) ? collection.image : null
          const count = counts?.[collection.handle]
          return (
            <Link
              key={collection.id}
              className="cat mesh"
              style={{ '--c': accentFor(collection) } as React.CSSProperties}
              to="/collections/$handle"
              params={{ handle: collection.handle }}
            >
              <h3 className="disp">{collection.title}</h3>
              <span className="n disp out">{String(index + 1).padStart(2, '0')}</span>
              {image ? <img src={image.url} alt={image.altText ?? collection.title} loading="lazy" /> : null}
              <span className="mono">{typeof count === 'number' ? `${count} pieces` : 'View collection'}</span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
