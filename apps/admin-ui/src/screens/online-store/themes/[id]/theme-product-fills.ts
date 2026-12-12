// What picking a product fills: a `product` setting field may declare `fills` (target field id ->
// ProductFillSource, see @shopnex/storefront-sdk/theme); the editor applies these values over the
// sibling fields, and the merchant edits them from there. Pure: the picked catalogue product in,
// settings values out. Missing product data fills '', so picking another product clears stale fills.
import type { ProductFillSource, ThemeSettings } from '@shopnex/storefront-sdk/theme'
import { formatMoney } from '@/lib/money'

export interface ProductFillInput {
  slug: string
  title: string
  descriptionHtml?: string | null
  /** Plain-text description, used when there is no HTML one (the products table carries both) */
  description?: string | null
  vendor?: string | null
  images: { url: string }[]
  variants: { priceCents: number }[]
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  nbsp: ' ',
}

/** Plain text the way the storefront hero derives it: tags stripped, whitespace collapsed, 120 chars */
function descriptionText(html: string | null | undefined): string {
  if (!html) return ''
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&([a-z#0-9]+);/g, (m, name: string) => ENTITIES[name] ?? m)
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > 120 ? `${text.slice(0, 117)}...` : text
}

function fillValue(product: ProductFillInput, source: ProductFillSource, currency: string): string {
  switch (source) {
    case 'title':
      return product.title
    case 'titleWord':
      // The hero's giant word stops before any parenthetical: "Nataraja (Ananda Tandava)" -> "Nataraja"
      return product.title.split('(')[0]!.trim()
    case 'description':
      return descriptionText(product.descriptionHtml ?? product.description)
    case 'vendor':
      return product.vendor ?? ''
    case 'price': {
      const prices = product.variants.map((v) => v.priceCents)
      return prices.length ? formatMoney(Math.min(...prices), currency) : ''
    }
    case 'url':
      return `/products/${product.slug}`
    case 'image':
      return product.images[0]?.url ?? ''
  }
}

export function productFillValues(
  product: ProductFillInput,
  fills: Partial<Record<string, ProductFillSource>>,
  currency: string,
): ThemeSettings {
  return Object.fromEntries(
    Object.entries(fills).map(([id, source]) => [id, source ? fillValue(product, source, currency) : '']),
  )
}
