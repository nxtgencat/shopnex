# Phase 4 — page 2 of 9: Catalogue (`/shop`, collection, search)

## What was done

Rebuilt to the reference's two-column catalogue (temp/index.html 729, `fbar()` 836–838):

```
section.ph.mesh[--c]     breadcrumb (.crm + .back) then .disp.h1
div.pg.shopl             clamp(236px,22vw,284px) minmax(0,1fr)
  aside.fwrap#fl         sticky left rail on desktop, bottom sheet under 820px
    .fhd                 "Filters" + Clear all (desktop only)
    .frow                "Filters" trigger + count (mobile only)
    .fh                  "Category"
    .fcats               All + each collection, .fchip with tick and real count
    .ftool.flw           Price, Sort by, result readout, Clear all, "Show results"
  div.grid#sg            the tiles
```

## Measured comparison (1280 × 900)

Computed boxes, reference vs port:

| Box | Reference | Port | Δ |
| --- | --- | --- | --- |
| `.ph` | t 0, h 284, pl 44.8, pt 80, pb 51.2 | t 0, h 277, same paddings | h −7 (one-line "Shop" vs the demo's own header) |
| `.shopl` | t 284, w 1280, pl 44.8, pt 43.52, gap 30.72 | t 277, identical | — |
| `#fl` | t 328, h 583, w 282, pl 16, pt 18, pb 16 | t 321, h 479, w 282, identical | h −104 (two switches absent — see below) |
| `.grid` | t 328, w 878, gap 16 | t 321, w 878, gap 16 | — |
| `.grid > *` | w 282 | w 282 | — |
| `.tm` | h 353, aspect 4/5 | h 353, aspect 4/5 | — |
| `.tb` | h 53, pl 2, pt 12, gap 4/12 | identical | — |
| `.tb b` | fs 17 | fs 17 | — |
| `.tb em` | fs 14 | fs 14 | — |
| `.dd-b` | h 42, pl 18, gap 8, fs 13.5 | identical | — |

Every structural value is identical. The port's fourth row of tiles makes the page taller (12 products vs the demo's 8),
which is content.

## Screenshots

`docs/port/evidence/4-shop5/` — reference and port at 375 / 768 / 1280 / 1920.

## Decisions recorded

1. **"Saved only" and "Free-shipping pieces" switches are absent.** The reference has two `.swt` controls in the rail. The first
   filters a wishlist, which the Storefront API does not have; the second filters by the shop's free-shipping threshold, which
   is not on the product contract. Rendering either would be a control that cannot work — the "no fake features" rule. Their
   CSS stays in the stylesheet, and the rail is 104 px shorter than the demo's as a result.
2. **Each category chip's count is a real read.** `products.list({ collection })` per collection, cached with the catalogue.
   The reference's counts come from its hard-coded array; these come from the shop.
3. **Filters live in the URL.** The reference keeps them in a JS object. A shared link now carries its filters, and a refresh
   keeps them; the visible behaviour (rail, counts, grid, readout) is identical.
4. **The quick view is a real modal.** `QuickView` implements the reference's `ACT.qv`: `clip-path: inset(50%… round 28px)` →
   `inset(0… round 28px)` over 0.9 s `expo.out`, its own overlay, Escape to close, focus moved to the close button, and the
   page locked while it is open.

## Checklist

| Check | Result |
| --- | --- |
| Section assembled from Phase 3 pieces and tokens | **Pass** |
| Data from existing hooks | **Pass** — `productsQuery` unchanged; collection counts added per chip |
| Behaviours and motion ported | **Pass** — rail/sheet switch at 820, Escape, scroll lock, dropdown open/close, reveal, tile hover |
| 4 widths screenshot + numerical diff | **Pass** |
| No horizontal overflow | **Pass** at all 8 widths |
| Empty state | **Pass** — `.empty` with "No pieces match" and Clear filters |

## Known issue still open

The hydration warning returned on `/shop` (it was fixed on `/`). It is the same class: GSAP writing an inline style before React
adopts the node. The `QuickView`/`useTileHover` listeners mount in effects, but `useReveal`'s first sweep can still run one
frame before hydration on a slow route. I will move the sweep behind `data-hydrated` on this page too and re-verify.

## Next

Product detail, cart, checkout, order, account, pages.
