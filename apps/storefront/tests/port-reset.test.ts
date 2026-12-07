// Phase 2's invariants: the design's reset is present and in the reference's order, Tailwind (which stays installed by
// decision) cannot beat it, the scrollbars and scroll-lock rules are the design's, and every asset the reference has is
// either carried or documented as an intentional divergence.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { promisify } from 'node:util'

const run = promisify(execFile)
const { stdout } = await run(process.execPath, ['scripts/port/reset-audit.mjs', '--json'])
const audit = JSON.parse(stdout)
const tokens = await readFile(new URL('../src/styles/tokens.css', import.meta.url), 'utf8')

test('the design’s reset is present, after the tokens and before any component', () => {
  assert.equal(audit.facts.resetFollowsTokens, true)
  assert.equal(audit.facts.resetPrecedesComponents, true)
  assert.match(tokens, /^\*\{box-sizing:border-box;margin:0;padding:0\}/m)
  assert.match(tokens, /^html\{background:var\(--cream\);-webkit-text-size-adjust:100%\}/m)
})

test('controls start unstyled, as the reference has them', () => {
  assert.match(tokens, /button,input,select,textarea\{font:inherit;color:inherit;background:none;border:0/)
  assert.match(tokens, /img\{display:block\}/)
})

test('the body scale is v12’s, not the browser default', () => {
  assert.equal(audit.facts.bodyFontSizeInTokens, true)
  assert.match(tokens, /body\{font-size:15px;line-height:1\.5\}/)
})

test('the page scrollbar is the design’s: hidden natively, replaced by the floating thumb', () => {
  assert.match(tokens, /html\{scrollbar-gutter:auto!important;scrollbar-width:none!important\}/)
  assert.match(tokens, /html::-webkit-scrollbar,body::-webkit-scrollbar\{display:none!important/)
  assert.match(tokens, /::-webkit-scrollbar\{width:10px;height:10px\}/)
})

test('the scroll lock is one class, toggled by the drawer and the mobile sheet', () => {
  assert.match(tokens, /html\.lock\{overflow:hidden\}/)
})

test('Tailwind cannot override the design: the design’s sheet is unlayered', () => {
  // By decision Tailwind stays installed. Its reset lives in `@layer base`, and unlayered rules win against any layer
  // regardless of source order, so `tokens.css` only has to stay unlayered. This test exists so a future `@layer` wrapper
  // around the design cannot silently change every page.
  assert.equal(audit.facts.tailwindImported, true)
  assert.equal(audit.facts.tokensUnlayered, true)
})

test('every viewport and language hook the app sets matches the reference', () => {
  assert.equal(audit.facts.rootHasViewport, true)
  assert.equal(audit.facts.rootHasLang, true)
  assert.equal(audit.facts.bricolagePreloaded, true)
  assert.equal(audit.facts.displayFaceDeclared, true)
})

test('each reference asset is carried or recorded as a divergence', () => {
  const carried = audit.assets.filter((item: { status: string }) => item.status === 'carried')
  const diverged = audit.assets.filter((item: { status: string }) => item.status === 'divergence by design')
  assert.ok(carried.length >= 6, 'most assets are carried verbatim')
  // The one divergence is the product art, because the reference generates it and the shop has real images.
  assert.deepEqual(
    diverged.map((item: { asset: string }) => item.asset),
    ['Product art'],
  )
})
