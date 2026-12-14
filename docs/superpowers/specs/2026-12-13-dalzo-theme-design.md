# Dalzo theme — design

**Intent.** Build a second registered storefront theme, `dalzo`, from the single-file
prototype `temp/Dalzo-Balanced.html` (“Dalzo — Everyday pantry staples”), to the same
contract as the Srishti theme: pixel-faithful to the prototype, driven by real catalogue
data, merchant-editable in the theme editor, all native routes covered.

**Prototype.** One HTML file: Tailwind-compiled utilities + a custom CSS block and a JS
SPA (home, shop, product, story/FAQ pages, cart, account, sign-in, orders). Home: floating
pill header, illustrated field hero (“Everyday goodness.”), Shop by category tiles, Pantry
favourites cards on pastel tiles, Our story split, dark-green footer. Fonts: DM (embedded
woff2). Palette: cream `#fffbf1`, warm ink `#25190f`, terracotta `#bc3e17`. Images: a JS
`images` map — `field` (wide hero illustration), `c0–c3` (category bowls), `0–11` (product
packshots).

**Approach (chosen): mirror the Srishti build against this prototype.**
- New theme at `templates/storefront/themes/dalzo/`, registered last in `themes/index.json`.
  The existing folder (empty dirs + stale built assets) is replaced.
- `src/theme.css`: Tailwind import + the prototype’s custom CSS verbatim (its `@font-face`
  DM data-URI becomes `assets/fonts/dm.woff2`), then platform additions proven on Srishti,
  adapted to Dalzo’s variables: square product gallery, gold first-tag overlay badge,
  wrap-anywhere + max-3-lines text rules, account-page (`.sx-account`) styles, collection
  toolbar/pagination already in the prototype CSS where present.
- Sections from the prototype chapters: hero (background-image setting defaulting to the
  extracted `field` illustration, heading/text/CTA), collection bands (manual blocks or
  automatic stocked collections with photos, cap 4, empty ones skipped), featured products
  (“Pantry favourites”: heading, collection picker, limit), story split (image setting
  defaulting to the extracted illustration, eyebrow/heading/text/link), rich-text,
  custom-html. Footer/header are global sections like Srishti’s.
- Templates: index, collection (toolbar, filters dialog, sort, grid, First/Previous/Next
  paging), product (square gallery with tag overlay, title → description → price, variants,
  quantity, accordions, recommendations), page (generic + `our-story`/`faqs` handled like
  Srishti’s special pages, copy from the prototype), search via collection, 404, core
  account pages.
- Cards: pastel picture tile (tints cycle by card index, photo contained like a packshot),
  wishlist heart, name, first-tag gold overlay badge, price, quick-add. No baked product
  or category photos — catalogue media only; only the hero/story illustrations are theme
  assets (both overridable by image settings).
- Icons: the Tabler inline set already in Srishti’s `icon.liquid`, reused verbatim.
- JS: `product.ts` verbatim from Srishti (generic); `ui.ts` adapted (dialogs, cart drawer,
  wishlist, reveals, filters, footer accordions, back-to-top, manual scroll restoration;
  no hero cycler or header-cover sync — Dalzo’s header is a static floating pill).
- Locales en/de/es/fr: prototype copy as defaults; keys only where templates use them
  (the locale parity tests enforce this).
- No WhatsApp FAB (not in the Dalzo prototype; Srishti-specific), no PLA badge (food
  products; the gold tag badge covers the tagging story).

**Rejected:** rebuilding Dalzo as a JS SPA inside the theme (breaks native routing/SEO/
checkout); copying Srishti’s CSS wholesale (its crimson/gold identity would fight Dalzo’s
palette — variables align, but layout rules are the prototype’s own).

**Constraints:** existing platform contracts only — `product`/`collection` setting types
with fills where useful (featured/bands pickers stay simple), `paginateLinks` Previous
paging, whole-amount money formatting, 100k setting-value limit. Dev servers already
running (`:3000`, `:4321`); heavy commands via the gate; commits only when asked.

**Verification:** themes build; storefront suite (incl. brand-settings and locale parity
over all registered themes) green; `themes:compat` additive; screenshots desktop+mobile
(home, collection, product, story page) compared against the prototype.
