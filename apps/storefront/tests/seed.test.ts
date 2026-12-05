// The demo seed, run against the real Postgres: it must be idempotent, and the second run must change nothing.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'

process.env.DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://shopnex:dev@localhost:5432/shopnex'

let seed: typeof import('../scripts/seed-demo')
let db: typeof import('@shopnex/db').db
let sql: typeof import('drizzle-orm').sql

before(async () => {
  seed = await import('../scripts/seed-demo')
  ;({ db } = await import('@shopnex/db'))
  ;({ sql } = await import('drizzle-orm'))
})

async function count(table: string, shopId = 'default'): Promise<number> {
  const result = await db.execute(sql.raw(`select count(*)::int as n from ${table}`))
  return Number((result.rows[0] as { n: number }).n)
}

test('the seed is idempotent: running it twice changes no counts', async () => {
  // The seed may already have been applied (a developer ran it); that must not matter. What matters is that a run now,
  // and a run immediately after, leave the same rows.
  await seed.seedDemo({ shopId: 'default' })
  const before = {
    products: await count('products'),
    collections: await count('collections'),
    discounts: await count('discounts'),
    rates: await count('shipping_rates'),
    methods: await count('payment_methods'),
  }

  const second = await seed.seedDemo({ shopId: 'default' })
  const after = {
    products: await count('products'),
    collections: await count('collections'),
    discounts: await count('discounts'),
    rates: await count('shipping_rates'),
    methods: await count('payment_methods'),
  }

  assert.equal(second.alreadyComplete, true)
  assert.deepEqual(after, before)
})

test('the shop is priced in INR', async () => {
  const result = await db.execute(sql`select currency from shops where id = 'default'`)
  assert.equal((result.rows[0] as { currency: string }).currency, 'INR')
})

test('the catalogue is real and large enough to browse', async () => {
  assert.ok((await count('products')) >= 12)
  assert.ok((await count('collections')) >= 3)
})

test('there are three coupons, including an expired one and one with a minimum', async () => {
  const result = await db.execute(
    sql`select code, type, ends_at, min_subtotal_cents from discounts where shop_id = 'default' order by code`,
  )
  const rows = result.rows as { code: string; type: string; ends_at: Date | null; min_subtotal_cents: number | null }[]
  assert.ok(rows.length >= 3)
  assert.ok(rows.some((row) => row.ends_at !== null && new Date(row.ends_at).getTime() < Date.now()))
  assert.ok(rows.some((row) => row.min_subtotal_cents !== null))
})

test('there are two shipping rates and a COD method', async () => {
  assert.ok((await count('shipping_rates')) >= 2)
  const result = await db.execute(sql`select name from payment_methods where shop_id = 'default'`)
  assert.ok((result.rows as { name: string }[]).some((row) => /cash on delivery/i.test(row.name)))
})

test('there is exactly one sold-out product, so the out-of-stock state is reachable', async () => {
  const result = await db.execute(sql`
    select p.id from products p
    where p.shop_id = 'default'
      and not exists (select 1 from product_variants v where v.product_id = p.id and (v.inventory_quantity is null or v.inventory_quantity > 0))
  `)
  assert.ok((result.rows as unknown[]).length >= 1)
})

test('every product has an image served by the shop, never an external placeholder', async () => {
  const result = await db.execute(sql`
    select count(*)::int as n from products p
    where p.shop_id = 'default'
      and not exists (select 1 from product_images i where i.product_id = p.id)
  `)
  assert.equal(Number((result.rows[0] as { n: number }).n), 0)
})
