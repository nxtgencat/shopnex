import { FaWhatsapp } from 'react-icons/fa6'
import { useRouterState } from '@tanstack/react-router'
import { whatsappHref } from '@/lib/shop-contact'

/**
 * The floating WhatsApp button.
 *
 * A shop that answers on WhatsApp wants one tap to it, which is what this is. It is deliberately *not* a generic "chat"
 * bubble: the mark is WhatsApp's own, from `react-icons`, because a speech balloon would promise a widget that does not exist.
 *
 * It is shown on the home page only, by decision: the home is where a visitor decides whether to ask something, and on a
 * product page the design already puts its own add-to-cart bar along the bottom edge, so a second floating control there would
 * compete with the one action that page exists for. The footer carries the same link on every page, so nothing is lost.
 *
 * It is a link, not a script: no third-party embed, no cookie, no request until the visitor taps it.
 */
export function WhatsAppFab() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  if (pathname !== '/') return null
  return (
    <a
      className="wafab"
      href={whatsappHref('Hello Srishti Artlier, I have a question about a piece.')}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with the shop on WhatsApp"
      title="Chat on WhatsApp"
    >
      <FaWhatsapp aria-hidden="true" />
    </a>
  )
}
