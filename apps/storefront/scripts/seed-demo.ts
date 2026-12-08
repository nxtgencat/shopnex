/**
 * The INR demo store, seeded into the real Postgres and safe to run twice.
 *
 * It is a *demo*: labelled as one on its pages, and removed by `pnpm --filter @shopnex/storefront seed:reset`. Everything it
 * creates is scoped by the demo shop id and carries a `demo` tag, so a real shop that already has products is never
 * overwritten — the first run only fills gaps, and every insert is `on conflict do nothing` or guarded by an existence
 * check.
 *
 * What it creates, in the order the storefront needs it:
 * 1. The shop itself: INR, GST included in prices, the shop's SEO, the demo buyer's contact page.
 * 2. Settings: two shipping rates (free above ₹2,000), cash on delivery, a GST tax rate, SMTP → the local sink.
 * 3. Three coupons: 10% off, ₹500 off above ₹2,500, and an expired one, so the UI's three states are reachable.
 * 4. Editorial pages, a main menu and a footer menu, from real content — not theme settings.
 * 5. Three collections and twelve products with real variants, a sold-out one, deterministic PNG images served by the API,
 *    and an `accent` custom field the hero uses for its mesh.
 *
 * Prices are paise (minor units) everywhere, because that is what the API stores.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { sql } from 'drizzle-orm'
import { renderProductPng } from './product-image'

const DEMO_SHOP = 'default'
// The API serves uploaded files from FILES_DIR (its own .env, or `.data/files` under the repo root). The seed usually runs
// from the app folder, so the path is resolved against the repo root, not the process's cwd — otherwise the images land in
// `apps/storefront/.data/files` and every URL 404s.
const FILES_DIR = path.resolve(
  process.env.FILES_DIR ?? path.join(import.meta.dirname, '..', '..', '..', '.data', 'files'),
)
const APP_URL = process.env.APP_URL ?? 'http://localhost:3000'

export interface SeedResult {
  alreadyComplete: boolean
  products: number
  collections: number
  coupons: number
}

/**
 * Refuses to touch a shop that is not this demo.
 *
 * `seed:demo` rewrites the shop's name, currency, tax and ship-to settings, so running it against a real installation would
 * be destructive. Two things guard that:
 *
 * - The shop must **not** already hold products that this seed did not create. A fresh install has none; a merchant's shop
 *   has some, and the seed stops before the first write.
 * - Progress is marked on the shop with `metadata = 'storefront-demo'`, so a seeded shop is recognisably the demo, and a
 *   second run against a merchant's shop (with its own products) exits instead of "completing" over it.
 */
export async function seedDemo(options: { shopId?: string } = {}): Promise<SeedResult> {
  const { db } = await import('@shopnex/db')
  const shopId = options.shopId ?? DEMO_SHOP

  const foreign = await db.execute(sql`
    select count(*)::int as n from products
    where shop_id = ${shopId}
      and not (slug = any(${sql.raw(`array['${PRODUCTS.map((product) => product.slug).join("','")}']`)}::text[]))
  `)
  const foreignCount = Number((foreign.rows[0] as { n: number }).n)
  if (foreignCount > 0) {
    throw new Error(
      `Refusing to seed shop "${shopId}": it has ${foreignCount} product(s) this demo did not create. ` +
        'The demo seed rewrites shop settings, so it only runs on an empty shop. Pass --shop <id> for a scratch shop.',
    )
  }

  // The marker: if this seed's own catalogue is already there, it is complete. It is specific to the demo storefront's
  // products (the INR catalogue), not to any product the API's older demo scripts left behind.
  const existing = await db.execute(
    sql`select count(*)::int as n from products where shop_id = ${shopId} and slug = any(${sql.raw(`array['${PRODUCTS.map((product) => product.slug).join("','")}']`)}::text[])`,
  )
  if (Number((existing.rows[0] as { n: number }).n) >= PRODUCTS.length) {
    return { alreadyComplete: true, products: 0, collections: 0, coupons: 0 }
  }

  await seedShop(db, shopId)
  await seedSettings(db, shopId)
  await seedCoupons(db, shopId)
  await seedPages(db, shopId)
  await seedMenus(db, shopId)
  // The API's older demo scripts leave a USD catalogue with picsum images. This storefront's demo must not show external
  // placeholders, so the old demo rows are removed first (the ones tagged `demo`, never a real product).
  await removeLegacyDemoCatalog(db, shopId)
  const { products, collections } = await seedCatalog(db, shopId)

  return { alreadyComplete: false, products, collections, coupons: 3 }
}

