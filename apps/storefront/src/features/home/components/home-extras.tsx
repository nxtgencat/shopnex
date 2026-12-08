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
                {attributed ? (
                  <div className="tf">
                    <span className="av mesh" style={{ '--c': toneAt(index) } as React.CSSProperties}>
                      {attributed.slice(0, 1)}
                    </span>
                    <span className="mono">{attributed}</span>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : hasContent ? (
        <SafeHtml className="lead" html={body} />
      ) : (
        <div className="cats">
          {['First impressions', 'Favourite details', 'In use'].map((topic, index) => (
            <div className="tst mesh" key={topic} style={{ '--c': toneAt(index) } as React.CSSProperties}>
              <p className="mono">Testimonial placeholder</p>
              <h3 className="disp">{topic}</h3>
              <p>Customer stories will appear here once they’re published.</p>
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
