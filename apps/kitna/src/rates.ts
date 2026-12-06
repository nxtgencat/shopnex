// The one seam between ShopNex's request and the pricing module. It lives beside server.tsx rather than inside
// it because a test must be able to import it without building an app: createShopnexApp() needs a private key,
// and a unit test has none.
import type { Rate, RatesRequest } from '@shopnex/app'
import type { Config } from './config'
import { isReady } from './config'
import { quoteRates } from './pricing'
import { log } from './log'

/**
 * The rates to answer with. Anything that makes a quote impossible — a shop that is not in rupees, an
 * unconfirmed card, no PIN to ship from — is an empty answer, never an error: checkout keeps the shop's
 * flat rates, and a buyer is never shown a shipping step that failed.
 */
export function ratesFor(config: Config, currency: string, request: RatesRequest): { rates: Rate[] } {
  try {
    if (!request || typeof request !== 'object') return { rates: [] }
    if (!isReady(config, currency)) return { rates: [] }
    return { rates: quoteRates(config, config.tariff, request) }
  } catch (error) {
    // A malformed request, a rate card from an older shape, anything unexpected: no rates from Kitna, and
    // checkout carries on with the shop's other methods.
    log.error({ err: error }, 'could not price a cart')
    return { rates: [] }
  }
}
