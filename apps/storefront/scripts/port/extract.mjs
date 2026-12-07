#!/usr/bin/env node
/**
 * The port's one extraction step: temp/index.html -> the files a reviewer can diff against the React app.
 *
 * The reference is a single 269 KB document: four base64 font faces, one 58 KB `<style>`, then markup and three classic
 * scripts. Nothing here rewrites a value; it cuts the document at the seams the reference itself already has (line 9 is
 * the `@font-face` block, lines 10-600 are the stylesheet, lines 604-612 are the shell markup, 616-896 are the scripts),
 * so a class, a colour or a timeline can be traced back to a line range without opening the original.
 *
 *   node scripts/port/extract.mjs [path/to/index.html]
 *
 * Writes to `docs/port/generated/`:
 *   - `reference.css`            the stylesheet with the base64 faces replaced by self-hosted URLs
 *   - `reference.faces.json`     each face's family, weight, byte length and SHA-256 (proof the files are the same bytes)
 *   - `reference.markup.html`    the shell markup, unminified enough to read
 *   - `reference.script.js`      the in-page scripts
 *   - `inventory.json`           colours, transitions, keyframes and at-rule breakpoints, counted from the CSS
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..', '..')
const source = path.resolve(process.argv[2] ?? path.join(repoRoot, 'temp', 'index.html'))
const outDir = path.join(repoRoot, 'docs', 'port', 'generated')

const html = await readFile(source, 'utf8')
const lines = html.split('\n')

// The document's own seams, asserted so a changed reference fails loudly instead of extracting the wrong slice.
const faceLine = lines.findIndex((line) => line.startsWith('@font-face{font-family:"Archivo Black"'))
const styleOpen = lines.indexOf('<style>')
const styleClose = lines.indexOf('</style></head>')
const bodyOpen = lines.indexOf('<body>')
const scriptsStart = lines.findIndex((line) => line.startsWith('<script src="https://cdnjs.cloudflare.com'))
const scriptsEnd = lines.findIndex((line) => line.trim() === '</body></html>')
for (const [what, index] of Object.entries({ faceLine, styleOpen, styleClose, bodyOpen, scriptsStart, scriptsEnd })) {
  if (index < 0) throw new Error(`the reference moved: ${what} not found (line ${index})`)
}

// ── faces ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const FACE = /@font-face\{font-family:"([^"]+)";src:url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\) format\("woff2"\);font-weight:([^;]+);font-display:swap\}/
const faceSource = lines[faceLine]
const faces = []
let faceMatch
const facePattern = new RegExp(FACE, 'g')
while ((faceMatch = facePattern.exec(faceSource))) {
  const [, family, base64, weight] = faceMatch
  const bytes = Buffer.from(base64, 'base64')
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const file = faceFile(family, weight)
  faces.push({ family, weight: weight.trim(), bytes: bytes.length, sha256, file })
}
if (faces.length !== 4) throw new Error(`expected four faces in the reference, found ${faces.length}`)

/** The self-hosted name for a face. Inter is the variable file, so its weight range collapses to `variable`. */
function faceFile(family, weight) {
  const slug = family.toLowerCase().replace(/\s+/g, '-')
  const w = weight.trim().replace(/\s+/g, '')
  return `${slug}-${w === '100900' ? 'variable' : w}.woff2`
}

const familyToCss = (family) => (family === 'DM Mono' || family === 'Archivo Black' ? `'${family}'` : family)
const fontFaceCss = faces
  .map(
    (face) =>
      `@font-face {\n  font-family: ${familyToCss(face.family)};\n  src: url('/static/fonts/${face.file}') format('woff2');\n  font-weight: ${face.weight};\n  font-display: swap;\n}`,
  )
  .join('\n\n')

// ── css ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const css = [fontFaceCss, lines.slice(faceLine + 1, styleClose).join('\n')].join('\n\n')
const cssNoFaces = lines.slice(faceLine + 1, styleClose).join('\n')

