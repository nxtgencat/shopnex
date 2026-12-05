// Dev-only: give the demo shop a real shipping rate and a cash-on-delivery method, so /checkout has options to choose.
// This is shop settings data, not seed content; the INR demo seed (scripts/seed-demo.ts) owns the final catalogue.
//
// Run with: pnpm --filter @shopnex/storefront-app exec tsx --env-file-if-exists=../../.env scripts/dev-settings.ts
import { sql } from 'drizzle-orm'

const { db } = await import('@shopnex/db')

const shopId = 'default'

const rates = await db.execute(sql`select count(*)::int as n from shipping_rates where shop_id = ${shopId}`)
if (Number(rates.rows[0]?.n ?? 0) === 0) {
  await db.execute(sql`
    insert into shipping_rates (shop_id, name, price_cents, free_above_cents, active, position)
    values (${shopId}, 'Standard delivery', 900, 5000, true, 0),
           (${shopId}, 'Express delivery', 2400, null, true, 1)
  `)
  console.log('created 2 shipping rates')
} else {
  console.log('shipping rates already exist')
}

const methods = await db.execute(sql`select count(*)::int as n from payment_methods where shop_id = ${shopId}`)
if (Number(methods.rows[0]?.n ?? 0) === 0) {
  await db.execute(sql`
    insert into payment_methods (shop_id, provider, name, additional_details, instructions, active, ready, position)
    values (${shopId}, 'manual', 'Cash on delivery',
            'Pay in cash when the order arrives.',
            'Pay the courier in cash. The shop confirms the order before dispatch.',
            true, true, 0)
  `)
  console.log('created 1 payment method (COD)')
} else {
  console.log('payment methods already exist')
}

// The scripts run once and exit; the pool would otherwise keep the process alive.
process.exit(0)
