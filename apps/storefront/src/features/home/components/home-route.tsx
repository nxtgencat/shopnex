import { getRouteApi } from '@tanstack/react-router'
import { Home } from '@/features/home/components/home'

const route = getRouteApi('/')

export function HomeRoute() {
  const { shop, products, cards, page, extras } = route.useLoaderData()
  const brand = shop ?? { name: 'Shop', currencyCode: 'USD', languageCode: 'en' }
  return <Home shop={brand} products={products} collections={cards} page={page} extras={extras} />
}