const colours = countMatches(cssNoFaces, /#[0-9a-fA-F]{3,8}\b/g)
const rgba = countMatches(cssNoFaces, /rgba?\([^)]*\)/g)
const transitionDeclarations = countMatchesAll(cssNoFaces, /transition:[^;}]+/g)
const animations = countMatchesAll(cssNoFaces, /animation:[^;}]+/g)
const transitions = [...new Set(transitionDeclarations)]
const animationList = [...new Set(animations)]
const keyframes = [...new Set(countMatchesAll(cssNoFaces, /@keyframes\s+([\w-]+)\{/g))]
const mediaQueriesAll = countMatchesAll(cssNoFaces, /@media\s*([^{]+)\{/g).map((q) => q.trim())
const mediaQueries = [...new Set(mediaQueriesAll)]
const vars = Object.fromEntries(
  [...new Set(countMatchesAll(cssNoFaces, /(--[\w-]+)\s*:/g))].map((name) => [
    name,
    [...new Set(countMatchesAll(cssNoFaces, new RegExp(`${escapeRegExp(name)}\\s*:\\s*([^;}]+)`, 'g')))],
  ]),
)
const cssClasses = [...new Set(countMatchesAll(cssNoFaces, /\.(-?[_a-zA-Z][\w-]*)/g))].sort()
const cssIds = [...new Set(countMatchesAll(cssNoFaces, /#(-?[_a-zA-Z][\w-]*)/g))].filter((id) => !/^[0-9a-f]{3,8}$/i.test(id)).sort()

// ── markup ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const markup = lines.slice(bodyOpen + 1, scriptsStart).join('\n')

// ── scripts ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const scriptText = lines.slice(scriptsStart, scriptsEnd)
const cdn = scriptText.filter((line) => /^<script src=/.test(line)).map((line) => line.replace(/^<script src="|"\/?>.*$/g, ''))
const inlineScript = scriptText
  .filter((line) => !/^<script src=/.test(line))
  .join('\n')
  .replace(/^<script>$/, '')
  .replace(/^<\/script><script>$/, '')
  .replace(/<\/script><script>$/, '')
  .replace(/<\/script>$/, '')

// ── write ────────────────────────────────────────────────────────────────────────────────────────────────────────────
await mkdir(outDir, { recursive: true })
await writeFile(path.join(outDir, 'reference.css'), css)
await writeFile(path.join(outDir, 'reference.faces.json'), JSON.stringify({ source: path.relative(repoRoot, source), faces }, null, 2))
await writeFile(path.join(outDir, 'reference.markup.html'), markup)
await writeFile(path.join(outDir, 'reference.script.js'), inlineScript)
await writeFile(
  path.join(outDir, 'inventory.json'),
  JSON.stringify(
    {
      source: path.relative(repoRoot, source),
      lineRanges: {
        faces: faceLine + 1,
        css: `${faceLine + 2}-${styleClose}`,
        markup: `${bodyOpen + 2}-${scriptsStart}`,
        scripts: `${scriptsStart + 1}-${scriptsEnd}`,
      },
      counts: {
        cssBytes: Buffer.byteLength(cssNoFaces),
        cssRuleBlocks: ruleBlockCount(cssNoFaces),
        classes: cssClasses.length,
        ids: cssIds.length,
        mediaQueries: mediaQueriesAll.length,
        distinctMediaQueries: mediaQueries.length,
        keyframes: keyframes.length,
        transitionDeclarations: transitionDeclarations.length,
        distinctTransitions: transitions.length,
        animationDeclarations: animations.length,
        distinctAnimations: animationList.length,
        distinctHexColours: Object.keys(colours).length,
        distinctRgba: Object.keys(rgba).length,
      },
      mediaQueries: mediaQueriesAll,
      keyframes,
      transitions,
      animations: animationList,
      colours,
      rgba,
      vars,
      cdn,
      classes: cssClasses,
      ids: cssIds,
    },
    null,
    2,
  ),
)

console.log(
  `reference: ${faces.length} faces, ${Buffer.byteLength(cssNoFaces)} css bytes, ${ruleBlockCount(cssNoFaces)} rule blocks, ` +
    `${mediaQueries.length} media queries, ${keyframes.length} keyframes, ${cssClasses.length} classes`,
)
for (const face of faces) console.log(`  ${face.family} ${face.weight}: ${face.bytes} bytes sha256 ${face.sha256.slice(0, 16)}`)

function countMatches(text, pattern) {
  const out = {}
  for (const match of text.matchAll(pattern)) out[match[0]] = (out[match[0]] ?? 0) + 1
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]))
}

function countMatchesAll(text, pattern) {
  return [...text.matchAll(pattern)].map((match) => match[1] ?? match[0])
}

/** Declarations only: one per non-at-rule block in the stylesheet. */
function ruleBlockCount(text) {
  return (text.match(/\{/g) ?? []).length
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
