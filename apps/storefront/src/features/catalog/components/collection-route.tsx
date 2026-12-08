import { getRouteApi } from '@tanstack/react-router'
import { CatalogPage } from '@/features/catalog/components/catalog-page'
import { accentFor } from '@/lib/domain/tone'

const route = getRouteApi('/collections/$handle')

export function CollectionRoute() {
  const { shop, collection, products, nextCursor } = route.useLoaderData()
  const search = route.useSearch()
  return (
    <CatalogPage
      title={collection.title}
      description={collection.description}
      accent={accentFor(collection)}
      language={shop?.languageCode || 'en'}
      products={products}
      nextCursor={nextCursor}
      search={search}
      basePath={`/collections/${collection.handle}`}
    />
  )
}
