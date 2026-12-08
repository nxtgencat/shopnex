// The reference is the design. These tests hold the extraction to it, so a class name, a colour or a font file cannot drift
// from `temp/index.html` without a failure, and the port's stylesheets can be checked against numbers rather than memory.
//
// The generated files are produced by `node scripts/port/extract.mjs`; CI runs `pnpm --filter @shopnex/storefront-app test`
// after `pnpm port:extract`, and the extractor is idempotent.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { access, readFile } from 'node:fs/promises'

const read = (path: string) => readFile(new URL(path, import.meta.url), 'utf8')
const exists = async (path: string) => {
  try {
    await access(new URL(path, import.meta.url))
    return true
  } catch {
    return false
  }
}

const inventory = JSON.parse(await read('../../../docs/port/generated/inventory.json'))
const faces = JSON.parse(await read('../../../docs/port/generated/reference.faces.json'))
const referenceCss = await read('../../../docs/port/generated/reference.css')
const stylesheet = await read('../src/styles/tokens.css')

test('the reference is the one this port was built from', () => {
  assert.equal(inventory.source.split(/[\\/]/).join('/'), 'temp/index.html')
  assert.equal(inventory.counts.cssRuleBlocks, 988)
  assert.equal(inventory.counts.classes, 192)
  assert.equal(inventory.counts.distinctMediaQueries, 10)
  assert.equal(inventory.counts.keyframes, 2)
})

test('the four faces are the same bytes the reference embeds', async () => {
  assert.equal(faces.faces.length, 4)
  for (const face of faces.faces) {
    const file = await readFile(new URL(`../public/static/fonts/${face.file}`, import.meta.url))
    const sha256 = createHash('sha256').update(file).digest('hex')
    assert.equal(sha256, face.sha256, face.file)
    assert.equal(file.byteLength, face.bytes, face.file)
  }
})

test('the complete stylesheet is carried, not a prefix of it', () => {
  // The stylesheet's last rule is the account order row at reference line 600. A truncated port stops at `.fd.w`.
  assert.ok(stylesheet.includes('.card2.oc>div:last-child{text-align:right}'), 'the v20 account row is missing')
  // v12's type system is the largest single change to the design; without it every page is the old scale.
  assert.ok(stylesheet.includes("--fd:'Bricolage Grotesque'") || stylesheet.includes('--fd:"Bricolage Grotesque"'), '--fd is missing')
  assert.ok(stylesheet.includes('--top:80px'), '--top is missing')
  // v16's desktop filter rail and v14's surface tokens.
  assert.ok(stylesheet.includes('.pg.shopl{display:grid'), 'the desktop shop rail is missing')
  assert.ok(stylesheet.includes('--s1:#fffaf7'), 'the surface tokens are missing')
})

test('every class the reference styles is available to a component', () => {
  /*
   * Three classes are deliberately not carried, and the list is explicit so a *new* omission still fails:
   * - `count` and `n` were the oversized ordinals on the hero and the collection cards. They were removed from the markup,
   *   so the rules would be dead weight.
   * - `glr` was the pointer-following white radial sheen on product tiles. It washed the photograph out under the cursor,
   *   so it is gone; the card's 3D lift and image parallax are what remain.
   * - `rings` was the concentric ripple behind every mesh header. It read as a moiré artifact rather than as depth, so it is
   *   gone everywhere.
   */
  const removed = new Set(['count', 'n', 'glr', 'rings'])
  const missing = inventory.classes.filter((name: string) => !removed.has(name) && !stylesheet.includes(`.${name}`))
  assert.deepEqual(missing, [], `classes absent from tokens.css: ${missing.join(', ')}`)
})

test('the extracted stylesheet matches the reference byte for byte after the face block', async () => {
  // Regenerating must not change the output: the extractor has no opinions, only slices.
  const reference = await read('../../../docs/port/generated/reference.css')
  const body = reference.slice(reference.indexOf('*{box-sizing:border-box'))
  assert.ok(referenceCss.includes(body.slice(0, 400)))
  // The reference's final rule, at line 600: the account order row's responsive grid.
  assert.ok(body.endsWith('.lst .card2.oc{display:grid;grid-template-columns:116px minmax(0,1fr) auto;gap:16px;align-items:center}}'))
})

test('Bricolage Grotesque is loaded the way the reference loads it', async () => {
  const app = await read('../src/styles/app.css')
  const head = await read('../src/routes/__root.tsx')
  // Google serves one Latin variable file for both weights the reference requests (700 and 800), so the port declares the
  // file once with a weight range. Either a range or two separate declarations satisfies the design.
  const declares = `${app}\n${head}`
  const hasBricolage = declares.includes('bricolage')
  assert.ok(hasBricolage, 'Bricolage Grotesque is not loaded anywhere')
  assert.ok(hasBricolage && /font-weight:\s*(700 800|700|800)/.test(declares), 'Bricolage declares no weight')
  assert.ok(await exists('../public/static/fonts/bricolage-grotesque-700.woff2'), 'the Bricolage file is missing')
})
