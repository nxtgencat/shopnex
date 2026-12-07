# Round 2 — the five reported defects

Each was reproduced in the browser, fixed, and re-checked. Screenshots are in `docs/port/evidence/6-final/`.

## 1. The bottom marquee did not scroll

**Cause.** `FooterMarquee` rendered the `.mq.alt > .mqt` markup with no animation at all — it was a static copy of the reference's
structure, not its behaviour. The home marquee scrolled because it uses the `Marquee` component; the footer had its own inert copy.

**Fix.** `FooterMarquee` is now `<Marquee words={ALT_WORDS} variant="alt" />`, the same component the home band uses: 1.1 px/frame,
wrapped at half the track, skewed by the smoothed Lenis velocity.

**Verified.** Desktop: `translate(-112.5px)` → `translate(-155.7px)` over 900 ms. Mobile (375 px): `-146.7px` → `-190.8px`.

## 2. The filter dropdown did not show its options

**Cause.** The reference's `.dd-l` is `opacity: 0; visibility: hidden; transform: translateY(-10px) scale(.97)` and only becomes
visible under `.dd.open` — the class goes on the *parent*. The port rendered the markup and never toggled that class, so every list
was in the DOM, in the accessibility tree, and permanently invisible.

**Fix.** New `useDropdown` hook (`src/components/ui/dropdown.tsx`) owns the class: toggle on the button, close on an outside
pointer, close on Escape (returning focus), and flip `.up` when there is not enough room below — the reference's own
`MutationObserver`, expressed as state. Both catalogue dropdowns now render through one `FilterDropdown` component.

**Verified.** Closed `class="dd"`; after a click `class="dd open"` with 4 options, the selected one dark and ticked. Screenshot:
`6-shop/dropdown-open2.png`.

## 3. Hardcoded icons, SVGs and glyphs

**Cause.** Three separate things: the icon registry was a bespoke inline-SVG set, the quantity steppers drew the characters `−` and
`+`, and the brand mark was a hand-written circle-plus-three-rects SVG. Several of those characters were also mojibake.

**Fix.** `lucide-react` (already a dependency) is now the only source of icons:

| Context | Before | Now |
| --- | --- | --- |
| Nav account / cart | bespoke SVG | `User`, `ShoppingBag` |
| Back arrow | bespoke `<path>` | `ArrowLeft` |
| Dropdown caret | bespoke `<path>` | `ChevronDown` |
| Selected tick | bespoke 12-unit path | `Check` |
| Close | bespoke `<path>` | `X` |
| Quantity steppers | text `−` / `+` | `Minus` / `Plus` |
| Brand mark | inline `circle` + 3 `rect` | `Layers` |
| Order tick | bespoke | `Check` |

One stroke grammar (1.75 at 24 px, tuned per context in `app.css`), one dependency. The tick's hidden state is `opacity` rather than
the reference's `stroke-dasharray: 14`, which was tuned to its own path length and left a visible fragment with the pack's check.

**Verified.** `.qty` contains two `<svg>` and the text `1` (`6-final/qty.png`); the add-to-cart row shows a lucide arrow
(`6-final/addtocart.png`); the cart line's close and stepper are icons (`6-final/cart-line.png`).

### Also: the mojibake your screenshots showed

The `â€¹` / `Ã—` glyphs were not a font problem — an earlier PowerShell edit in this port read the source as cp1252 and wrote it
back as UTF-8, several times. `scripts/port/repair-mojibake.mjs` reverses that pass by pass (cp1252, not Latin-1: the garbage
contains `'`, `—` and `™`, which have no Latin-1 byte) and reports anything it cannot undo. Every source file is now clean:

```
node scripts/port/repair-mojibake.mjs   →   0 files with lines still damaged
```

## 4. Checkout said "Email (optional)" though email is required

**Cause.** `validateCheckout` returns `errors.email = 'Enter your email'` when it is empty, but the label read "Email (optional)".

**Fix.** The label is `Email`.

**Verified.** The rendered field label is `EMAIL` with no qualifier (`6-final/checkout-fields.png`), and the validation still
requires it.

## 5. The how-it's-made section overlapped and the marquee cut through it

**Cause.** Two faults together:

1. The section was pinned with ScrollTrigger's `pin: true`, which reparents its target into a generated `pin-spacer`. That had
   already been worked around with an inner `.pin` wrapper — but `.how` is `height: 100svh` and the wrapper was `height: 100%`, so
   the pin measured a zero-height target. The spacer came out 0 px, the section unpinned immediately, and the next section scrolled
   up through it (your screenshot). Restoring the pin on the section fixed the height but brought back the `removeChild` crash on
   navigation, because the pinned node is one React owns.
2. The document was 3578 px instead of the reference's 7252 px, so there was no scroll distance for the steps at all.

**Fix.** No `pin`. The band is a `position: sticky` column inside a tall `.how-track` (420svh), and the timeline is scrubbed
against the track's `top top` → `bottom bottom`. The visual result is the reference's — the band holds while the steps change — and
nothing is reparented, so React's tree is never disturbed and navigation is safe. The step timeline is also normalised to the
number of headings: the reference's hard-coded positions assumed four steps and this merchant page has three, which made two steps
visible at once.

**Verified.**

| Scroll through the track | `.how` top | Step opacities |
| --- | --- | --- |
| start | 0 | 1.00, 0.00, 0.00 |
| +900 px | 0 | 1.00, 0.00, 0.00 |
| +1800 px | 0 | 0.00, 1.00, 0.00 |
| +2700 px | 0 | 0.00, 0.00, 1.00 |

The band holds at `top: 0` throughout; exactly one step is visible at each rest position. Screenshots: `6-home/how-step1.png`,
`6-home/how-mid.png`. The full navigation flow still passes with no `removeChild`.

## Re-verified after all five changes

```
pnpm --filter @shopnex/storefront-app typecheck   → clean
pnpm --filter @shopnex/storefront-app test        → 163 passing, 0 failing
console-audit.mjs                                 → no console errors
hydration-paths.mjs                               → 5/5 clean
flow-audit.mjs                                    → home → collection → product → add → cart, no errors
mojibake scan                                     → no damaged file
```
