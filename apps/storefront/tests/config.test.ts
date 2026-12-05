// The deployment wiring: the storefront the repo actually builds and starts must be the TanStack Start app, not the old
// Astro template. These assertions read the files, so a revert or a copy-paste of the old command fails here.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const repo = new URL('../../..', import.meta.url)
const read = (path: string) => readFile(new URL(path, repo), 'utf8')

test('the container build builds the storefront app', async () => {
  const dockerfile = await read('deploy/Dockerfile')
  assert.match(dockerfile, /@shopnex\/storefront-app build/)
  assert.doesNotMatch(dockerfile, /templates\/storefront/)
})

test('the container entrypoint runs the storefront app’s server', async () => {
  const start = await read('deploy/start.sh')
  assert.match(start, /cd apps\/storefront/)
  assert.match(start, /node server\.mjs/)
  assert.doesNotMatch(start, /templates\/storefront/)
})

test('the packaged build copies the storefront app, not the Astro template', async () => {
  const bundle = await read('scripts/build-node-bundle.mjs')
  assert.match(bundle, /apps\/storefront/)
  assert.doesNotMatch(bundle, /templates\/storefront/)
})

test('create-shopnex starts the storefront app', async () => {
  const plan = await read('packages/create-shopnex/src/plan.ts')
  assert.match(plan, /args: \['server\.mjs'\]/)
  assert.doesNotMatch(plan, /dist\/server\/entry\.mjs/)
})

test('pnpm dev starts the storefront app', async () => {
  const dev = await read('scripts/dev.mjs')
  assert.match(dev, /@shopnex\/storefront-app/)
  assert.doesNotMatch(dev, /templates/)
})

test('the storefront documents the env it reads', async () => {
  const env = await read('apps/storefront/.env.example')
  for (const name of ['SHOPNEX_URL', 'SHOPNEX_PUBLIC_URL', 'VITE_SHOPNEX_URL', 'VITE_SHOPNEX_PUBLIC_URL', 'APP_URL']) {
    assert.match(env, new RegExp(`^${name}=`, 'm'), name)
  }
})