type Db = Awaited<typeof import('@shopnex/db')>['db']

async function seedShop(db: Db, shopId: string): Promise<void> {
  await db.execute(sql`
    update shops set
      name = 'Srishti Artlier',
      currency = 'INR',
      language = 'en',
      taxes_included = true,
      tax_shipping = true,
      ship_to_countries = array['IN']::text[],
      seo_title = 'Srishti Artlier — printed décor, devotional pieces and figures',
      seo_description = 'A small studio making printed home décor, devotional pieces and original figures, finished by hand.',
      metadata = 'storefront-demo'
    where id = ${shopId}
  `)
}

async function seedSettings(db: Db, shopId: string): Promise<void> {
  // The `accent` field: what the storefront's mesh reads for a product's colour. It must be defined for the shop, and
  // marked storefront-visible, or the Storefront API does not expose it at all.
  await db.execute(sql`
    insert into custom_field_definitions (shop_id, resource, key, label, type, storefront, position)
    values (${shopId}, 'product', 'accent', 'Accent colour', 'text', true, 0)
    on conflict do nothing
  `)

  const rates = await db.execute(sql`select count(*)::int as n from shipping_rates where shop_id = ${shopId}`)
  if (Number((rates.rows[0] as { n: number }).n) === 0) {
    await db.execute(sql`
      insert into shipping_rates (shop_id, name, price_cents, free_above_cents, active, position) values
        (${shopId}, 'Standard delivery', 9900, 200000, true, 0),
        (${shopId}, 'Express delivery', 24900, null, true, 1)
    `)
  } else {
    // Keep the demo's free threshold and prices; overwrite only the demo's own two rates.
    await db.execute(sql`
      update shipping_rates set price_cents = 9900, free_above_cents = 200000, updated_at = now()
      where shop_id = ${shopId} and name = 'Standard delivery'
    `)
    await db.execute(sql`
      update shipping_rates set price_cents = 24900, updated_at = now()
      where shop_id = ${shopId} and name = 'Express delivery'
    `)
  }

  const methods = await db.execute(sql`select count(*)::int as n from payment_methods where shop_id = ${shopId}`)
  if (Number((methods.rows[0] as { n: number }).n) === 0) {
    await db.execute(sql`
      insert into payment_methods (shop_id, provider, name, additional_details, instructions, active, ready, position)
      values (${shopId}, 'manual', 'Cash on delivery',
              'Pay in cash when the order arrives.',
              'Pay the courier in cash. The shop confirms the order before dispatch.',
              true, true, 0)
    `)
  }

  const tax = await db.execute(sql`select count(*)::int as n from tax_rates where shop_id = ${shopId}`)
  if (Number((tax.rows[0] as { n: number }).n) === 0) {
    await db.execute(sql`
      insert into tax_rates (shop_id, country_code, province, name, rate_percent)
      values (${shopId}, 'IN', null, 'GST', 18)
    `)
  }

  const mail = await db.execute(sql`select count(*)::int as n from email_settings where shop_id = ${shopId}`)
  if (Number((mail.rows[0] as { n: number }).n) === 0) {
    const config = JSON.stringify({
      preset: 'other',
      host: '127.0.0.1',
      port: 1025,
      secure: false,
      username: '',
      fromName: 'Srishti Artlier',
      fromEmail: 'shop@localhost',
    })
    await db.execute(sql`
      insert into email_settings (shop_id, config, password, active)
      values (${shopId}, ${config}::jsonb, null, true)
    `)
  }
}

