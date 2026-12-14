# Dalzo Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the registered `dalzo` storefront theme from `temp/Dalzo-Balanced.html` to the same contract as Srishti.

**Architecture:** Prototype custom CSS verbatim in `src/theme.css` (Tailwind-scanned) plus proven platform additions; Liquid templates/sections mirror the prototype’s chapters with real catalogue data; Srishti’s generic JS (`product.ts`, Tabler `icon.liquid`, heading/price snippets) reused.

**Tech Stack:** Liquid, Tailwind v4 (theme build), TypeScript (theme scripts), node:test storefront suite.

**Spec:** `docs/superpowers/specs/2026-12-13-dalzo-theme-design.md`

## Global Constraints

- No baked product/category photos; hero/story illustrations are editable image settings defaulting to extracted prototype artwork.
- First-tag gold overlay badge on cards and product gallery; no PLA badge, no WhatsApp FAB.
- Text safety rules from Srishti carry over: wrap-anywhere + max-3-lines clamp, square product gallery, Previous paging.
- Heavy commands via the OpenChamber gate; dev servers (`:3000`, `:4321`) already running — do not restart; commits only when asked.

## Review Focus

- Hero illustration extraction: `field` is a wide 1983×793 webp used as CSS background — confirm it is the landscape+pals artwork and crops acceptably as `background-size: cover`.
- Prototype CSS class names vs template classes: every class the templates emit must exist in the extracted CSS or the appended platform blocks (check header, cards, product, dialogs).
- Locale parity: only used keys in en.default; translations keep placeholders and key sets equal across de/es/fr.
- Brand-settings contract (logo, favicon, socials) for the newly registered theme.
- Mobile: header pill, hero, bands, cards, product gallery stacking.

---

### Task 1: Extract assets and CSS base

**Files:** create `templates/storefront/themes/dalzo/assets/fonts/dm.woff2`, `assets/hero.webp`; create `src/theme.css` (Tailwind import + prototype custom CSS with font-face pointing at the file); remove stale `assets/theme.css`/`theme.js` (rebuilt by `themes.mjs`).

- [ ] Decode `images.field` → `assets/hero.webp`; decode DM woff2 → `assets/fonts/dm.woff2`.
- [ ] Extract style block 2 → `src/theme.css` body after `@import 'tailwindcss' source('../');`, replacing the DM data-URI `@font-face` with the file reference; prettier-format.
- [ ] Append platform blocks: square gallery, tag badge, wrap/clamp rules, `.sx-account` styles (from Srishti), Dalzo card tint cycle.

### Task 2: theme.json + locales

**Files:** create `theme.json`, `locales/{en.default,de,es,fr}.json`; modify `themes/index.json` (append `dalzo`).

- [ ] Settings mirror Srishti’s brand block (logo, logo_svg, favicon, favicon_svg, brand_word `Dalzo`, logo_width, socials, copyright, studio/collections URLs, checkout fonts DM Sans default) adapted to Dalzo.
- [ ] Sections: header/footer globals, hero, collection-bands, featured-products, story-split, rich-text, custom-html; default home/static pages like the prototype chapters.
- [ ] Locales from Srishti’s files pruned/adjusted to keys the Dalzo templates use; prototype copy for story/faq/product chrome.

### Task 3: Layout, header, footer, dialogs

**Files:** create `layout/theme.liquid`, `snippets/header.liquid`, `snippets/footer.liquid`, `snippets/cart-drawer.liquid`; copy `snippets/icon.liquid`, `heading.liquid`, `price.liquid` from Srishti.

- [ ] Header: floating pill, brand (logo_svg/logo/brand_word), nav (Shop all, Categories, Our story, FAQs), search/wishlist/account/basket tools, mobile menu dialog.
- [ ] Footer: dark green, brand+socials column, link columns (blocks or defaults), copyright + back-to-top. No newsletter block.
- [ ] Layout: favicon precedence, dialogs (search, wishlist, menu), cart drawer, no FAB.

### Task 4: Sections and templates

**Files:** create sections (hero, collection-bands, featured-products, story-split, rich-text, custom-html), `snippets/product-card.liquid`, templates (index, collection, product, page, 404).

- [ ] Product card: pastel tint tile, contained photo, gold first-tag overlay, heart, name, vendor/tag line, price, quick-add.
- [ ] Product template adapted from Srishti’s (gallery+tag overlay, title/description/price, variants, accordions incl. storage, recommendations); collection template with toolbar/filters/sort/paging.
- [ ] Page handles `our-story`/`faqs` with prototype copy fallbacks like Srishti.

### Task 5: JS

**Files:** create `src/product.ts` (copy Srishti verbatim), `src/ui.ts` (adapted copy: dialogs, drawer, wishlist, reveals, filters, accordions, back-to-top, scroll restoration; no hero cycler/header-cover).

### Task 6: Verify

- [ ] `node scripts/themes.mjs` + storefront `pnpm test` green (incl. brand-settings/locales over dalzo), `pnpm themes:compat` additive.
- [ ] Screenshots desktop+mobile (home, collection, product, our-story) vs prototype; fix class/CSS mismatches.
- [ ] Editor smoke via settings sanity (sections render from defaults with empty catalogue states guarded).
