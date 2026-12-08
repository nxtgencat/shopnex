import { getRouteApi } from '@tanstack/react-router'
import { CatalogPage } from '@/features/catalog/components/catalog-page'

const route = getRouteApi('/shop')

export function ShopRoute() {
  const { shop, products, nextCursor, categories } = route.useLoaderData()
  const search = route.useSearch()
  return (
    <CatalogPage
      title="Shop"
      language={shop?.languageCode || 'en'}
      products={products}
      nextCursor={nextCursor}
      search={search}
      basePath="/shop"
      categories={categories}
      totalCount={products.length}
    />
  )
}