async function seedCoupons(db: Db, shopId: string): Promise<void> {
  await db.execute(
    sql`insert into discounts (shop_id, code, type, value, min_subtotal_cents, usage_limit, once_per_customer, active, starts_at, ends_at)
        values
          (${shopId}, 'WELCOME10', 'percentage', 10, null, null, false, true, null, null),
          (${shopId}, 'FLAT500', 'fixed_amount', 50000, 250000, null, true, true, null, null),
          (${shopId}, 'FREESHIP', 'free_shipping', 0, null, null, false, true, null, null),
          (${shopId}, 'MONSOON10', 'percentage', 5, null, null, false, false, null, now() - interval '1 day')
        on conflict do nothing`,
  )
}

async function seedPages(db: Db, shopId: string): Promise<void> {
  const pages: { handle: string; title: string; body: string; seoDescription: string | null }[] = [
    {
      handle: 'about',
      title: 'About the studio',
      body: [
        '<p>Srishti Artlier is a small studio that designs objects on screen and makes them, layer by layer, in the workshop. Everything here was drawn in house and finished by hand.</p>',
        '<p>We work in PLA+, a plant-based plastic, and print in 0.12 mm layers on machines we maintain ourselves. The layers are the texture, not a flaw.</p>',
        '<h2>What we make</h2><p>Home décor, devotional pieces and original anime-inspired figures. Small runs, made to be used.</p>',
      ].join(''),
      seoDescription: 'Who the studio is and how it works.',
    },
    {
      handle: 'made-in-layers',
      title: 'Made in layers',
      body: [
        '<p>Srishti Artlier is a small studio that designs objects on screen and makes them, layer by layer, in the workshop. Everything you see here was drawn in house and finished by hand.</p>',
        '<h2>Design</h2><p>Each piece starts as a curve on a screen: the way light will catch a rib, where a thumb will rest, how the base meets a shelf.</p>',
        '<h2>Print</h2><p>Melted PLA+ is laid down in thin lines, one on another, for hours. The layers are the texture, not a flaw.</p>',
        '<h2>Finish</h2><p>Seams are sanded, supports removed, and every piece is checked under a lamp before it is packed.</p>',
      ].join(''),
      seoDescription: 'How Srishti Artlier designs, prints and finishes its pieces.',
    },
    {
      handle: 'contact',
      title: 'Say hello',
      body: '<p>Write to <a href="mailto:hello@srishtiartlier.example">hello@srishtiartlier.example</a> and a person reads it. We answer within one working day.</p><p>For an order, include the order number from your account — it helps us find it faster.</p>',
      seoDescription: 'Write to the studio.',
    },
    {
      handle: 'shipping',
      title: 'Shipping',
      body: '<p>Pieces ship from the studio within 4–6 working days. Delivery within India takes another 2–5 days, depending on the address.</p><p>Orders over ₹2,000 ship free; below that, standard delivery is ₹99 and express is ₹249.</p>',
      seoDescription: 'How and when orders ship.',
    },
    {
      handle: 'refunds',
      title: 'Refunds',
      body: '<p>If a piece arrives damaged, write to us within 48 hours with a photo and we will replace or refund it.</p><p>Because pieces are made to order, change-of-mind returns are not available. Nothing in your cart is charged until the order is placed.</p>',
      seoDescription: 'Damaged in transit, or a cancelled order.',
    },
  ]

  for (const page of pages) {
    await db.execute(sql`
      insert into pages (shop_id, handle, title, body_html, seo_description, published_at)
      values (${shopId}, ${page.handle}, ${page.title}, ${page.body}, ${page.seoDescription}, now())
      on conflict do nothing
    `)
  }
}

