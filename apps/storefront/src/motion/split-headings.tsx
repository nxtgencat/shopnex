import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { prefersReducedMotion } from '@/motion/smooth-scroll'
import { observeEntrance } from '@/motion/observe-entrance'


/**
 * A heading whose words rise into place, the reference's `split()` (temp/index.html 687).
 *
 * The words are split **in the rendered markup**, not by a script that rewrites the DOM:
 *
 * - the server and the first client render produce the same `.w > .ws` spans, so React has nothing to mismatch (rewriting a
 *   server-rendered heading's `textContent` after hydration is a genuine mismatch, and it was one until this changed);
 * - the words are still real text for a search engine and a screen reader, in order, with their spaces;
 * - a visitor without JavaScript sees the heading, because the `.ws` spans carry no hidden state until the animation starts.
 *
 * `useSplitHeadings` then only animates: it waits for hydration, finds each `.w > .ws`, sets `yPercent: 115` and eases to 0
 * when the heading is 90% up the viewport — the reference's own numbers.
 */
export function SplitHeading({
  as: Tag = 'h2',
  className,
  text,
  style,
}: {
  as?: 'h1' | 'h2' | 'h3'
  className: string
  text: string
  style?: React.CSSProperties
}) {
  return (
    <Tag className={className} data-split style={style}>
      {text.split(/\s+/).map((word, index, all) => (
        <span key={`${word}-${index}`}>
          <span className="w">
            <span className="ws">{word}</span>
          </span>
          {index < all.length - 1 ? ' ' : null}
        </span>
      ))}
    </Tag>
  )
}

export function useSplitHeadings(pathname: string): void {
  const first = useRef(true)
  useEffect(() => {
    if (prefersReducedMotion()) return
    if (first.current) {
      first.current = false
      return
    }
    return observeEntrance('[data-split]', 0.9, (headings) => {
      for (const heading of headings) {
        if (!heading.isConnected || heading.dataset.splitShown === 'true') continue
        heading.dataset.splitShown = 'true'
        gsap.fromTo(
          heading.querySelectorAll<HTMLElement>('.ws'),
          { yPercent: 115 },
          { yPercent: 0, stagger: 0.06, duration: 1.2, ease: 'expo.out', overwrite: 'auto' },
        )
      }
    })
  }, [pathname])
}
