import { palette } from '@/styles/palette'

/**
 * The colour the storefront uses wherever it does not take a merchant's own accent.
 *
 * It is the design's primary ink — the near-black the selected nav pill, the primary buttons and the "on" controls are drawn
 * in (`--ink`, #2b0d14 in `tokens.css`). The mesh builds a light and a dark stop from it with `color-mix`, so it renders as a
 * deep warm charcoal rather than a flat black.
 */
export const BRAND = palette.ink

/**
 * The tone for a product or collection: the mesh behind it, its card's accent, the swatch on a variant.
 *
 * A merchant who sets an `accent` custom field gets exactly that colour — that is real customisation and it wins. With no
 * field set, the tone is the shop's primary ink, the same near-black the selected nav pill and the primary buttons use.
 *
 * Two earlier fallbacks were tried and dropped: one of five palette colours chosen by hashing the handle (which made a
 * catalogue read as five unrelated shops and the hero change hue every rotation), and a burgundy mesh (which put a dark red
 * behind every photograph and read as a wash). The ink is what the design already uses for its selected states, so a mesh in
 * it looks intentional next to the nav rather than like a colour someone forgot to set.
 */
export function accentFor(resource: { handle?: string | null; customFields?: Record<string, string | number | boolean> }): string {
  const explicit = resource.customFields?.accent
  if (typeof explicit === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(explicit)) return explicit
  return BRAND
}

/**
 * A rotating tone for content that has no merchant colour of its own — the testimonial cards.
 *
 * These are decoration, not data: the cards sit side by side, and three identical panels read as one broken block rather than
 * as three voices. The order is fixed rather than hashed, so the first card is always the same colour on every render and on
 * the server. It starts one step past the brand so the first card is not a near-black slab next to a cream page.
 */
const TONES = [palette.burgundy, palette.terracotta, palette.gold, palette.rose, palette.blush] as const

export function toneAt(index: number): string {
  return TONES[index % TONES.length] ?? TONES[0]
}

/** Whether a product image can be shown; the design's mesh is the fallback, never a broken-image icon. */
export function usableImage(url: string | null | undefined): url is string {
  return typeof url === 'string' && url.trim().length > 0
}

/**
 * A product image's URL, marked for the reference's *photo* treatment.
 *
 * The reference (temp/index.html 605–607) tells its two kinds of product image apart by a `#ph` fragment on the URL: a photo
 * fills its container with `object-fit: cover`, while a cut-out floats at its natural shape on the colour mesh. The shop's
 * images are all real product photographs, so every one of them takes the photo treatment — the marker is added here, in one
 * place, rather than in each of the eight components that shows an image.
 *
 * The fragment is inert: browsers never send it to the server and the file API ignores it, so the URL still resolves to the
 * same bytes. It is also stable across renders, which matters because the server and the browser must produce identical markup.
 */
export function photoUrl(url: string): string {
  return url.includes('#') ? url : `${url}#ph`
}

