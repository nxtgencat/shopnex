#!/usr/bin/env node
/**
 * Phase 2's reset and scaling audit, without a browser: what the design sets globally, and what the port must therefore
 * load and must not let another layer override.
 *
 * The reference has no build system, so its "reset" is the first eight rules of its stylesheet. In a React app those rules
 * are not enough on their own: a framework stylesheet (Tailwind's preflight, a UI kit's base) can land in the cascade
 * beneath or above them. This script states the invariants as data, so `tests/port-reset.test.ts` can assert them and a
 * reviewer can read the whole reset in one table.
 *
 *   node scripts/port/reset-audit.mjs          # table
 *   node scripts/port/reset-audit.mjs --json   # for the test
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..', '..')
const tokensPath = path.join(repoRoot, 'apps', 'storefront', 'src', 'styles', 'tokens.css')
const appPath = path.join(repoRoot, 'apps', 'storefront', 'src', 'styles', 'app.css')
const rootPath = path.join(repoRoot, 'apps', 'storefront', 'src', 'routes', '__root.tsx')

const tokens = await readFile(tokensPath, 'utf8')
const app = await readFile(appPath, 'utf8')
const root = await readFile(rootPath, 'utf8')

/**
 * The reset, as the reference writes it (lines 12-16 and the v12 body rule). Each entry is what must win: the selector,
 * the declarations that matter, and why.
 */
const RESET = [
  { selector: 'html', declarations: { 'background-color': 'rgb(245, 230, 223)' }, note: 'canvas colour before any body paints' },
  { selector: 'body', declarations: { 'font-size': '15px', 'line-height': '1.5', 'overflow-x': 'hidden' }, note: 'v12 body scale' },
  { selector: '*', declarations: { 'box-sizing': 'border-box', margin: '0', padding: '0' }, note: 'the only global reset' },
  { selector: 'button,input,select,textarea', declarations: { font: 'inherit', color: 'inherit', background: 'none', border: '0' }, note: 'controls are unstyled until a class styles them' },
  { selector: 'a', declarations: { color: 'inherit', 'text-decoration': 'none' }, note: 'links inherit; underline is a per-component choice' },
  { selector: 'img', declarations: { display: 'block' }, note: 'no inline-gap under images' },
  { selector: '::selection', declarations: null, note: 'the reference sets none: the browser default is the design' },
  { selector: '::-webkit-scrollbar', declarations: { width: '10px', height: '10px' }, note: 'v19: one scrollbar look everywhere' },
  { selector: 'html::-webkit-scrollbar,body::-webkit-scrollbar', declarations: { display: 'none' }, note: 'v8: the page scrollbar is the floating #sbt thumb' },
  { selector: 'html', declarations: { 'scrollbar-width': 'none' }, note: 'v8: Firefox hides it too' },
  { selector: 'html.lock', declarations: { overflow: 'hidden' }, note: 'drawer / modal / mobile filter lock' },
  { selector: ':focus-visible on form controls and links', declarations: null, note: '2px ink outline, 3px offset, on links and buttons (line 418)' },
]

/** Assets the reference uses and how the port must deliver each. */
const ASSETS = [
  { asset: 'Product art', reference: 'generated SVG, 6 shape functions (lines 635-677)', port: 'The API\'s product images, as-is', status: 'divergence by design' },
  { asset: 'Brand mark', reference: 'inline <svg viewBox="0 0 36 36">, circle + 3 rects', port: 'the same inline SVG', status: 'carried' },
  { asset: 'Icons', reference: 'inline SVG strings: arrow, heart, close, check, chevron, bag, user', port: 'the reference\'s own path data', status: 'carried' },
  { asset: 'Noise', reference: 'data-URI feTurbulence in --g', port: 'the same data URI, in tokens.css', status: 'carried' },
  { asset: 'Rings', reference: 'repeating-radial-gradient, no image', port: 'the same rule', status: 'carried' },
  { asset: 'Atmosphere', reference: '4 divs with radial gradients', port: 'the same 4 divs', status: 'carried' },
  { asset: 'Fonts', reference: '4 base64 woff2 + Google Bricolage', port: '5 self-hosted woff2, byte-identical + Bricolage', status: 'carried' },
  { asset: 'Favicon', reference: 'none', port: 'none (no invented brand asset)', status: 'absent in both' },
]

const indexCss = tokens.indexOf('*{box-sizing:border-box;margin:0;padding:0}')
const rootIndex = tokens.indexOf(':root{--ink:')
const firstComponentIndex = tokens.indexOf('/* nav */')
const result = {
  reset: RESET,
  assets: ASSETS,
  facts: {
    // The reference's order: `:root` tokens, then the universal reset, then everything else. A framework base stylesheet
    // that landed before the tokens would still lose (tokens are unlayered), but the order should be the reference's.
    resetFollowsTokens: rootIndex >= 0 && indexCss > rootIndex,
    resetPrecedesComponents: indexCss > 0 && firstComponentIndex > indexCss,
    tailwindImported: app.includes("@import 'tailwindcss'"),
    // Unlayered CSS beats any @layer (including Tailwind's preflight layer) regardless of import order. This is the
    // mechanical reason the design's reset still wins with Tailwind present - and why keeping Tailwind is safe.
    tokensUnlayered: !tokens.includes('@layer'),
    bodyFontSizeInTokens: tokens.includes('font-size:15px'),
    rootHasViewport: root.includes('viewport-fit=cover'),
    rootHasLang: root.includes('<html lang='),
    bricolagePreloaded: root.includes('bricolage-grotesque-700.woff2'),
    displayFaceDeclared: app.includes("font-family: 'Bricolage Grotesque'"),
  },
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(result, null, 2))
} else {
  console.log('RESET')
  for (const rule of RESET) console.log(`  ${rule.selector.padEnd(46)} ${rule.declarations ? Object.entries(rule.declarations).map(([k, v]) => `${k}:${v}`).join(' ') : '(kept as-is)'}`)
  console.log('\nASSETS')
  for (const item of ASSETS) console.log(`  ${item.asset.padEnd(14)} ${item.status.padEnd(20)} ${item.port}`)
  console.log('\nFACTS')
  for (const [key, value] of Object.entries(result.facts)) console.log(`  ${key.padEnd(28)} ${value}`)
}
