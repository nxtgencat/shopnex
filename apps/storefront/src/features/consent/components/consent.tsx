import { useEffect, useState } from 'react'

/**
 * The shop's cookie banner, in the design's language.
 *
 * `shop.cookieBanner` says whether the merchant asks visitors for consent; this component only decides how. It keeps the
 * reference's storage key semantics (`ly_consent` with `all` / `essential`), gives Accept and Reject **equal weight** (same
 * size, same position, neither hidden behind a link), and remembers the choice so it is not asked twice.
 *
 * `AppScripts` reads the same key; a script with `data-consent="marketing"` is only injected after `all`.
 */
export const CONSENT_KEY = 'ly_consent'
export type ConsentChoice = 'all' | 'essential' | null

export function readConsent(): ConsentChoice {
  try {
    const value = localStorage.getItem(CONSENT_KEY)
    return value === 'all' || value === 'essential' ? value : null
  } catch {
    return null
  }
}

export function writeConsent(choice: Exclude<ConsentChoice, null>): void {
  try {
    localStorage.setItem(CONSENT_KEY, choice)
  } catch {
    // A blocked storage means the banner will ask again; nothing worse.
  }
  window.dispatchEvent(new CustomEvent('shopnex:consent', { detail: choice }))
}

export function ConsentBanner({ ask, shopName }: { ask: boolean; shopName: string | null }) {
  const [choice, setChoice] = useState<ConsentChoice>(() => (typeof window === 'undefined' ? null : readConsent()))
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    setChoice(readConsent())
  }, [])

  // Nothing to ask: the merchant does not use the banner, or this visitor already answered.
  if (!ask || !mounted || choice !== null) return null

  return (
    <div className="consent" role="dialog" aria-label="Privacy choices" aria-live="polite">
      <p>
        {shopName ?? 'This shop'} uses cookies to remember your cart and, if you allow it, to understand how the shop is
        used. Accept all, or only what the shop needs to work.
      </p>
      <div className="consent-actions">
        <button
          type="button"
          className="btn ol"
          onClick={() => {
            writeConsent('essential')
            setChoice('essential')
          }}
        >
          Only what’s needed
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            writeConsent('all')
            setChoice('all')
          }}
        >
          Accept all
        </button>
      </div>
    </div>
  )
}
