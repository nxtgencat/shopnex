// Reduced motion is a hard rule in this app: the CSS must disable transition and animation, and the motion layer must
// have a real branch that skips Lenis rather than a promise in a comment.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const tokens = await readFile(new URL('../src/styles/tokens.css', import.meta.url), 'utf8')
const smooth = await readFile(new URL('../src/motion/smooth-scroll.tsx', import.meta.url), 'utf8')

test('reduced motion disables animation and transition', () => {
  assert.match(tokens, /@media\(prefers-reduced-motion:reduce\)/)
  assert.match(tokens, /animation:none!important;transition:none!important/)
})

test('the smooth-scroll layer checks the preference before it starts', () => {
  assert.match(smooth, /prefers-reduced-motion/)
  assert.match(smooth, /if \(reduced\)/)
})

test('Lenis and GSAP share one ticker, with no lag smoothing', () => {
  assert.match(smooth, /lagSmoothing\(0\)/)
  assert.match(smooth, /ScrollTrigger\.update/)
})

test('unmounting tears down the ticker, the trigger and Lenis', () => {
  assert.match(smooth, /lenis\.destroy\(\)/)
  assert.match(smooth, /ticker\.remove/)
})
