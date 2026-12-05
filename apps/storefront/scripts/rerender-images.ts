// Re-renders the demo catalogue's images in place. The seed itself only writes an image when it creates a product, so this
// is how a change to the renderer reaches an already-seeded shop: same filenames, same rows, new bytes.
//
//   pnpm --filter @shopnex/storefront-app exec tsx --env-file-if-exists=../../.env scripts/rerender-images.ts
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { sql } from 'drizzle-orm'
import { renderProductPng } from './product-image'

const { db } = await import('@shopnex/db')
const FILES_DIR = path.resolve(
  process.env.FILES_DIR ?? path.join(import.meta.dirname, '..', '..', '..', '.data', 'files'),
)

const rows = (
  await db.execute(sql`
    select p.slug, p.custom_fields->>'accent' as accent, i.url
    from products p
    join product_images i on i.product_id = p.id
    where p.shop_id = 'default' and 'demo' = any(p.tags)
  `)
).rows as { slug: string; accent: string | null; url: string }[]

const shapes = ['ripple-vase', 'bud-vase', 'lotus-diya', 'aarti-lamp', 'temple-kalash', 'chibi-ronin', 'neko-guardian', 'trefoil-knot', 'stack-tray', 'incense-holder', 'moon-figure', 'wave-bowl']

for (const row of rows) {
  const file = row.url.split('/').pop()
  if (!file) continue
  const accent = row.accent ?? '#a3203a'
  const shape = Math.max(0, shapes.indexOf(row.slug)) % 5
  await writeFile(path.join(FILES_DIR, 'default', file), renderProductPng({ accent, shape }))
  console.log('rendered', file)
}

process.exit(0)
