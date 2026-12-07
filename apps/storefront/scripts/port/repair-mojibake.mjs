#!/usr/bin/env node
/**
 * Repair the mojibake a PowerShell round trip left in this port's source.
 *
 * Windows PowerShell 5 reads a UTF-8 file with the system ANSI code page (cp1252) and writes it back as UTF-8, so every
 * non-ASCII character gains one layer of garbage per pass. Reversing one pass is `Buffer.from(text, 'cp1252').toString('utf8')`
 * — and because the damage was applied several times, it is applied repeatedly until the text stops changing.
 *
 * cp1252 matters and Latin-1 does not: the garbage contains `'` (U+2019), `—` (U+2014) and `™` (U+2122), which have no Latin-1
 * byte but do have a cp1252 one. Decoding with latin1 silently fails on exactly the sequences that are most common here.
 *
 *   node scripts/port/repair-mojibake.mjs           # report
 *   node scripts/port/repair-mojibake.mjs --write   # repair
 */
import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(here, '..', '..', 'src')
const write = process.argv.includes('--write')

/** cp1252's 0x80–0x9F block: the characters that are not Latin-1. Undefined slots are omitted (they never appear here). */
const CP1252_HIGH = {
  '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89,
  'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95,
  '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f,
}

/** Encodes a string to cp1252 bytes, or null if a character has no cp1252 representation. */
function toCp1252(text) {
  const bytes = Buffer.allocUnsafe(text.length)
  for (let i = 0; i < text.length; i += 1) {
    const character = text[i]
    const code = character.charCodeAt(0)
    if (code <= 0xff) {
      bytes[i] = code
      continue
    }
    const mapped = CP1252_HIGH[character]
    if (mapped === undefined) return null
    bytes[i] = mapped
  }
  return bytes
}

/**
 * One reverse pass. Returns the decoded text when it is valid UTF-8, adds no replacement character, and actually changed (an
 * undo always changes something — a string that decodes to itself is already plain text).
 */
function undoOnePass(text) {
  const bytes = toCp1252(text)
  if (!bytes) return null
  const decoded = bytes.toString('utf8')
  if (decoded.includes('\ufffd')) return null
  return decoded !== text ? decoded : null
}

const files = []
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) await walk(full)
    else if (/\.(tsx?|css)$/.test(entry.name)) files.push(full)
  }
}
await walk(srcDir)

/** Anything that still looks like damage after the passes. */
const STILL_BAD = /[ÃÂ][\u0080-\u00BF\u2013-\u2122]|â€|\ufffd/

let repaired = 0
const stuck = []

for (const file of files) {
  const original = await readFile(file, 'utf8')
  const lines = original.split('\n')
  let changed = false
  let unresolved = 0

  const fixedLines = lines.map((line) => {
    if (!STILL_BAD.test(line)) return line
    let text = line
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const undone = undoOnePass(text)
      if (!undone) break
      text = undone
    }
    if (text !== line && !STILL_BAD.test(text)) {
      changed = true
      return text
    }
    unresolved += 1
    return line
  })

  if (changed) {
    repaired += 1
    const passes = 'line by line'
    console.log(`${write ? 'fixed ' : 'would fix '} ${path.relative(srcDir, file)} (${passes})`)
    if (write) await writeFile(file, fixedLines.join('\n'), 'utf8')
  }
  if (unresolved > 0) stuck.push(`${path.relative(srcDir, file)} (${unresolved} line${unresolved === 1 ? '' : 's'})`)
}

console.log(`\n${repaired} file(s) repaired${write ? '' : ' (dry run)'}, ${stuck.length} with lines still damaged`)
for (const file of stuck) console.log(`  ${file}`)
