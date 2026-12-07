// Rename the default shop to Srishti Artlier, and its SEO fields with it. This is data, not code: the storefront reads
// `shop.name` everywhere, so this one row renames the nav, footer, curtain and page titles together.
import { PGlite } from '@electric-sql/pglite'

const root = 'C:/Users/thesu/Space/Dev/shopnex-up'
const db = new PGlite(`${root}/.data/pglite`)

const before = await db.query('select id, name, seo_title from shops')
console.log('before:', JSON.stringify(before.rows))

await db.query(
  `update shops set name = $1, seo_title = $2, seo_description = $3 where id = $4`,
  [
    'Srishti Artlier',
    'Srishti Artlier — printed décor, devotional pieces and figures',
    'A small studio making printed home décor, devotional pieces and original figures, finished by hand.',
    'default',
  ],
)

const after = await db.query('select id, name, seo_title from shops')
console.log('after:', JSON.stringify(after.rows))
await db.close()
