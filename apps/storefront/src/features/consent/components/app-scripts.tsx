import { useEffect, useState } from 'react'
import { readConsent } from '@/features/consent/components/consent'

/**
 * The scripts installed apps add to the shop (`shop.scripts`, full URLs). The merchant opted in by installing the app; the
 * shopper still gets to decide.
 *
 * A script is injected once, only after consent:
 * - With no consent yet and the shop asking for it (`cookieBanner`), **nothing** third-party loads.
 * - With `essential`, no third-party script loads either: they are all analytics or widgets.
 * - With `all`, each script is added once (keyed by its URL) and removed if this component unmounts.
 *
 * Product pages expose the product id on `<main data-product-id>` so a reviews widget can find what it is reviewing; the
 * script itself is the merchant's, from the API, and never written into the bundle.
 */
export function AppScripts({ scripts, askConsent }: { scripts: string[]; askConsent: boolean }) {
  // Consent is state, not a one-time read: accepting in the banner (or another tab) must load the widgets without a reload.
  const [choice, setChoice] = useState(() => (typeof window === 'undefined' ? null : readConsent()))

  useEffect(() => {
    const sync = () => setChoice(readConsent())
    window.addEventListener('shopnex:consent', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('shopnex:consent', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  useEffect(() => {
    if (scripts.length === 0) return
    if (askConsent && choice !== 'all') return

    const injected: HTMLScriptElement[] = []
    for (const url of scripts) {
      if (!isHttpUrl(url)) continue
      if (document.querySelector(`script[data-shopnex-app="${CSS.escape(url)}"]`)) continue
      const script = document.createElement('script')
      script.src = url
      script.async = true
      script.dataset.shopnexApp = url
      document.body.appendChild(script)
      injected.push(script)
    }

    return () => {
      for (const script of injected) script.remove()
    }
  }, [scripts, askConsent, choice])

  return null
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost')
  } catch {
    return false
  }
}
