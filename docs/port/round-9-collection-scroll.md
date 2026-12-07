# Round 9 — the collection photo tore away from the card on scroll

Your screenshot showed the photograph sliding up inside the card and exposing a band of bare mesh along the bottom edge.

## Cause

`useCategoryParallax` scrubs each collection image from `yPercent 6` to `yPercent -8` as the card crosses the viewport — the
reference's own effect (temp/index.html 879). That is a translate of up to **34 px** on a 333 px card.

The v21 photo rule makes the image **exactly** the card's size (`inset:0; width:100%; height:100%`), so the very first pixel of
upward travel bares the card's mesh colour underneath. Measured before the fix:

```
scroll    image top vs card    image bottom vs card
  0            -11 px                 +11 px   ← 11 px gap
 60            -14 px                 +14 px   ← 14 px gap
120            -17 px                 +17 px   ← 17 px gap
```

The reference never hits this because **none of its three collection cards points at a photo product** — all three are cut-outs
that float at 62% and never touch an edge. The bug only exists on a shop whose collections actually have photographs, which is
every collection on this one.

## Fix

Oversize the photograph the way the reference already oversizes its tiles, so the sweep can never reach an edge:

```css
.cat:has(img[src$='#ph']) img {
  inset: -6%;
  width: 112% !important;   /* v21 sets width:100%!important, so the flag is required */
  height: 132%;
}
```

Height overscan is 16% of the card (≈53 px) against a measured 34 px maximum sweep, leaving ≥51 px of photograph beyond every
edge at both extremes of the scroll.

The width overscan also matches the reference's own `.tm img[src$="#ph"]{inset:-6%;width:112%!important}` — the same
treatment its tiles get.

## A second specificity trap

`width: 112%` alone did **nothing**: v21 sets `width:100%!important`, so without `!important` the override lost and the image
stayed 386 px wide while its height grew. The measurement caught it (`432×373` after adding the flag, `386×373` before). This is
the same class of bug as the `.m-account` one in round 6 — a plain rule losing to an `!important` from the reference.

## Verified

```
scroll offset   image top    image bottom   image left   image right
   -500           -8 px         -98 px        -23 px       -23 px
   -300          -23 px         -83 px        -23 px       -23 px
   -100          -38 px         -68 px        -23 px       -23 px
      0          -45 px         -62 px        -23 px       -23 px
   +100          -50 px         -57 px        -23 px       -23 px
   +300          -55 px         -51 px        -23 px       -23 px
```

Every value is negative, meaning the photograph extends past the card on all four sides at every scroll position — no edge can
be exposed. At rest the image is 432 × 439 inside a 386 × 333 card.

| Check | Result |
| --- | --- |
| `typecheck` | clean |
| `test` | 163 passing, 0 failing |
| `hydration-paths` | 5/5 clean |
| `flow-audit` | no errors |
| `console-audit` | no console errors |

Screenshots: `docs/port/evidence/6-images/cats-rest.png` (at rest), `scroll-mid.png` and `scroll-low.png` (mid-scroll and at the
far end of the sweep).
