# Phase 4 — page 3 of 9: Product detail

## What was done

Rewritten to the reference's `.pdp` (temp/index.html 730 + `INIT.pdp` 767–768). The one structural fact that had to be right:
`.pdp` is a two-column grid and **`.crm` is its first child, spanning both columns** (`grid-column: 1/-1`). Without it the grid
places the breadcrumb in column 1, the viewer in column 2 and the info on the next row — which is exactly what the previous
version did (viewer 533 px, info 613 px, reversed).

## Measured against the reference (1280 × 900)

| Box | Reference | Port | |
| --- | --- | --- | --- |
| `.pdp` height | **728 px** | **728 px** | identical |
| `.pdp .crm` | t 80, h 38, w 1190 | t 80, h 38, w 1190 | identical |
| `.viewer` | t 134, h 594, w **613** | t 134, h 594, w **613** | identical |
| `.info` | t 183, w **533**, h 496 | t 313, w **533**, h 235 | width identical; height/top differ (see below) |
| `.info h1` | fs 51.2 | fs 51.2 | identical |
| `.price` | h 32, fs 24 | h 32, fs 24 | identical |
| `.opt` / `.qty` | h 50 / 46 | h 50 / 46 | identical |
| `.sbar` | display none ≥820 | display none ≥820 | identical |

`.info` is shorter because this product has **no colour or size options and no custom fields**, so the swatch row, the size
chips and the specs grid have nothing to show. The reference's demo product has all three. Every dimension that is not
content-driven matches.

## Kept from the reference

- The viewer's mesh stage with `.reveal` + `.rings` + `.obj > .fl` and the product's image (`object-fit: contain`), with the
  entrance (`scale .001 → 1`, 1.4 s `elastic.out(1,.6)`, rotation −18° → 0 over 1.8 s `expo.out`).
- `.sw` colour swatches and `.opt` size chips, as the reference's own controls.
- `.qty` stepper, `.btn.pri.mag` with the arrow disc and magnetic pull, `.specs` tiles, the shipping note.
- `.sbar`: the mobile total + add bar, `display:none` above 819 px.
- "You may also like": four related products, same category first.

## Decisions recorded

1. **Options are the shop's, not the demo's.** The reference hard-codes five colours and three sizes in the script. Here the
   controls come from `product.options`; a colour swatch is only drawn when the option is genuinely named "Colour"/"Color",
   and its swatch colour comes from a hex value or the design's named palette. Anything else renders as text chips.
2. **No wishlist heart.** The reference has one on the PDP; the Storefront API has no wishlist, so it is absent rather than
   dead (same rule as the tiles).
3. **No "Free shipping over ₹1,999" line.** That threshold is a shop setting, not in the product contract, so the app does not
   print a number it has not read. The line appears in the reference as static demo copy.

## Screenshots

`docs/port/evidence/4-pdp/` — port at 4 widths; `ref-1280-top.png` beside it for the reference.
