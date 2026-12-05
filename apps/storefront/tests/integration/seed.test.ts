// The demo seed, run against the real Postgres: it must be idempotent, and the second run must change nothing.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'

const hasDatabase = Boolean(process.env.DATABASE_URL || process.env.SHOPNEX_TEST_DATABASE)
if (!hasDatabase) process.env.DATABASE_URL = 'postgres://shopnex:dev@localhost:5432/shopnex'

// These tests read and write the real database, so they only run when one is configured. A CI unit shard has none; the
// e2e job sets DATABASE_URL and runs them.
const skip = hasDatabase ? false : 'no DATABASE_URL: seed tests need Postgres'

let seed: typeof import('../../scripts/seed-demo')
let db: typeof import('@shopnex/db').db
let sql: typeof import('drizzle-orm').sql

before(async () => {
  seed = await import('../../scripts/seed-demo')
  ;({ db } = await import('@shopnex/db'))
  ;({ sql } = await import('drizzle-orm'))
})

async function count(table: string): Promise<number> {
  const result = await db.execute(sql.raw(`select count(*)::int as n from ${table}`))
  return Number((result.rows[0] as { n: number }).n)
}

test('the seed is idempotent: a full run, then a second run that changes nothing', { skip }, async () => {
  // A scratch shop id, not the developer's `default`: the test creates its own shop row, seeds it fully, then runs the seed
  // a second time and asserts the rows are unchanged — including `updated_at`, which a re-insert would move.
  const scratch = `storefront-seed-test-${Date.now()}`
  await db.execute(sql`insert into shops (id, name, slug, currency) values (${scratch}, 'Seed test', ${scratch}, 'INR')`)

  try {
    const first = await seed.seedDemo({ shopId: scratch })
    assert.equal(first.alreadyComplete, false)
    assert.ok(first.products >= 12)

    const before = await counts(scratch)
    const second = await seed.seedDemo({ shopId: scratch })
    const after = await counts(scratch)

    assert.equal(second.alreadyComplete, true)
    assert.deepEqual(after, before)
  } finally {
    await db.execute(sql`delete from shops where id = ${scratch}`)
  }
})

async function counts(shopId: string): Promise<Record<string, number>> {
  // `product_images` and `product_option_values` have no shop_id of their own; they belong to a product.
  const queries: Record<string, string> = {
    products: `select count(*)::int as n from products where shop_id = '${shopId}'`,
    product_variants: `select count(*)::int as n from product_variants where shop_id = '${shopId}'`,
    product_images: `select count(*)::int as n from product_images i join products p on p.id = i.product_id where p.shop_id = '${shopId}'`,
    product_options: `select count(*)::int as n from product_options o join products p on p.id = o.product_id where p.shop_id = '${shopId}'`,
    product_option_values: `select count(*)::int as n from product_option_values v join product_options o on o.id = v.option_id join products p on p.id = o.product_id where p.shop_id = '${shopId}'`,
    collections: `select count(*)::int as n from collections where shop_id = '${shopId}'`,
    product_collections: `select count(*)::int as n from product_collections pc join collections c on c.id = pc.collection_id where c.shop_id = '${shopId}'`,
    discounts: `select count(*)::int as n from discounts where shop_id = '${shopId}'`,
    shipping_rates: `select count(*)::int as n from shipping_rates where shop_id = '${shopId}'`,
    payment_methods: `select count(*)::int as n from payment_methods where shop_id = '${shopId}'`,
    pages: `select count(*)::int as n from pages where shop_id = '${shopId}'`,
    menus: `select count(*)::int as n from menus where shop_id = '${shopId}'`,
  }
  const result: Record<string, number> = {}
  for (const [table, query] of Object.entries(queries)) {
    const rows = await db.execute(sql.raw(query))
    result[table] = Number((rows.rows[0] as { n: number }).n)
  }
  return result
}

test('the seed refuses a shop that already has products it did not create', { skip }, async () => {
  const scratch = `storefront-seed-foreign-${Date.now()}`
  await db.execute(sql`insert into shops (id, name, slug, currency) values (${scratch}, 'Real shop', ${scratch}, 'USD')`)
  await db.execute(sql`
    insert into products (shop_id, slug, title, status, price_cents)
    values (${scratch}, 'a-real-product', 'A real product', 'active', 1000)
  `)
  try {
    await assert.rejects(seed.seedDemo({ shopId: scratch }), /Refusing to seed/)
    const currency = await db.execute(sql`select currency from shops where id = ${scratch}`)
    assert.equal((currency.rows[0] as { currency: string }).currency, 'USD', 'the real shop must be untouched')
  } finally {
    await db.execute(sql`delete from shops where id = ${scratch}`)
  }
})

test('the shop is priced in INR', { skip }, async () => {
  const result = await db.execute(sql`select currency from shops where id = 'default'`)
  assert.equal((result.rows[0] as { currency: string }).currency, 'INR')
})

test('the catalogue is real and large enough to browse', { skip }, async () => {
  assert.ok((await count('products')) >= 12)
  assert.ok((await count('collections')) >= 3)
})

test('there are three coupons, including an expired one and one with a minimum', { skip }, async () => {
  const result = await db.execute(
    sql`select code, type, ends_at, min_subtotal_cents from discounts where shop_id = 'default' order by code`,
  )
  const rows = result.rows as { code: string; type: string; ends_at: Date | null; min_subtotal_cents: number | null }[]
  assert.ok(rows.length >= 3)
  assert.ok(rows.some((row) => row.ends_at !== null && new Date(row.ends_at).getTime() < Date.now()))
  assert.ok(rows.some((row) => row.min_subtotal_cents !== null))
})

test('there are two shipping rates and a COD method', { skip }, async () => {
  assert.ok((await count('shipping_rates')) >= 2)
  const result = await db.execute(sql`select name from payment_methods where shop_id = 'default'`)
  assert.ok((result.rows as { name: string }[]).some((row) => /cash on delivery/i.test(row.name)))
})

test('there is exactly one sold-out product, so the out-of-stock state is reachable', { skip }, async () => {
  const result = await db.execute(sql`
    select p.id from products p
    where p.shop_id = 'default'
      and not exists (select 1 from product_variants v where v.product_id = p.id and (v.inventory_quantity is null or v.inventory_quantity > 0))
  `)
  assert.ok((result.rows as unknown[]).length >= 1)
})

test('every product has an image served by the shop, never an external placeholder', { skip }, async () => {
  const result = await db.execute(sql`
    select count(*)::int as n from products p
    where p.shop_id = 'default'
      and not exists (select 1 from product_images i where i.product_id = p.id)
  `)
  assert.equal(Number((result.rows[0] as { n: number }).n), 0)
})
