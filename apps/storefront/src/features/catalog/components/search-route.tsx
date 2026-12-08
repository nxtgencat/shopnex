import { getRouteApi } from '@tanstack/react-router'
import { CatalogPage } from '@/features/catalog/components/catalog-page'

const route = getRouteApi('/search')

export function SearchRoute() {
  const { shop, products, nextCursor } = route.useLoaderData()
  const search = route.useSearch()
  return (
    <CatalogPage
      title={search.q ? `Search: ${search.q}` : 'Search'}
      language={shop?.languageCode || 'en'}
      products={products}
      nextCursor={nextCursor}
      search={search}
      basePath="/search"
    />
  )
}
