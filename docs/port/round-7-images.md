# Round 7 — product photography in the hero, cards and product view

The reference gained a **v21** block for real product photography. Our `tokens.css` had been carried verbatim up to v20, so the
whole block was missing; the app showed cut-outs on the colour mesh everywhere. This round carries v21 across and wires each
surface to it.

## What the reference does, and what we did with it

The reference splits products into two kinds: a *photo* product (`ph:IMG`) whose image fills the tile edge to edge, and a
*cut-out* product whose image floats at 86% on the mesh. The switch is a `#ph` fragment on the image URL:

```css
img[src$="#ph"]{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0}
.tm img[src$="#ph"]{inset:-6%;width:112%!important;height:112%}
.tm:has(img[src$="#ph"])::after{display:none}    /* the baked shadow is no longer needed */
```

**Every image in this shop is a real product photograph**, so every one takes the photo treatment. Rather than repeating the
fragment at eight call sites, one helper adds it:

```ts
export function photoUrl(url: string): string {
  return url.includes('#') ? url : `${url}#ph`
}
```

The fragment is inert — browsers never send it, and the file API ignores it — so the URL still returns the same bytes. It is
also stable across renders, which matters because the server and the browser must emit identical markup.

## Surfaces covered

| Surface | Before | Now |
| --- | --- | --- |
| Hero | cut-out object on the mesh | full-bleed photo layer, `#hero.pm` |
| Shop header | colour mesh | dark photo band behind the title |
| Product view | cut-out in `.viewer` | photo stage, `.pv` + `.vimgs` |
| Shop / search tiles | 86% cut-out | `cover`, inset −6% |
| Collection cards | 86% cut-out | `cover` |
| Feature tiles (home) | 86% cut-out | `cover` |
| Cart drawer, cart page, checkout, order, payment, account | 78% cut-out | `cover` |
| Quick view | 70% cut-out | `cover` |

## The hero's photo layer

Ported from `INIT.home()` (temp/index.html 803–807):

- the layer fades up and a circle wipe opens from `50% 58%` to `150%` (1.15s `expo.inOut`);
- the frame pushes in from `scale 1.14` to `1.02` over 3.4s;
- the caption rises 14 px;
- the frame drifts against the pointer at `-Q.x*14 / -Q.y*9`, while a cut-out object drifts by 16/8 (they are separate paths);
- on mobile the caption is hidden and the frame is masked at 84%, exactly as the reference's media query says.

One structural detail mattered: the reference renders an **empty** `.stage` on a photo product. Keeping the old object in the
tree stacked a cut-out on top of the photo, which read as a floating bowl over the statue. The stage is now empty when the hero
is in photo mode.

## Bugs found and fixed while porting

1. **`.pv` applied twice.** It went on both `.viewer` and `.stage`, so the dark background and isolation were doubled. The
   reference puts `.pv` on the viewer and keeps `.stage` for layout. Fixed.
2. **The shop header had no contrast state.** Setting `.pf` alone cross-fades the photo in but leaves the breadcrumb and title
   in dark ink — nearly invisible on the photo. The reference sets `pf` **and** `dk` together; `.ph.dk` is what turns the title,
   breadcrumb and back button white. Both classes are now applied together.
3. **The quick view pinned its image to 70%** with an inline style, which fought the photo rule's `width:100%!important`. The
   inline style is gone.

## Verified

```
HOME      heroPm true, hero photo 6192×3480 loaded
          collection cards 3/3 #ph, cover
          feature tiles 3/3 #ph, cover
SHOP      header band present, opacity 1, image 1331×748, header 397 tall
PRODUCT   .pv present, 1 view, cover, stage 613×594, image 650×630
ZOOM      .zm true, transform scale(1.397), anchor --zx 70% --zy 30%
DRAWER    cart thumbnail #ph, cover
MOBILE    hero 375×800 full-bleed, caption hidden
          shop band 638×358, tile cover
          product stage 343×528, cover
          no horizontal overflow on any of the three
```

Tile hover, unchanged and still measured: tile `matrix(1.025, …, -9.99)` (lift + scale), image `translate(4.8, 3.2)` against the
pointer, glare opacity `0.974` at `--gx 20% --gy 30%`.

| Check | Result |
| --- | --- |
| `typecheck` | clean |
| `test` | 163 passing, 0 failing |
| `hydration-paths` | 5/5 clean |
| `flow-audit` | no errors |
| `console-audit` | no console errors |

Screenshots: `docs/port/evidence/6-images/` — `final-home`, `shop-header-fixed`, `final-product`, `final-drawer`, `mobile-hero`,
`mobile-shop`, `mobile-product`.

## One thing to know about the images themselves

The eleven cut-out PNGs (`wave-bowl-b5705e.png` and the rest) still have transparent backgrounds. Filling them with `cover`
shows the object on the mesh colour, which is correct — but they were drawn for the *floating* treatment, so they read as a
product on a coloured card rather than a full photograph. The uploaded Varahi photo shows what a real photograph looks like in
this treatment. Replacing the remaining cut-outs with photographs is a content change, not a code change: drop them in the admin
and every surface picks them up with no edit.
