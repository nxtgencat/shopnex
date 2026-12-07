import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { prefersReducedMotion, scheduleReveal } from '@/motion/smooth-scroll'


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

export function useSplitHeadings(deps: readonly unknown[] = []): void {
  const firstPath = useRef<string | null>(null)
  useEffect(() => {
    if (prefersReducedMotion()) return

    // Same rule as the reveal: the document's own route is skipped (its headings are already rendered as `.w > .ws`, so server
    // and client agree and there is nothing to animate), and a client navigation gets the entrance.
    const path = deps[0]
    if (firstPath.current === null) {
      firstPath.current = typeof path === 'string' ? path : '/'
      return
    }

    return scheduleReveal(() => {
      let pending = 0
      for (const heading of document.querySelectorAll<HTMLElement>('[data-split]')) {
        if (!heading.isConnected || heading.dataset.splitShown === 'true') continue
        const rect = heading.getBoundingClientRect()
        if (rect.top >= window.innerHeight * 0.9 || rect.bottom <= 0) {
          pending += 1
          continue
        }
        heading.dataset.splitShown = 'true'
        const spans = heading.querySelectorAll<HTMLElement>('.ws')
        gsap.fromTo(
          spans,
          { yPercent: 115 },
          { yPercent: 0, stagger: 0.06, duration: 1.2, ease: 'expo.out', overwrite: 'auto' },
        )
      }
      return pending === 0
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