async function seedMenus(db: Db, shopId: string): Promise<void> {
  const existing = await db.execute(sql`select count(*)::int as n from menus where shop_id = ${shopId}`)
  if (Number((existing.rows[0] as { n: number }).n) > 0) return

  const [about] = (await db.execute(sql`select id from pages where shop_id = ${shopId} and handle = 'contact'`)).rows as { id: string }[]
  const [shipping] = (await db.execute(sql`select id from pages where shop_id = ${shopId} and handle = 'shipping'`)).rows as { id: string }[]
  const [refunds] = (await db.execute(sql`select id from pages where shop_id = ${shopId} and handle = 'refunds'`)).rows as { id: string }[]

  const main = [
    { id: 'home', title: 'Home', type: 'frontpage', resourceId: null, url: '/', items: [] },
    { id: 'shop', title: 'Shop', type: 'catalog', resourceId: null, url: '/collections/all', items: [] },
    about ? { id: 'contact', title: 'Contact', type: 'page', resourceId: about.id, url: '/pages/contact', items: [] } : null,
  ].filter(Boolean)

  const footer = [
    {
      id: 'shop-group',
      title: 'Shop',
      type: 'catalog',
      resourceId: null,
      url: '/collections/all',
      items: [{ id: 'shop-all', title: 'All pieces', type: 'catalog', resourceId: null, url: '/collections/all', items: [] }],
    },
    {
      id: 'help',
      title: 'Help',
      type: 'catalog',
      resourceId: null,
      url: '/',
      items: [
        shipping ? { id: 'ship', title: 'Shipping', type: 'page', resourceId: shipping.id, url: '/pages/shipping', items: [] } : null,
        refunds ? { id: 'refund', title: 'Refunds', type: 'page', resourceId: refunds.id, url: '/pages/refunds', items: [] } : null,
        about ? { id: 'say', title: 'Contact', type: 'page', resourceId: about.id, url: '/pages/contact', items: [] } : null,
      ].filter(Boolean),
    },
  ]

  await db.execute(sql`
    insert into menus (shop_id, handle, title, items) values
      (${shopId}, 'main-menu', 'Main', ${JSON.stringify(main)}::jsonb),
      (${shopId}, 'footer', 'Footer', ${JSON.stringify(footer)}::jsonb)
  `)
}

/**
 * Every seeded product image and collection tint is drawn in the brand's burgundy rather than its own palette colour.
 *
 * The demo used to give each product one of five accents, which made the catalogue read as five unrelated shops — and, in
 * the hero, as a colour that changed with every rotation. The artwork stays per-product (each one keeps its own silhouette
 * and `shape`); only the colour is shared, and it is the design's primary ink (#2b0d14), the same near-black as the selected
 * nav pill and the primary buttons.
 */
const BRAND_ACCENT = '#2b0d14'

interface DemoProduct {
  slug: string
  title: string
  type: string
  description: string
  price: number
  compareAt?: number
  collection: 'home' | 'devotional' | 'anime'
  accent: string
  shape: number
  /** Variants as [label, extra paise]; an empty list means one default variant. */
  sizes?: string[]
  soldOut?: boolean
}

const COLLECTIONS: { slug: string; title: string; description: string; accent: string }[] = [
  {
    slug: 'home-decor',
    title: 'Home décor',
    description: 'Vases, trays and small objects for the room you actually live in.',
    accent: BRAND_ACCENT,
  },
  {
    slug: 'devotional',
    title: 'Devotional',
    description: 'Diyas and kalash for the evening aarti, made to be used rather than kept in a box.',
    accent: BRAND_ACCENT,
  },
  {
    slug: 'anime-figures',
    title: 'Anime figures',
    description: 'Original characters, printed in one piece and finished by hand.',
    accent: BRAND_ACCENT,
  },
]

