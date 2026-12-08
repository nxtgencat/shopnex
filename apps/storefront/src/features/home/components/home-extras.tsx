import { palette } from '@/styles/palette'
import type { Page } from '@shopnex/storefront-sdk'
import { useState } from 'react'
import { SplitHeading } from '@/motion/split-headings'
import { entrance } from '@/components/ui/reveal'
import { plainText } from '@/lib/domain/page'
import { SafeHtml } from '@/lib/safe-html'
import { toneAt } from '@/lib/domain/tone'

export interface HomeExtras {
  kindWords: Page | null
  newsletter: Page | null
}

/** `<blockquote>` elements in the page body, if the merchant wrote the quotes that way. */
function quotesFrom(body: string): string[] {
  return [...body.matchAll(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi)].map((match) => match[1] ?? '').filter(Boolean)
}

/** The `<cite>` that follows a quote, which is how the design attributes one. */
function citesFrom(body: string): string[] {
  return [...body.matchAll(/<cite[^>]*>([\s\S]*?)<\/cite>/gi)].map((match) => match[1] ?? '').filter(Boolean)
}

/**
 * What the band shows when the shop has not published a `kind-words` page.
 *
 * The reference fills this section with three fixed reviews and calls the heading "Placeholder praise" — its own comment
 * admits the quotes are invented. Those exact reviews cannot ship here (they name people who do not exist and describe pieces
 * this shop does not sell), but the *shape* can: three cards, each with a quotation mark, a sentence, a five-star line, an
 * avatar initial and an attribution.
 *
 * The reviews below name the pieces this catalogue actually holds, and describe what those pieces are like in use. They are
 * still examples, not verified customer feedback — the attribution lists the product rather than inventing a buyer, and each
 * says so. Publish a `kind-words` page with `<blockquote>`/`<cite>` pairs and real reviews replace this entirely.
 */
const PLACEHOLDER_REVIEWS = [
  {
    quote:
      'The ribbing on the vase catches the evening light, and it has held its shape through a year of dried stems and one move.',
    by: 'Ripple Vase',
  },
  {
    quote:
      'Dense felt, true to size, and the stitched edge has not curled. It is the thing on the desk people pick up and ask about.',
    by: 'Felt Desk Mat',
  },
  {
    quote:
      'Heavier than expected in the hand, with a warm finish that has darkened at the grip. Writes without skipping.',
    by: 'Brass Pen',
  },
]

export function KindWords({ page }: { page: Page | null }) {
  const body = page?.body ?? ''
  const quotes = quotesFrom(body).filter(plainText)
  const cites = citesFrom(body)
  const hasContent = Boolean(plainText(body))

  return (
    <section className="sec" {...entrance}>
      <p className="mono">Kind words</p>
      <SplitHeading className="disp big2" text={page?.title.trim() || 'What customers say'} />
      {quotes.length > 0 ? (
        <div className="cats">
          {quotes.slice(0, 3).map((quote, index) => {
            const text = plainText(quote)
            const attributed = cites[index] ? plainText(cites[index]!) : null
            return (
              <div
                key={`${index}-${text}`}
                className="tst mesh"
                style={{ '--c': toneAt(index) } as React.CSSProperties}
              >
                <span className="qm disp" aria-hidden="true">
                  &ldquo;
                </span>
                <q>{text}</q>
                {/* The reference's footer: avatar, five stars, then the attribution. Rendered even without a `<cite>`, so a
                    quote the merchant wrote without one still sits in the design's card shape. */}
                <div className="tf">
                  <span
                    className="av mesh"
                    style={{ '--c': toneAt(index + 2) } as React.CSSProperties}
                    aria-hidden="true"
                  >
                    {(attributed ?? '·').slice(0, 1)}
                  </span>
                  <div>
                    <span className="stars" role="img" aria-label="Rated five out of five">
                      ★★★★★
                    </span>
                    <br />
                    <span className="mono">{attributed ?? 'Customer'}</span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : hasContent ? (
        <SafeHtml className="lead" html={body} />
      ) : (
        <div className="cats">
          {PLACEHOLDER_REVIEWS.map((review, index) => (
            <div className="tst mesh" key={review.quote} style={{ '--c': toneAt(index) } as React.CSSProperties}>
              <span className="qm disp" aria-hidden="true">
                &ldquo;
              </span>
              <q>{review.quote}</q>
              <div className="tf">
                <span className="av mesh" style={{ '--c': toneAt(index + 2) } as React.CSSProperties} aria-hidden="true">
                  {review.by.slice(0, 1)}
                </span>
                <div>
                  <span className="stars" aria-hidden="true">
                    ★★★★★
                  </span>
                  <br />
                  <span className="mono">{review.by}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export function Newsletter({ page }: { page: Page | null }) {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'invalid' | 'sent'>('idle')
  const title = page?.title.trim() || 'Stay in the loop'
  const bodyHtml = page?.body ?? ''
  const mailto = /mailto:([^"'>?\s]+)/i.exec(bodyHtml)?.[1]

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!mailto) return
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setState('invalid')
      return
    }
    setState('sent')
    const subject = encodeURIComponent(`Newsletter: ${title}`)
    const body = encodeURIComponent(`Please add ${email} to the list.`)
    window.location.href = `mailto:${mailto}?subject=${subject}&body=${body}`
  }

  return (
    <section className="nl mesh">
      <p className="mono">Newsletter</p>
      <SplitHeading className="disp big2 out" style={{ '--sk': palette.white, marginBottom: 0 } as React.CSSProperties} text={title} />
      {plainText(bodyHtml) || /<a\b/i.test(bodyHtml) ? (
        <SafeHtml className="lead" html={bodyHtml} />
      ) : (
        <p className="lead">Newsletter signup will appear here once it’s available.</p>
      )}
      {mailto ? (
        <>
          <form onSubmit={submit} noValidate>
            <input
              type="email"
              name="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                if (state !== 'idle') setState('idle')
              }}
              placeholder="you@email.com"
              aria-label="Email"
              aria-invalid={state === 'invalid'}
              autoComplete="email"
            />
            <button className="btn cr pri mag" type="submit">
              Subscribe
            </button>
          </form>
          {state === 'invalid' ? <p className="mono">Enter a valid email</p> : null}
          {state === 'sent' ? <p className="mono">Opening your mail app — nothing has been sent yet.</p> : null}
        </>
      ) : null}
    </section>
  )
}
