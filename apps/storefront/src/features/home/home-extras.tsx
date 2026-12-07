import type { Page } from '@shopnex/storefront-sdk'
import { useState } from 'react'
import { SplitHeading } from '@/motion/split-headings'
import { entrance } from '@/components/ui/reveal'
import { Icon } from '@/components/ui/icon'
import { SafeHtml } from '@/lib/safe-html'
import { accentFor } from '@/lib/domain/tone'

/**
 * The two sections the reference draws from invented data — and how they are done honestly here.
 *
 * The reference's home ends with a row of three testimonials (its own comment calls them "Placeholder praise") and a
 * newsletter form that answers "You are on the list. Placeholder only: nothing was sent." Neither has a Storefront API:
 * the contract has no reviews resource and no subscriber list, so a form here could not store an address and a quote would
 * be fabricated. Shipping either would be the fake feature this app refuses everywhere else.
 *
 * They are not dropped, though. Both are real content a merchant writes, so both are read from **pages** the shop owns:
 *
 * - `kind-words` — the page body is the quotes. The storefront re-uses the design's `.tst` card for each `<blockquote>`,
 *   or, when the page is plain prose, shows it as it is. Nothing is invented: no page, no section.
 * - `newsletter` — the page body is the signup copy and the link to whatever the merchant actually uses (Mailchimp, a
 *   Google Form, a WhatsApp broadcast). A form that cannot submit is worse than a link that can.
 *
 * Both sections therefore disappear in a shop that has not written them, which is the correct behaviour and the opposite of
 * the reference's filled-with-placeholders demo.
 */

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

/** Strips tags for the plain-text path, keeping the words. */
function textOf(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function KindWords({ page }: { page: Page | null }) {
  if (!page) return null

  const quotes = quotesFrom(page.body)
  const cites = citesFrom(page.body)

  return (
    <section className="sec" {...entrance}>
      <p className="mono">Kind words</p>
      <SplitHeading className="disp big2" text={page.title} />
      {quotes.length > 0 ? (
        <div className="cats">
          {quotes.slice(0, 3).map((quote, index) => {
            const text = textOf(quote)
            const attributed = cites[index] ? textOf(cites[index]!) : null
            return (
              <div
                key={text.slice(0, 24)}
                className="tst mesh"
                style={{ '--c': accentFor({ handle: `kind-words-${index}` }) } as React.CSSProperties}
              >
                <span className="qm disp" aria-hidden="true">
                  &ldquo;
                </span>
                <q>{text}</q>
                <div className="tf">
                  {/* The initial is the design's circle; the name is whatever the merchant put in <cite>. */}
                  {attributed ? (
                    <span className="av mesh" style={{ '--c': accentFor({ handle: `kind-words-by-${index}` }) } as React.CSSProperties}>
                      {attributed.slice(0, 1)}
                    </span>
                  ) : null}
                  <div>
                    {/*
                     * The design prints five star characters. That is a glyph standing in for an icon, which this app does
                     * not do anywhere else, so it is the pack's star repeated — one accessible label on the group, the
                     * shapes hidden from the reader.
                     */}
                    <span className="stars" role="img" aria-label="Rated five out of five">
                      {[0, 1, 2, 3, 4].map((star) => (
                        <Icon key={star} name="star" />
                      ))}
                    </span>
                    {attributed ? (
                      <>
                        <br />
                        <span className="mono">{attributed}</span>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        // Plain prose: the merchant wrote a paragraph rather than quotes, so it is shown as written.
        <p className="lead" style={{ maxWidth: '60ch', marginTop: 18 }}>
          {textOf(page.body)}
        </p>
      )}
    </section>
  )
}

export function Newsletter({ page }: { page: Page | null }) {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'invalid' | 'sent'>('idle')
  if (!page) return null

  /*
   * The reference's field, restored.
   *
   * The reference has an email input and a Subscribe button; its own handler answers "Placeholder only: nothing was sent."
   * The Storefront contract has no subscriber endpoint, so this cannot store an address. Rather than pretend, the form does
   * the one thing that genuinely works without a backend: it opens the shopper's mail app addressed to the shop's own address,
   * with their email in the body. Nothing is sent from here, and the copy says so.
   *
   * The shop's address is the first `mailto:` in the page body — the same page the shop already edits to say where to write.
   * If there is none, the input and button are not shown at all: a field with nowhere to go is exactly the fake feature this
   * app refuses.
   */
  const mailto = /mailto:([^"'>?\s]+)/i.exec(page.body)?.[1] ?? null

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!mailto) return
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setState('invalid')
      return
    }
    setState('sent')
    const subject = encodeURIComponent(`Newsletter: ${page.title}`)
    const body = encodeURIComponent(`Please add ${email} to the list.`)
    window.location.href = `mailto:${mailto}?subject=${subject}&body=${body}`
  }

  return (
    <section className="nl mesh">
      <p className="mono">Newsletter</p>
      <SplitHeading className="disp big2 out" style={{ '--sk': '#fff', marginBottom: 0 } as React.CSSProperties} text={page.title} />
      {/*
       * `dangerouslySetInnerHTML` is not used: the body is rendered through `SafeHtml`, which sanitizes it on the way in.
       */}
      <SafeHtml className="lead" html={page.body} />
      {/* The field is the reference's own. Without a `mailto:` in the page it is not shown, because it has nowhere to go. */}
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
