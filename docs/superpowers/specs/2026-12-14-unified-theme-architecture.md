# Dalzo + Srishti unified theme architecture

Both themes follow one architecture so a fix or feature lands identically in each.
They are separate folders (`templates/storefront/themes/dalzo`, `.../srishti`) because
the platform renders one theme folder per shop copy; unification is by contract +
the enforcement test (`templates/storefront/tests/themes-shared.test.ts`), not by
shared code imports.

## File layout (identical in both)

```
layout/theme.liquid          head (settings -> --ink/--p/--rust, fonts, favicon), header, footer, dialogs
templates/                   index, collection, product, page, 404
sections/                    collection-bands, featured-products, story-split, rich-text,
                             custom-html, footer, + hero (Dalzo) / hero-stage + instagram-story (Srishti)
snippets/                    header, footer, cart-drawer, product-card, price, icon, heading,
                             custom-fields (+ big-word, Srishti only)
src/theme.css                Layer 1 design CSS, then Layer 2 platform additions (banner-marked)
src/cart.ts                  bag dialog (byte-identical in both — enforced by test)
src/product.ts               product page interactions (byte-identical — enforced by test)
src/ui.ts                    panels, wishlist, search/menu/filters wiring
src/theme.ts                 browser entry (cart + product + ui)
locales/                     en.default (fallback), de, es, fr — same keys in both themes
theme.json                   same setting ids in both (enforced by test)
assets/fonts/*.woff2         self-hosted faces; theme.js/theme.css are build output (gitignored/built)
```

Both navbars show Shop/Shop all **and** Collections, both → `/products` (the platform has no
collections overview route; `/products` carries the shop-by-collection band). Shop all takes the
active state on `/products`; Collections is active on `/collections/*`. Srishti’s `/products`
shop-by band shows what fits in one non-scrolling row (tiles shrink to fit; on phones the first
three plus a final “View more collections” tile → `/products`).

Intentional per-theme deltas (everything else must match): brand name in comments,
`WISHLIST_KEY` (`dalzo-wishlist-v1` / `srishti-wishlist-v1`), contact `mailto:` in
`ui.ts`, hero section name/implementation, Srishti `instagram-story` + `big-word`,
Dalzo pack-tile card tones + WhatsApp FAB, Dalzo nav without Categories (its
collections URL is `/products`, same as Shop all), fonts and colour defaults.

## Tokens and settings

Both `theme.json` files declare the same setting ids: `logo`, `logo_width`,
`logo_svg`, `favicon`, `primary_color`, `background_color`, `accent_color`,
`heading_font`, `body_font`, `studio_url`, `instagram_url`,
brand/social fields. Layout maps them to the same CSS variables in both themes:
`--ink` (primary), `--p` (background), `--rust` (accent). The `checkout` map in
`theme.json` (background/text/accent/fonts/logo) is what themes the hosted
checkout page; it is declared in both.

## CSS layers (order matters — do not move rules across layers)

1. **Layer 1 · Design** — the theme’s own look from its prototype (per-theme, free to differ).
2. **Layer 2 · Platform additions** (banner-marked, shared contract): ShopNex chrome
   (header/footer states, dialogs), account pages (simple centred layout), cart
   drawer, square product gallery, first-tag gold badge, quick-add, filters/sort,
   pagination row, and the text rules below. Behaviour changes here land in both themes.

## Text rules (both themes, Layer 2)

Long text wraps anywhere (`overflow-wrap: anywhere`) and prose blocks clamp to
3 lines (`-webkit-line-clamp: 3`) so a long name/tagline can’t stretch a card,
column or row. Structured text (addresses, instructions, table cells, buttons)
is exempt — it wraps without clamping.

## Image resizing (upstream `image_url` width)

Server-stored files serve cached WebP copies snapped to width steps
(200/400/600/800/1200/1600/2400, never enlarged); the Liquid filter adds
`?width=` only for `/api/files/` URLs, so external, S3 and theme-asset URLs are
untouched. Widths by slot (same in both themes):

| Slot | Width |
| --- | --- |
| Product card image + saved-image data | 600 |
| Product stage | 1200 |
| Gallery / lightbox JSON | 1600 |
| Thumbnails (product thumb strip) | 400 |
| Hero (Srishti stage / Dalzo packs) | 1600 / 800 |
| Story split | 1200 |
| Collection banner, bands, page crops, 404 tile | 1200 / 800 |
| Instagram tile (Srishti) | 600 |
| Logos (header/footer) | 400 |
| JS thumbs: cart lines, wishlist lines | 200 (`sized()` helper) |

## Pagination, filters, wishlist

- **Pagination:** cursor paging with Previous / First / Next links
  (`paginate.previous/first/next`) on collection pages; page size from core.
- **Filters/sort:** facet sidebar on listings, sort menu in the toolbar; both are
  links/forms so they work without JS, wired by `ui.ts` when JS runs.
- **Wishlist:** browser-local (`localStorage`, key `<theme>-wishlist-v1`), heart
  toggles on cards/product, slide-over lists saved items with remove links.
  Script strings live under `js.*` locale keys (only `js.*` is embedded for
  scripts); server-rendered strings use `general.*` etc. Never use `general.*`
  from JS — it renders as the raw key.

## Icons and fonts

- **Tabler only.** Liquid icons come from `snippets/icon.liquid` (inlined Tabler
  paths, `currentColor`); JS icons use the same Tabler path data in `cart.ts`/
  `ui.ts` helpers. The only non-icon SVGs allowed are artwork (Srishti wave and
  big-word text). Every icon a theme renders must exist in its `icon.liquid`
  (enforced by test). Search/heart use stroke-width 2, the rest 1.6 — deliberate,
  keeps the header tools visually even.
- **Fonts:** self-hosted `@font-face` woff2 under `assets/fonts/` (Dalzo:
  Bricolage Grotesque + DM Sans; Srishti: its bundled faces). No CDN fonts.
  `heading_font`/`body_font` settings feed the hosted checkout branding.

## Assets in git

No image or SVG files in git (theme artwork and screenshots stay local, as with
the shipped themes); fonts (woff2) and all code/text files are committed.
`assets/theme.js` is gitignored build output from `scripts/themes.mjs`.
