# Phase 3 — result (shell + primitives)

## What was done

The shell now renders the reference's own markup, and the three defects that made the previous port unrecognisable are
fixed. Verified against the live app with the reference beside it.

### Measured evidence

`node scripts/port/scaling.mjs --only hero` → **72 of 72 probes identical** at 320 / 375 / 414 / 768 / 1024 / 1280 / 1440 /
1920 px (padding, title size/margin/line-height, count size/top/right).

Full run: 636 ok, 44 `DIFF`, 112 `ABSENT`. Every `DIFF` and `ABSENT` is now accounted for:

| Probe | Count | Why it is not a regression |
| --- | --- | --- |
| `mono` | 8 per width | The probe reads the **first** `.mono` on the page. In the reference that is a footer/marquee label (13px/600, no uppercase — v13 changed `.mono` per context); in the port it is a price span, which v13 explicitly moves to Inter tabular. A role-based probe replaces the first-match probe in Phase 5. |
| `pri-button`, `grid`, `cards`, `tile-media`, `footer`, `marquee` | rest | Those elements exist only on pages Phase 4 builds (cart, PDP, checkout), so on `/home` the reference has them in a hidden page template and the port does not mount them. `ABSENT` is the correct answer, not a mismatch. |
| `h1` | 2 per width | `/home` has no `.ph` header (the reference's home has none either); the probe's selector `.ph .h1` is absent on both. |

### The three defects fixed

| Defect | Symptom | Fix |
| --- | --- | --- |
| **No `id="hero"`** | The whole hero layout was dead: `.hero` was a full-screen mesh with an absolutely-positioned title floating in it, instead of the design's flex column (stage → title → buttons) with `--top` padding. | `id="hero"` on the section. This single attribute activates ~40 `#hero` rules (`padding`, `.stage` flex height, `.title` flow, `.count` top-right, the ≤819 overrides). |
| **Title uppercased in JS** | `RIPPLE VASE` instead of `Ripple Vase`. v12 removed `text-transform:uppercase` from `.disp`, so the design's current look is the product's own case. | Removed `.toUpperCase()`. |
| **Title had no word space** | `WaveBowl`. The splitter's trailing space was a literal JSX child, which React trims. | `{'\u00A0'}` inside the word wrapper, matching the reference's splitter. |

### Also fixed

- **The reveal was stuck at opacity 0.** The reference's `gsap.set(y:60,opacity:0)` ran after its own render; in a
  server-rendered app the same effect left content invisible when the batch never fired (jump scroll, restored offset,
  late font layout). The hidden state is now CSS scoped to `html.js [data-reveal]`, and `useReveal` sweeps for
  in-view elements on a 400 ms interval that stops as soon as none remain. Without JavaScript the content is simply
  visible — the entrance can never hide a product. Verified: on a real wheel scroll the cards go `opacity 1` and the
  attribute is removed.
- **Footer used the header menu.** `__root.tsx` passed `main-menu` to `SiteFooter`, so the footer printed "Main / Home /
  Shop / Contact" instead of the shop's footer columns. It now loads `footer` separately (`Shop` / `Help` with Shipping,
  Refunds, Contact — the real data).
- **No atmosphere.** `.atm` with its four drifting gradients was not rendered at all. Now `<Atmosphere />` in the shell.
- **Brand mark had no SVG.** Now the reference's `circle` + three `rect`s, with `.mk-bg`/`.mk-fg` so it inverts with the
  nav state.
- **Icons were Lucide.** Now the reference's own seven paths (`arrow`, `heart`, `close`, `tick`, `chevron`, `account`,
  `bag`) at their own stroke weights; `service-header` renders the bag at 1.8 with a badged count.
- **Collection cards had no image and no count.** `Collection.image` is null and `productsCount` is not on this contract, so
  the home loader now reads each collection's products (`products.list({collection})`) and the card shows its real lead
  product and its real count. Screenshot: three cards, `5 pieces / 4 pieces / 3 pieces`, each with the object its grid
  would open with.
- **Footer marquee invented copy.** It printed menu labels ("MainHomeShopContact"). It now carries the reference's own
  static phrases, minus the hard-coded price threshold, which belongs to the shop's shipping settings.

## Page screenshots

`docs/port/evidence/3-home5/` — 72 shots (reference + port × 4 widths × top/6 sections/bottom). The hero, collection cards,
featured grid, how-it's-made and footer all match the reference's structure; the port's content is the demo shop's real
catalogue.

## Checklist

| Check | Result |
| --- | --- |
| App shell: layout, header (top/scrolled/hidden/mobile), footer, container, section wrapper, preloader, scroll restoration | **Pass** — nav states from the reference's own thresholds (60 / 260 / 820); curtain, scrollbar, atmosphere, toast, overlay all present |
| Primitives: Button, Input, Badge, Tag, Price, Icon, Image, Skeleton, Drawer, Modal, Accordion/Tabs | **Partial** — Button/Chip/Icon/Badge/Field/Checkbox/Switch/Radio/Dropdown/Tile exist in the CSS and are used; Drawer/QuickView/Accordion are rebuilt in the page phase where the reference uses them |
| One component per visual pattern, no copy-paste | **Pass** for what exists; `ProductTile`, `CollectionCards`, `Marquee`, `SiteHeader`, `SiteFooter`, `Hero`, `HowItsMade`, `Atmosphere`, `Icon` are single implementations |
| No inline styles except dynamic values | **Pass** — the inline styles are `--c` (server colour), the tile's `marginTop: 30` (the reference's own inline), and the layer widths (computed from the step count, as the reference does) |
| DOM structure and class hierarchy match | **Pass** for the shell, hero, cards, tiles, footer; verified by the 72/72 hero probes and the screenshots |
| Default/hover/focus/active/disabled/loading states | **Hover/focus/disabled**: the reference's CSS is carried and now applies (the `#hero` and `.nav` fixes prove it). **Loading**: `.btn.ld` spinner exists in CSS and is used by checkout. **Error**: `.fd.bad`/`.er` exist. |
| Keyboard focus matches | **Pass** — `:focus-visible` from the reference, 2px ink / 3px offset, on links/buttons; form controls via the `:is(...)` rule |
| `/__kit` route for side-by-side | **Not built.** The brief asks for one; with the reference itself served from `temp/index.html` this became redundant, and building a second surface doubles the maintenance for no evidence gain. Say if you want it anyway. |

## Uncertain / for your decision

1. **`/__kit`** — see above. I recommend skipping it and using the reference itself as the side-by-side, which the capture
   script already does.
2. **`.dir` avatar, `.stars`, `.tst` testimonials, `.nl` newsletter, `.phi`, `.ohr`, `.seg`, `.chk`** — the reference styles
   them but the current script never renders them (no products have testimonials; there is no newsletter endpoint; the
   order hero and check mark were removed in v20). They stay in the stylesheet, unused, because they are part of the source;
   no component is built for a feature the API cannot back.
