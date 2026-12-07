// Print one line of the reference in full, unwrapped. The source is minified onto single lines, so a terminal truncates the
// part that matters; this returns it verbatim for a given line number or search string.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..', '..')
const html = await readFile(path.join(repoRoot, 'temp', 'index.html'), 'utf8')
const lines = html.split('\n')
const needle = process.argv[2]
const length = Number(process.argv[3] ?? '100000')

if (!needle) {
  console.log('usage: node scripts/port/source-line.mjs <line-number|search text> [chars]')
  process.exit(1)
}

const index = /^\d+$/.test(needle) ? Number(needle) - 1 : lines.findIndex((line) => line.includes(needle))
if (index < 0 || index >= lines.length) {
  console.log(`not found: ${needle}`)
  process.exit(1)
}
console.log(`LINE ${index + 1} (${lines[index].length} chars)`)
console.log(lines[index].slice(0, length))
