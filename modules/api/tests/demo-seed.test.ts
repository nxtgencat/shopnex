// The demo seed's storefront URL is what a buyer is sent back to after paying. It must be the storefront, never the
// admin's own origin: `APP_URL` is the admin, and writing it here makes every checkout return to the wrong app.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../scripts/demo-seed.ts', import.meta.url), 'utf8')

test('the demo seed never writes the admin origin as the storefront URL', () => {
  assert.doesNotMatch(source, /storefrontUrl:\s*process\.env\.APP_URL/)
})

test('the demo seed takes the storefront URL from STOREFRONT_URL', () => {
  assert.match(source, /storefrontUrl:\s*process\.env\.STOREFRONT_URL/)
})
