// Proves the image seed without an image library: the renderer writes a real PNG (signature, IHDR, IDAT, IEND), the same
// inputs give the same bytes, and the palette is the product's own accent.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderProductPng } from '../scripts/product-image'

test('the renderer writes a real PNG', () => {
  const png = renderProductPng({ accent: '#a3203a', shape: 0, width: 90, height: 112 })
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  assert.equal(png.subarray(12, 16).toString('ascii'), 'IHDR')
  assert.equal(png.readUInt32BE(16), 90)
  assert.equal(png[25], 6) // RGBA
  assert.equal(png.readUInt32BE(20), 112)
  assert.ok(png.includes(Buffer.from('IDAT')))
  assert.ok(png.includes(Buffer.from('IEND')))
})

test('the same product gets the same bytes', () => {
  const a = renderProductPng({ accent: '#d9788a', shape: 2, width: 60, height: 75 })
  const b = renderProductPng({ accent: '#d9788a', shape: 2, width: 60, height: 75 })
  assert.ok(a.equals(b))
})

test('a different accent changes the image', () => {
  const a = renderProductPng({ accent: '#a3203a', shape: 1, width: 60, height: 75 })
  const b = renderProductPng({ accent: '#d1a45f', shape: 1, width: 60, height: 75 })
  assert.ok(!a.equals(b))
})
