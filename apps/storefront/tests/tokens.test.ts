// The design's own rules, and nothing else, are what the app's stylesheet carries: if the reference's nav, hero, marquee,
// grid and drawer classes are present and the palette is exact, later components can use them without restating a value.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'

const css = await readFile(new URL('../src/styles/tokens.css', import.meta.url), 'utf8')
const app = await readFile(new URL('../src/styles/app.css', import.meta.url), 'utf8')

test('the tokens are the design’s, verbatim', () => {
  assert.match(css, /--ink:#2b0d14/)
  assert.match(css, /--cream:#f5e6df/)
  assert.match(css, /--dark:#2b0a12/)
  assert.match(css, /--teal:#e0707f/)
  assert.match(css, /--c:#a3203a/)
  assert.match(css, /--e:cubic-bezier\(\.22,\.8,\.24,1\)/)
})

test('the component vocabulary is carried over', () => {
  for (const className of [
    '.nav',
    '.pill',
    '.hero',
    '.reveal',
    '.rings',
    '.mq',
    '.cats',
    '.grid',
    '.tm',
    '.how',
    '.pdp',
    '#dr',
    '#qvm',
    '.stp3',
    '.card2',
    '.tlw',
  ]) {
    assert.ok(css.includes(className + '{') || css.includes(className + ' ') || css.includes(className + '.'), className)
  }
})

test('reduced motion is a real rule, not a promise', () => {
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/)
})

test('the four font files exist at the size the browser will fetch', async () => {
  for (const file of ['archivo-black-400', 'inter-variable', 'dm-mono-400', 'dm-mono-500']) {
    const info = await stat(new URL(`../public/static/fonts/${file}.woff2`, import.meta.url))
    assert.ok(info.size > 10_000, file)
  }
  for (const file of ['archivo-black-400', 'inter-variable', 'dm-mono-400', 'dm-mono-500']) {
    assert.match(app, new RegExp(`/static/fonts/${file}\\.woff2`))
  }
})

test('the states the design lacks are defined here', () => {
  for (const className of ['.skeleton', '.empty-state', '.field-error', '.img-fallback']) {
    assert.ok(app.includes(className), className)
  }
})
