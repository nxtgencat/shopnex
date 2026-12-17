// Run from modules/api with the same storage and database environment as the API.
import { fileURLToPath } from 'node:url'
import { readFile } from 'node:fs/promises'
import { and, eq } from 'drizzle-orm'
import { products, collections } from '@shopnex/catalog/schema'
import { db, prepareDatabase } from '@shopnex/db'
import { DEFAULT_SHOP_ID, getShopById } from '@shopnex/tenancy'
import { productService, collectionService } from '@shopnex/catalog'
import { pageService } from '@shopnex/content'
import { fileService } from '@shopnex/files'

type Product = {
  name: string
  handle: string
  colour: string
  category: number
  price: number
  description: string
  image: string
  alternate?: string
  options?: string[]
  extra?: number[]
}
const data: { collections: { title: string; cover: string }[]; products: Product[]; pages: Record<string, string> } =
  JSON.parse(await readFile(new URL('./forma.json', import.meta.url), 'utf8'))
const shopId = process.argv[2] || DEFAULT_SHOP_ID
async function seed() {
  // Local uploads must land where the admin API serves them, even when run from modules/api.
  process.env.FILES_DIR ??= fileURLToPath(new URL('../../../apps/admin-ui/.data/files/', import.meta.url))
  await prepareDatabase()
  const shop = await getShopById(shopId)
  if (!shop || shop.currency !== 'INR')
    throw Error('Choose a configured INR shop. The seed never changes the shop currency.')
  const pages = await pageService.list(shopId, db)
  for (const slug of Object.keys(data.pages))
    if (pages.some((p) => p.handle === slug)) throw Error('Page already exists: ' + slug)
  for (const p of data.products)
    if (await productService.getBySlug(shopId, p.handle, db)) throw Error('Product already exists: ' + p.handle)
  for (const c of data.collections)
    if (await collectionService.getBySlug(shopId, c.title.toLowerCase(), db))
      throw Error('Collection already exists: ' + c.title)
  const images = new Map<string, string>()
  const uploaded: string[] = []
  try {
    for (const p of data.products)
      for (const key of [p.image, p.alternate]) {
        if (!key || images.has(key)) continue
        const bytes = await readFile(
          new URL('../../../templates/storefront/themes/forma/assets/' + key + '.webp', import.meta.url),
        )
        const file = await fileService.upload(
          shopId,
          new File([new Uint8Array(bytes)], key + '.webp', { type: 'image/webp' }),
          { alt: p.name },
          db,
        )
        uploaded.push(file.id)
        images.set(key, file.url)
      }
    await db.transaction(async (tx) => {
      // One PostgreSQL transaction shares a timestamp. Give the sample rows a stable display order.
      const start = Date.now() - data.products.length * 1000
      const groups: string[] = []
      for (const [i, c] of data.collections.entries()) {
        const group = await collectionService.create(shopId, { title: c.title, imageUrl: images.get(c.cover) }, tx)
        await tx
          .update(collections)
          .set({ createdAt: new Date(start + i * 1000) })
          .where(and(eq(collections.shopId, shopId), eq(collections.id, group.id)))
        groups.push(group.id)
      }
      for (const [i, p] of data.products.entries()) {
        const product = await productService.create(
          shopId,
          {
            title: p.name,
            slug: p.handle,
            description: p.description,
            productType: p.colour,
            images: [p.image, p.alternate].flatMap((k) => (k ? [{ url: images.get(k)!, alt: p.name }] : [])),
            ...(p.options
              ? {
                  options: [{ name: 'Option', values: p.options }],
                  variants: p.options.map((v, i) => ({
                    options: { Option: v },
                    priceCents: 100 * (p.price + (p.extra?.[i] ?? 0)),
                  })),
                }
              : { priceCents: 100 * p.price }),
          },
          tx,
        )
        await tx
          .update(products)
          .set({ createdAt: new Date(start + (data.products.length - i) * 1000) })
          .where(and(eq(products.shopId, shopId), eq(products.id, product.id)))
        await collectionService.addProduct(shopId, groups[p.category - 1]!, product.id, tx)
      }
      for (const [handle, title] of Object.entries(data.pages))
        await pageService.create(shopId, { title, handle, published: true }, tx)
    })
  } catch (error) {
    for (const id of uploaded) await fileService.remove(shopId, id, db).catch(console.error)
    throw error
  }
  console.log('Forma catalog and pages added to', shopId)
}
try {
  await seed()
} finally {
  if ('close' in db.$client && typeof db.$client.close === 'function') await db.$client.close()
  else await db.$client.end()
}
