import type { Product, Shop } from '@shopnex/storefront-sdk'
import { majorUnits } from '@/lib/seo/head'

/**
 * `schema.org/Product` and `BreadcrumbList`, the two that make a product eligible for a rich result.
 *
 * `offers.price` is a decimal string in majors, as schema.org requires, and `availability` is the `InStock`/`OutOfStock`
 * vocabulary — never a claim about payment. `image` is omitted entirely when the product has none, because
 * `"image": ""` is invalid and search engines drop the whole item for it.
 */
export interface ProductStructuredData {
  '@context': 'https://schema.org'
  '@type': 'Product'
  name: string
  description: string
  sku?: string
  image?: string
  brand: { '@type': 'Brand'; name: string }
  offers: {
    '@type': 'Offer'
    price: string
    priceCurrency: string
    availability: string
    url: string
  }
}

export function productJsonLd(
  product: Pick<Product, 'title' | 'description' | 'featuredImage' | 'priceRange' | 'availableForSale' | 'vendor'>,
  shop: Pick<Shop, 'name'>,
  url: string,
): ProductStructuredData {
  const price = product.priceRange.minVariantPrice
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description,
    ...(product.featuredImage?.url ? { image: product.featuredImage.url } : {}),
    brand: { '@type': 'Brand', name: product.vendor || shop.name },
    offers: {
      '@type': 'Offer',
      price: majorUnits(price.amountMinor, price.currencyCode).toFixed(2),
      priceCurrency: price.currencyCode,
      availability: product.availableForSale ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url,
    },
  }
}

export interface BreadcrumbList {
  '@context': 'https://schema.org'
  '@type': 'BreadcrumbList'
  itemListElement: { '@type': 'ListItem'; position: number; name: string; item: string }[]
}

productJsonLd.crumbs = function crumbs(
  product: Pick<Product, 'title' | 'handle'>,
  _shop: Pick<Shop, 'name'>,
  url: string,
): BreadcrumbList {
  const origin = new URL(url).origin
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: 'Shop', item: `${origin}/shop` },
      { '@type': 'ListItem', position: 3, name: product.title, item: url },
    ],
  }
}

/** Serialise structured data for a `<script type="application/ld+json">` tag, escaped so it cannot close the tag. */
export function jsonLdScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}