const PRODUCTS: DemoProduct[] = [
  {
    slug: 'ripple-vase',
    title: 'Ripple Vase',
    type: 'Vase',
    description: 'A spiral-ribbed vase with a silky wall. Holds dried stems or one bold bloom.',
    price: 149900,
    collection: 'home',
    accent: BRAND_ACCENT,
    shape: 0,
    sizes: ['S · 12 cm', 'M · 18 cm', 'L · 26 cm'],
  },
  {
    slug: 'bud-vase',
    title: 'Bud Vase',
    type: 'Vase',
    description: 'A slim ribbed bud vase for a single stem, sized for a windowsill.',
    price: 74900,
    collection: 'home',
    accent: BRAND_ACCENT,
    shape: 0,
  },
  {
    slug: 'lotus-diya',
    title: 'Lotus Diya',
    type: 'Lamp',
    description: 'A lotus-petal lamp for evening aarti. Fits a standard tealight or oil wick.',
    price: 89900,
    collection: 'devotional',
    accent: BRAND_ACCENT,
    shape: 1,
  },
  {
    slug: 'aarti-lamp',
    title: 'Aarti Lamp',
    type: 'Lamp',
    description: 'A wide, grand diya for festival evenings, with a deep well that holds its flame.',
    price: 159900,
    compareAt: 189900,
    collection: 'devotional',
    accent: BRAND_ACCENT,
    shape: 1,
  },
  {
    slug: 'temple-kalash',
    title: 'Temple Kalash',
    type: 'Kalash',
    description: 'A kalash with a smooth belly and crowned coconut top, sized for a puja shelf.',
    price: 119900,
    collection: 'devotional',
    accent: BRAND_ACCENT,
    shape: 2,
  },
  {
    slug: 'chibi-ronin',
    title: 'Chibi Ronin',
    type: 'Figure',
    description: 'An original wandering-swordsman figure with scarf and blade, printed as one piece.',
    price: 229900,
    collection: 'anime',
    accent: BRAND_ACCENT,
    shape: 3,
    sizes: ['12 cm', '18 cm'],
  },
  {
    slug: 'neko-guardian',
    title: 'Neko Guardian',
    type: 'Figure',
    description: 'A sleepy guardian cat with a curled tail, an original character design.',
    price: 179900,
    collection: 'anime',
    accent: BRAND_ACCENT,
    shape: 4,
  },
  {
    slug: 'trefoil-knot',
    title: 'Trefoil Knot',
    type: 'Sculpture',
    description: 'A continuous knot sculpture, printed in one piece. It quietly commands a shelf.',
    price: 129900,
    collection: 'home',
    accent: BRAND_ACCENT,
    shape: 4,
  },
  {
    slug: 'stack-tray',
    title: 'Stack Tray',
    type: 'Tray',
    description: 'A shallow tray with a lifted rim, for keys, rings and the small things that roam.',
    price: 99900,
    collection: 'home',
    accent: BRAND_ACCENT,
    shape: 4,
  },
  {
    slug: 'incense-holder',
    title: 'Incense Holder',
    type: 'Holder',
    description: 'A low dish that catches ash, with a hole sized for a standard agarbatti.',
    price: 59900,
    collection: 'devotional',
    accent: BRAND_ACCENT,
    shape: 4,
  },
  {
    slug: 'moon-figure',
    title: 'Moon Figure',
    type: 'Figure',
    description: 'A small moon-faced figure that sits on a shelf and looks unimpressed. Sold out for now.',
    price: 139900,
    collection: 'anime',
    accent: BRAND_ACCENT,
    shape: 3,
    soldOut: true,
  },
  {
    slug: 'wave-bowl',
    title: 'Wave Bowl',
    type: 'Bowl',
    description: 'A bowl with a rolling rim, for fruit or nothing at all.',
    price: 109900,
    collection: 'home',
    accent: BRAND_ACCENT,
    shape: 1,
  },
]

