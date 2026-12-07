# Phase 0 — result

## What was done

The reference was read in full and sliced mechanically; nothing in this phase came from memory or a screenshot.

1. **`docs/port/source-inventory.md`** — every page and every section in DOM order with the exact structure (nesting,
   semantic tags, classes, ids, `data-*`), the 40+ repeated component patterns, all 23 JS behaviours, the 7 external
   dependencies with versions, every asset, and a line range for each. Plus the stylesheet's own revision map (base,
   `v3`…`v20`), which is what makes the reference readable: later blocks override earlier ones, and *that* is the design.
2. **`docs/port/generated/`** — the reference sliced reproducibly by `apps/storefront/scripts/port/extract.mjs`:
   `reference.css` (72,705 bytes), `reference.markup.html` (the persistent shell), `reference.script.js`,
   `reference.faces.json` (4 faces, SHA-256), `inventory.json` (counts + every value).
3. **A red test that names the previous port's failure** — `tests/port-reference.test.ts` failed on 13 classes
   (`crm demo dk fclr fh fhd frow fsh fsn ftrig nosplash otp shopl`), every one introduced by `v12`–`v20`. That is
   evidence, not opinion: the old `tokens.css` stopped at the reference's line 355.

## The three concrete reasons the previous port did not match

| # | Cause | Evidence |
| --- | --- | --- |
| 1 | **The stylesheet was a truncated copy.** It ended at the reference's line 355, i.e. immediately before `v12`, which is the block that sets the display face to Bricolage at 800/-.035em, `--top:80px`, `--r:18px`, body 15 px, the 56 px nav island, 44 px buttons, the 1480 px column `--gut`, the surface hierarchy (`--pg/--s1/--s2/--bd`), the desktop filter rail, and the account order rows. Every page was rendering the pre-v12 design. | `tokens.css` was 53,042 bytes and its last line was `.fd.w{…}`; the reference's is 72,705 bytes and ends at `.card2.oc…` (line 600) |
| 2 | **Markup drifted from the reference's vocabulary.** `.cr` instead of `.crm`; a brand mark with no SVG; an option-chip collection row the reference does not have; a quick-view chip with no modal behind it. | `catalog-page.tsx`, `brand-mark.tsx`, `product-tile.tsx` vs reference 690, 606, 836 |
| 3 | **The design's own features were absent or approximated.** No atmosphere, no alt marquee, no mobile `.sbar`, no `.sumt` summary, no `.tlw` order timeline, no `.fcats` counts, no `.out` ghost (v13 replaced the text stroke with a solid 55 % fill), no `.phi`, no desktop filter rail. | Reference 604, 704, 730, 731, 733–737, 836; inventory §1 |

## Files changed

| File | |
| --- | --- |
| `docs/port/source-inventory.md` | Added |
| `docs/port/generated/reference.css` | Added (generated) |
| `docs/port/generated/reference.markup.html` | Added (generated) |
| `docs/port/generated/reference.script.js` | Added (generated) |
| `docs/port/generated/reference.faces.json` | Added (generated) |
| `docs/port/generated/inventory.json` | Added (generated) |
| `apps/storefront/scripts/port/extract.mjs` | Added |
| `apps/storefront/tests/port-reference.test.ts` | Added |

## Checklist

| Check | Result |
| --- | --- |
| Every page/view and section, in DOM order, with exact structure | **Pass** — inventory §1.0–1.8 |
| Every component instance grouped into repeated patterns | **Pass** — inventory §2 (40 patterns) |
| Every JS behaviour | **Pass** — inventory §3 (23 behaviours) |
| Every external dependency with version | **Pass** — inventory §4: GSAP 3.12.5, ScrollTrigger 3.12.5, Lenis 1.1.13, Bricolage (Google), Inter/DM Mono/Archivo (embedded) |
| Every asset | **Pass** — inventory §5; the product art is generated SVG, replaced by server images (permitted) |
| Line ranges traceable | **Pass** — per row, plus the stylesheet revision map |
| No code written yet | **Pass** — only an extractor and a test |

## Uncertain

- The reference's product art (635–677) is generated at runtime from six hand-written shape functions. It is not
  reproducible from server data, and the brief says product images are baked renders to show as-is, so the port uses the
  API's images. Recorded as the one intentional divergence, in the inventory.
