// Dalzo and Srishti are one architecture in two folders (see
// docs/superpowers/specs/2026-12-14-unified-theme-architecture.md): the shared
// script files and settings contract must not drift apart unnoticed.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'

const themesDir = join(import.meta.dirname, '../themes')
const read = (theme: string, file: string) => readFileSync(join(themesDir, theme, file), 'utf8')

const liquidFiles = (theme: string, folder: string) =>
  readdirSync(join(themesDir, theme, folder), { recursive: true })
    .filter((f) => String(f).endsWith('.liquid'))
    .map((f) => readFileSync(join(themesDir, theme, folder, String(f)), 'utf8'))
    .join('\n')

describe('Dalzo and Srishti share one theme architecture', () => {
  test('cart.ts and product.ts are byte-identical in both themes', () => {
    for (const file of ['src/cart.ts', 'src/product.ts']) {
      assert.equal(
        read('dalzo', file),
        read('srishti', file),
        `${file} diverged between Dalzo and Srishti — apply the change to both or record it as an intentional delta in the architecture spec`,
      )
    }
  })

  test('both themes declare the same setting ids', () => {
    const ids = (theme: string) =>
      (JSON.parse(read(theme, 'theme.json')).settings as { id: string }[]).map((s) => s.id).sort()
    assert.deepEqual(ids('dalzo'), ids('srishti'))
  })

  test('every icon a theme renders exists in its icon snippet (Tabler set)', () => {
    for (const theme of ['dalzo', 'srishti']) {
      const defined = new Set(
        [...read(theme, 'snippets/icon.liquid').matchAll(/when '([a-z-]+)'/g)].map((m) => m[1]!),
      )
      const used = new Set(
        [...liquidFiles(theme, 'templates'), ...liquidFiles(theme, 'snippets'), ...liquidFiles(theme, 'sections'), ...liquidFiles(theme, 'layout')]
          .flatMap((text) => [...text.matchAll(/render 'icon', name: '([a-z-]+)'/g)].map((m) => m[1]!)),
      )
      assert.deepEqual(
        [...used].filter((name) => !defined.has(name)).sort(),
        [],
        `${theme}: icons rendered but not defined in snippets/icon.liquid`,
      )
    }
  })
})