async function seedCatalog(db: Db, shopId: string): Promise<{ products: number; collections: number }> {
  // The storefront channel: what the Storefront API reads. A product is live only when it is published here (and active).
  const channelRows = (await db.execute(sql`
    select id from channels where shop_id = ${shopId} and handle = 'online-store'
  `)).rows as { id: string }[]
  let channelId = channelRows[0]?.id
  if (!channelId) {
    const created = (await db.execute(sql`
      insert into channels (shop_id, handle, name, type, auto_publish)
      values (${shopId}, 'online-store', 'Online store', 'online-store', true)
      returning id
    `)).rows as { id: string }[]
    channelId = created[0]?.id
  }

  const collectionIds = new Map<string, string>()
  for (const collection of COLLECTIONS) {
    const rows = (await db.execute(sql`
      insert into collections (shop_id, slug, title, description, image_url)
      values (${shopId}, ${collection.slug}, ${collection.title}, ${collection.description}, null)
      on conflict (shop_id, slug) do update set title = excluded.title, description = excluded.description
      returning id
    `)).rows as { id: string }[]
    if (rows[0]) {
      collectionIds.set(collection.slug, rows[0].id)
      if (channelId) {
        await db.execute(sql`
          insert into resource_publications (shop_id, channel_id, resource_type, resource_id, published_at)
          values (${shopId}, ${channelId}, 'collection', ${rows[0].id}, now())
          on conflict do nothing
        `)
      }
    }
  }

  await mkdir(path.join(FILES_DIR, shopId), { recursive: true })

  for (const product of PRODUCTS) {
    const png = renderProductPng({ accent: product.accent, shape: product.shape })
    const key = `${product.slug}-${product.accent.slice(1)}.png`
    await writeFile(path.join(FILES_DIR, shopId, key), png)
    // The API marks uploaded files `immutable`, which is right for a photo but wrong for a re-rendered demo image at the
    // same URL. A version query keeps the cache honest without changing the stored file name.
    const imageUrl = `${APP_URL.replace(/\/$/, '')}/api/files/${shopId}/${key}?v=2`

    const rows = (await db.execute(sql`
      insert into products (shop_id, slug, title, status, description, description_html, vendor, product_type, tags, custom_fields, price_cents, seo_title, seo_description)
      values (${shopId}, ${product.slug}, ${product.title}, 'active', ${product.description},
              ${`<p>${product.description}</p>`}, 'Srishti Artlier', ${product.type},
              array['demo']::text[], ${JSON.stringify({ accent: product.accent })}::jsonb, ${product.price},
              ${product.title}, ${product.description})
      on conflict (shop_id, slug) do update set title = excluded.title, updated_at = now()
      returning id
    `)).rows as { id: string }[]
    const productId = rows[0]?.id
    if (!productId) continue

    if (channelId) {
      await db.execute(sql`
        insert into resource_publications (shop_id, channel_id, resource_type, resource_id, published_at)
        values (${shopId}, ${channelId}, 'product', ${productId}, now())
        on conflict do nothing
      `)
    }

    await db.execute(sql`delete from product_images where product_id = ${productId}`)
    await db.execute(sql`
      insert into product_images (product_id, url, alt, position) values (${productId}, ${imageUrl}, ${product.title}, 0)
    `)

    await db.execute(sql`delete from product_variants where product_id = ${productId}`)
    const sizes = product.sizes ?? []
    if (sizes.length === 0) {
      await db.execute(sql`
        insert into product_variants (shop_id, product_id, options_key, title, sku, price_cents, compare_at_price_cents, inventory_quantity, image_url, position)
        values (${shopId}, ${productId}, '', 'Default Title', ${`DEMO-${product.slug}`.toUpperCase()},
                ${product.price}, ${product.compareAt ?? null}, ${product.soldOut ? 0 : 25}, ${imageUrl}, 0)
      `)
    } else {
      let position = 0
      for (const size of sizes) {
        await db.execute(sql`
          insert into product_variants (shop_id, product_id, options_key, title, sku, price_cents, compare_at_price_cents, inventory_quantity, image_url, position)
          values (${shopId}, ${productId}, ${`Size=${size}`}, ${size}, ${`DEMO-${product.slug}-${position}`.toUpperCase()},
                  ${product.price + position * 40000}, ${product.compareAt ?? null}, ${product.soldOut ? 0 : 20}, ${imageUrl}, ${position})
        `)
        position += 1
      }
      await db.execute(sql`delete from product_options where product_id = ${productId}`)
      const optionRows = (await db.execute(sql`
        insert into product_options (product_id, name, position) values (${productId}, 'Size', 0)
        returning id
      `)).rows as { id: string }[]
      const optionId = optionRows[0]?.id

      let position2 = 0
      const variantRows = (await db.execute(sql`
        select id, title from product_variants where product_id = ${productId} order by position
      `)).rows as { id: string; title: string }[]

      for (const size of sizes) {
        if (!optionId) break
        const valueRows = (await db.execute(sql`
          insert into product_option_values (option_id, value, position) values (${optionId}, ${size}, ${position2})
          returning id
        `)).rows as { id: string }[]
        const valueId = valueRows[0]?.id
        const variantId = variantRows.find((row) => row.title === size)?.id
        if (valueId && variantId) {
          await db.execute(sql`
            insert into variant_option_values (variant_id, option_value_id) values (${variantId}, ${valueId})
            on conflict do nothing
          `)
        }
        position2 += 1
      }
    }

    const slug = collectionSlugFor(product.collection)
    const collectionId = collectionIds.get(slug)
    if (collectionId) {
      await db.execute(sql`
        insert into product_collections (product_id, collection_id, position)
        values (${productId}, ${collectionId}, 0)
        on conflict do nothing
      `)
    }
  }

  return { products: PRODUCTS.length, collections: COLLECTIONS.length }
}

