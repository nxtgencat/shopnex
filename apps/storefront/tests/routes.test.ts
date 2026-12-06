// Every public route is in the generated tree.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const tree = await readFile(new URL('../src/routeTree.gen.ts', import.meta.url), 'utf8')

for (const id of [
  '/',
  '/shop',
  '/products/$handle',
  '/collections/$handle',
  '/search',
  '/cart',
  '/checkout',
  '/payment/status',
  '/account',
  '/orders/$id',
  '/pages/$handle',
]) {
  test(`route ${id} exists`, () => assert.ok(tree.includes(`'${id}'`), id))
}
