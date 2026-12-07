# Round 10 — the shop's real brand

The navbar, footer, curtain, page title and browser tab now all carry Srishti Artlier's own identity, taken from the two SVG
files you supplied rather than from a generic icon.

## What was used, and what was not

You gave two files, and they do different jobs:

| File | Content | Used for |
| --- | --- | --- |
| `srishti-logo-icon.svg` | the flame/lotus glyph, 0.648:1 | the navbar mark, all favicons, the app icon |
| `srishti-brandmark.svg` | the script wordmark "Srishti / ARTLIER", 1.87:1 | the social card, the social card only |

**The script wordmark cannot go in the navbar.** It is one continuous calligraphic stroke; at the bar's 26 px height its counters
close and it reads as a squiggle. I rendered it at 26, 34 and 44 px and looked before deciding — the icon stays legible down to
16 px, the wordmark does not. The navbar therefore uses **icon + name**, which is the same relationship the logo draws, minus the
part that cannot survive the size.

## The mark

`src/components/brand-icon.tsx` holds the flame's four paths at the logo's own coordinates and viewBox. It is inline rather than an
`<img>` for one reason: it has to take `currentColor`, because the nav inverts to cream over a dark section and an `<img>` cannot
follow. The logo's two rose tones become one colour at two opacities, which keeps the layered petal reading.

The name is set in the design's display face (Bricolage Grotesque, 800) because the design's `.brand` is that face, and in its
natural case — the logo's wordmark is mixed case, and uppercasing it would neither fit nor match.

The mark's box is the flame's own proportion (22 × 34) rather than the square the old icon had, because the glyph is tall and
narrow; a square box would leave it swimming.

## The name

The name is **server data** (`shop.name`), which is why nothing in the storefront had to be edited to change it: the nav, footer,
curtain word and page titles all read that one field. The database row and the demo seed said `Layered`, the reference's fictional
shop, so both were updated:

```
shops where id = 'default'
  name              Layered  ->  Srishti Artlier
  seo_title         Layered — printed décor…  ->  Srishti Artlier — printed décor…
  seo_description   …Layered is a small studio…  ->  …Srishti Artlier is a small studio…
```

`apps/storefront/scripts/seed-demo.ts` was updated the same way (7 occurrences → 0), so a fresh install seeds the real name.

**One thing deliberately left alone:** `layered.customer-token` and `layered.cart-id` in `src/lib/auth.ts`. Those are storage keys,
not brand text — renaming them would sign every visitor out and empty every cart for no visible gain.

## The favicon, and the rest

All generated from the icon SVG by `scripts/port/brand-favicon.mjs`:

```
public/static/brand/
  srishti-icon.svg         the master, 1.6 KB (C2PA metadata stripped)
  srishti-wordmark.svg     the script wordmark, from your file
  favicon-16.png           457 B
  favicon-32.png           902 B
  favicon-48.png           1.4 KB
  favicon-192.png          5.9 KB
  favicon-512.png          17 KB
  apple-touch-icon.png     180×180, opaque
  og-image.png             1200×630, the wordmark on the design's cream with the accent rule
  site.webmanifest         name, colours, the three icon sizes
```

The mark is rose on cream, not a transparent glyph: a transparent flame disappears on a dark tab bar.

`__root.tsx` now emits the icon links, the manifest, the theme colour, and Open Graph / Twitter tags whose `og:site_name`,
`og:title` and `og:description` come from the shop's own name and SEO fields — so a link preview of this shop says Srishti
Artlier rather than "Shop".

## The layout had to follow the name

"Srishti Artlier" is 152 px at 19 px, where "LAYERED" was 113 px. That broke two measurements taken against the old brand, and
both were re-derived rather than guessed:

**The bar at phone widths.** The name now steps down twice — 16 px below 820, 14 px below 390 — because a two-word name broken
across lines in a 52 px bar is worse than a smaller lockup.

**"Shop all".** With that step applied, measured spare is:

| Width | Spare with the button | Result |
| --- | --- | --- |
| 320 | −27 px | hidden |
| 340 | −7 px | hidden |
| 360 | +2 px | hidden (no headroom) |
| **375** | **+10 px** | **shown** |
| 390 | +8 px | shown |
| 414 | +32 px | shown |
| 480 | +98 px | shown |

The cutoff is 375 px, the common phone. Below it the menu panel's own Shop link carries the catalogue.

## Verified

```
320–1280 (12 widths)   no collision, no wrap, no horizontal overflow
brand                  152 px desktop, 131 px at 820, 114 px below 390
icon                   22×34, four paths, colour rgb(43,13,20) (flips to cream in the dark nav)
title                  "Srishti Artlier — printed décor, devotional pieces and figures"
footer                 "Srishti Artlier" / "© 2026 Srishti Artlier"
icons in head          svg + 32 png + 16 png + apple-touch + manifest
og tags                site_name, title, description, type, image
all 9 brand assets     200 OK
```

| Check | Result |
| --- | --- |
| `typecheck` | clean |
| `test` | 163 passing, 0 failing |
| `hydration-paths` | 5/5 clean |
| `flow-audit` | no errors |
| `console-audit` | no console errors |

Screenshots: `docs/port/evidence/6-brand/` — `nav-1280`, `nav-375`, `nav-hero-375`, `nav-menu-375`, `srishti-assets`,
`srishti-sizes`, `brand-desktop`, `brand-mobile`.

## If you want the script wordmark in the bar after all

It can work at one size only: 34–44 px tall, where the counters survive — which means a taller bar than the design's 56–64 px, or
the wordmark standing alone in the hero rather than in the nav. Say the word and I will show you both before changing anything.
