/**
 * Colour is the design's one expressive dimension and it must come from the product, not from a list in the bundle.
 *
 * The merchant can set an `accent` custom field on a product or a collection (the admin exposes custom fields); when it is
 * a hex colour, the mesh uses exactly that. When it is absent, the tone is derived from the handle with a stable hash, so
 * the same product keeps the same colour across renders, sessions and the server — and no two neighbouring cards in a grid
 * are likely to collide.
 *
 * The palette is the reference's own five mesh colours, so a derived tone still belongs to the design.
 */
export const ACCENTS = ['#a3203a', '#b5705e', '#d1a45f', '#d9788a', '#e9a3ad'] as const

export function accentFor(resource: { handle?: string | null; customFields?: Record<string, string | number | boolean> }): string {
  const explicit = resource.customFields?.accent
  if (typeof explicit === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(explicit)) return explicit
  return ACCENTS[stableIndex(resource.handle ?? '', ACCENTS.length)] ?? ACCENTS[0]
}

/** FNV-1a over the handle: small, stable, and identical on the server and in the browser. */
export function stableIndex(value: string, length: number): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return Math.abs(hash) % length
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

