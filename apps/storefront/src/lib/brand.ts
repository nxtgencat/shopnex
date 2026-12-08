/**
 * The storefront's own identity.
 *
 * This shop is a specific studio, not a white-label demo: the wordmark in `brand-wordmark.tsx` draws "Srishti Artlier", and
 * every title, canonical and social card should say the same thing. The API's shop record comes from the generic demo seed,
 * which names the shop "ShopNex Demo" — a name that must never reach a visitor.
 *
 * `SHOP_NAME` is therefore the storefront's name, and `brandName()` is the single place a title reads it: the demo seed's name
 * is treated as "unset" rather than shown. Set the shop's real name in the admin and this file becomes redundant — the seed
 * name is the only value it overrides.
 */
export const SHOP_NAME = 'Srishti Artlier'

/** The names the generic demo seed writes, which are placeholders rather than a merchant's choice. */
const SEED_NAMES = new Set(['shopnex demo', 'shopnex', 'my shop', ''])

/**
 * The shop's display name for titles and headings: the API's own name when it is a real one, otherwise `SHOP_NAME`.
 *
 * `null` is a legitimate input (a shop record that could not be read), and it resolves to the storefront's own name — a page
 * title should never fall back to the word "Shop".
 */
export function brandName(apiName: string | null | undefined): string {
  const name = apiName?.trim() ?? ''
  return SEED_NAMES.has(name.toLowerCase()) ? SHOP_NAME : name
}
