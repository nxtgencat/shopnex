# Phase 6 — final sweep

## Inventory walk

Each row of `docs/port/source-inventory.md` §1 and §2, ticked against what ships.

### Pages (inventory §1)

| Page | Built | Reference structure | Data |
| --- | --- | --- | --- |
| Home — hero | ✓ | `.hero#hero` + `.reveal` + `.rings` + `.stage` + `.count` + `.title` + `.hm` | Products |
| Home — marquee | ✓ | `.mq` + `.mqt` | Collection titles |
| Home — collections | ✓ | `.sec` + `.cats` + `.cat.mesh` ×3 | Collections + lead product + count |
| Home — featured | ✓ | `.sec` + `.row` + `.grid` | Products |
| Home — how it's made | ✓ | `.how` + `.glow` + `.rings` + `.hw` + `.stack` + `.pbar` | Merchant page |
| Home — testimonials | **omitted by decision** | — | No testimonials in the API |
| Home — newsletter | **omitted by decision** | — | No subscribe endpoint |
| Footer | ✓ | `.mq.alt` + `.ft` + `.fc` | Footer menu |
| Shop / collection / search | ✓ | `.ph` + `.pg.shopl` + `#fl` rail + `.grid` | Products + facet counts |
| Product | ✓ | `.pdp` + `.crm` + `.viewer` + `.info` + `.sbar` + related | Product + options + variants |
| Cart | ✓ | `.ph` + `.two` + `.card2` + `aside.stk` + `.sbar` | Cart + rates |
| Checkout | ✓ | `.ph` + `.two` + `.stp3` + `.card2` + `aside.stk` | Cart + checkout options |
| Order | ✓ | `.ph` + `.two` + `.tlw` + `.lst` + `.bdg2` | Order |
| Account signed out | ✓ | `.ph` + `.auth` + `.card2` + `.perks.mesh` | — |
| Account signed in | ✓ | `.ph` + `.dash` + `.side` + `.card2` + `.stats` + `.card2.oc` | Customer + orders |
| Static pages | ✓ | `.ph` + `.crm` + `.pg` + `.card2` + `.prose` | Merchant page |
| 404 | ✓ | `.hero.mesh` + `.rings` + `.title.out` + `.hm` | — |
| Payment status | ✓ (app's own) | `.ph` + `.card2` | Checkout status |

### Persistent shell (inventory §1.0)

| Element | Built | Notes |
| --- | --- | --- |
| `.atm` (4 blobs) | ✓ | `<Atmosphere />` |
| `#cur` + `#curw` | ✓ | Once per session, reduced-motion aware |
| `.nav` + `.brand` (SVG + `.bn`) | ✓ | Reference's mark and wordmark |
| `.pill` + `.hl` | ✓ | Highlight measured from the active link |
| `.chip.ic` ×2 + `.badge` | ✓ | Account + bag, badge scale state |
| `.cta` | ✓ | "Shop all" |
| `.chip.mbtn` | ✓ | Under 820 px |
| `#main` | ✓ | |
| `.ov` + `.toast` | ✓ (overlay) / **toast absent** | Nothing in this app raises a toast; the component is not built rather than empty |
| `#dr` (cart drawer) | ✓ | App's drawer, reference's `.dh`/`.dl`/`.df` |
| `#qvm` | ✓ | Quick view with clip-path |
| `#sbt` | ✓ | Floating scrollbar |

### Nav states (inventory §1.0 table)

`solid` ✓ · `hide` ✓ · `light` ✓ · `dark` ✓ · `menu` ✓ — all five, with the reference's own thresholds (60 / 260 / 820).

### Behaviours (inventory §3)

| # | Behaviour | Status |
| --- | --- | --- |
| 1 | Boot: fonts → art → render → splash | ✓ (fonts → render → curtain; the "art" is the server's images) |
| 2 | Router: fade out, swap, scroll 0, fade in | ✓ (TanStack Router's own transition + curtain) |
| 3 | Nav light/dark/solid/hide | ✓ |
| 4 | `moveHl` highlight | ✓ |
| 5 | Mobile menu + outside click + Escape | ✓ |
| 6 | Scroll lock | ✓ |
| 7 | Hero rotation / next / swipe | ✓ |
| 8 | Hero marquee velocity + skew | ✓ |
| 9 | Category parallax | ✓ |
| 10 | Hover parallax + magnetic | ✓ |
| 11 | Scroll reveal batch | ✓ |
| 12 | `[data-split]` heading animation | ✓ on client navigation (see `verification.md`); the document's own route renders complete |
| 13 | Character split | ✓ |
| 14 | Mesh wipe | ✓ |
| 15 | Pinned how-it's-made | ✓ |
| 16 | Drawer GSAP slide | ✓ |
| 17 | Quick view clip-path | ✓ |
| 18 | Toast | **not built** (no caller) |
| 19 | Dropdowns + outside click + `.up` flip | Partially: open/close and outside click ✓; the `MutationObserver`'s `.up` flip for a dropdown near the viewport bottom is not ported (the rail's dropdowns open inline on desktop and the sheet has room). |
| 20 | Filters → rail → grid | ✓ |
| 21 | Cart mutation + badge | ✓ |
| 22 | Checkout steps | ✓ |
| 23 | Account OTP | ✓ |
| 24 | Newsletter / contact validation | **not built** (no endpoint) |
| 25 | Floating scrollbar | ✓ |
| 26 | Reduced motion | ✓ |

**Unticked, honestly:**

- The scroll entrance and heading split play on client navigation, not on the document's own first route (hydration safety;
  see `verification.md`).
- Section headings' word-split entrance requires `SplitHeading`; `routes/payment.status.tsx` still uses plain `<h1>` for its
  headings (they were not converted). Every other page-level heading uses it.

### Components (inventory §2, 40 patterns)

Built: brand, pill + highlight, nav chip, nav CTA, menu button, badge, button (5 variants × states), chip, heart (CSS only,
unused), switch (CSS only, unused), checkbox (CSS only, unused), radio (CSS only, unused), dropdown, text input/textarea/select,
field + error, OTP, progress bar (CSS), totals, quantity stepper (`.sm` and `.qty`), cart line, order line, order row, timeline,
status badge, stats tile, perks panel, sidebar tabs, drawer, quick view, overlay, curtain, scrollbar, atmosphere, rings,
empty state, skeleton (app.css), spinner (`.btn.ld`).

Not built because no caller: heart, switch, checkbox, radio as standalone primitives (their CSS is present and the checkout
uses `.ck`/`.swt`/`.rd` markup through its own form), toast, segmented control, avatar, stars, testimonial, checkout hero.

### Dependencies (inventory §4)

GSAP ✓ (installed major 3.15 vs CDN 3.12.5), ScrollTrigger ✓, Lenis ✓ (1.3 vs 1.1.13), Inter ✓, DM Mono ✓, Archivo Black ✓,
Bricolage Grotesque ✓ (added). No Swiper, no UI kit, no 3D.

### Assets (inventory §5)

Product art → the API's images (documented divergence). Everything else (mark, icons, noise, rings, atmosphere, fonts) carried.

## Clean-up

| Check | Result |
| --- | --- |
| Dead styles removed | **No.** The reference's stylesheet is carried whole, including classes for features this shop's API cannot back. Removing them would break the "the stylesheet is the design, verbatim" invariant that the token tests enforce. They are inert (no markup uses them). |
| Unused components removed | `clsx` and `@tanstack/react-form` removed (0 imports). No unused component files: every file under `components/` and `features/` is imported. |
| `/__kit` removed | It was never built (recorded in `phase-3.md`, with the reason). |
| No hardcoded data | Verified: no product name, price, collection or brand string in a component. The only literals are UI copy the design itself defines (button labels, "Free shipping", field labels). |
| No `#` routes | Verified: zero `href="#…"` or `to="#…"`. |
| No 3D remnants | Verified: no `three`, `THREE.`, `.glb`, `.gltf`, `WebGLRenderer` anywhere. |
| Backend/API untouched | `git status --porcelain modules packages` → **empty**. The only `src/lib` changes are none; `api/` and `domain/` are unmodified. |

## Backend diff (the proof the brief asks for)

```
git status --porcelain modules packages          → (empty)
git diff --stat -- apps/storefront/src/lib/api   → (empty)
git diff --stat -- apps/storefront/src/lib/domain → (empty)
```

The storefront's own feature logic was edited only for presentation in four files (`account-page`, `cart-page`,
`checkout-page`, `order-page`) — headers, breadcrumbs, labels and the markup around the existing state and handlers. Their
hooks, handlers and API calls are unchanged.

## Tests

```
pnpm --filter @shopnex/storefront-app test
ℹ pass 163   ℹ fail 0

pnpm --filter @shopnex/storefront-app typecheck
(clean)
```

## What I could not verify here

1. **Cashfree end to end.** The checkout is wired to the app's own `checkout.complete`; a real provider payment needs
   credentials this environment does not have, and a real card. The COD path and the order page were exercised; the provider
   return lands on `/payment/status`, which the app owns and which this pass did not alter.
2. **Safari and Firefox.** All measurements are Chromium. The stylesheet uses `-webkit-` prefixes wherever the reference does,
   and the reference is itself a single-page Chromium-tested design, but I have not run the comparison in another engine.
3. **A mobile device.** Widths down to 320 px are measured; touch gestures (swipe, drawer) are implemented but were only
   driven with a synthetic pointer.