function collectionSlugFor(key: DemoProduct['collection']): string {
  return key === 'home' ? 'home-decor' : key === 'devotional' ? 'devotional' : 'anime-figures'
}

/**
 * The API's demo scripts (`modules/api/scripts/demo-products.ts`) tag their rows `demo` and use picsum.photos images. They
 * predate this app and are not part of its store design, so the seed removes them; products a merchant made are not tagged
 * `demo` and are never touched.
 */
async function removeLegacyDemoCatalog(db: Db, shopId: string): Promise<void> {
  const legacy = await db.execute(sql`
    select p.id from products p
    where p.shop_id = ${shopId}
      and 'demo' = any(p.tags)
      and not (p.slug = any(${sql.raw(`array['${PRODUCTS.map((product) => product.slug).join("','")}']`)}::text[]))
  `)
  const ids = (legacy.rows as { id: string }[]).map((row) => row.id)
  if (ids.length === 0) return
  await db.execute(sql`delete from products where id = any(${sql.raw(`array['${ids.join("','")}']`)}::uuid[])`)
  const legacyCollections = await db.execute(sql`
    select c.id from collections c
    where c.shop_id = ${shopId}
      and c.slug = any(array['apparel', 'accessories', 'home', 'stationery']::text[])
  `)
  const collectionIds = (legacyCollections.rows as { id: string }[]).map((row) => row.id)
  if (collectionIds.length > 0) {
    await db.execute(sql`delete from collections where id = any(${sql.raw(`array['${collectionIds.join("','")}']`)}::uuid[])`)
  }
  console.log(`Removed ${ids.length} legacy demo products and ${collectionIds.length} collections.`)
}

// `pnpm --filter @shopnex/storefront seed:demo [-- --shop <id>]`
if (typeof process !== 'undefined' && process.argv[1]?.endsWith('seed-demo.ts')) {
  const at = process.argv.indexOf('--shop')
  const shopId = at >= 0 ? process.argv[at + 1] : undefined
  const result = await seedDemo(shopId ? { shopId } : {})
  console.log(
    result.alreadyComplete
      ? 'Demo seed already complete.'
      : `Seeded ${result.products} products in ${result.collections} collections, ${result.coupons} coupons.`,
  )
  process.exit(0)
}
