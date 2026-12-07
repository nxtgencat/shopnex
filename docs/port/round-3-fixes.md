# Round 3 — arrow direction and stepper alignment

## 1. The back arrow pointed right, and the "Next piece" arrow pointed left

**Cause.** The reference draws a **right**-pointing arrow everywhere and mirrors it only where it needs to point back:

```css
.back svg { transform: scaleX(-1) }
```

This port replaced that inline SVG with the icon pack, choosing `ArrowLeft` for the back control. The reference's
`scaleX(-1)` was still in the stylesheet, so the already-left-pointing icon was mirrored back to the right — the arrow in the
breadcrumb pointed at "HOME / SHOP" instead of away from it.

The hero's "Next piece" button had the same name (`arrowLeft`, from the earlier role rename) and therefore also pointed left,
even though its glyph has no `.back` ancestor and was never mirrored.

**Fix.**

- `.back svg { transform: none }` in `app.css`, cancelling the reference's mirror now that the icon is a real `ArrowLeft`.
- The hero button uses `arrowRight`, which is what the design means by "next".

**Verified.** `.back svg` computed `transform: none`; the breadcrumb arrow points left at 1280 and at 375 px
(`6-final/back-arrow.png`, `6-final/back-mobile.png`); "Next piece" points right (`6-final/hero-buttons.png`).

**Inventory of every arrow after the fix:**

| Place | Icon | Direction |
| --- | --- | --- |
| Breadcrumb back (shop, product, cart, checkout, account, order, page) | `ArrowLeft` | ← |
| Hero "Next piece" | `ArrowRight` | → |
| Primary button's disc (`::after`) | the reference's own SVG | → |

## 2. Buttons were not aligned the same in the product page and the cart drawer

**Cause.** Not a size difference — the two steppers are correctly different by design (`.qty` is 46 px tall with 42 px buttons,
`.sm` is 40 px with 40 px buttons; both match the reference's own values). The inconsistency was **inside** each button: the
reference centres the characters `−` and `+` with the line box, and an `<svg>` has no line box. A block-level icon with no
alignment sat at the top-left of its button, so the two steppers placed their glyphs differently depending on font metrics.

**Fix.** `.qty button, .sm button { display: grid; place-items: center }` in `app.css`, so the glyph is optically centred at either
size.

**Verified numerically** (product page, 1280 px):

```
.qty button       x 703  w 42  h 44  display grid  place-items center
.qty button svg   x 716  w 15  h 15      → 703 + (42 − 15) / 2 = 716.5
```

and visually: `6-final/qty2.png` (product) and `6-final/sm2.png` (drawer) now centre identically.

## Re-verified

```
typecheck         clean
test              163 passing, 0 failing
flow-audit        home → collection → product → add → cart, no errors
hydration-paths   5/5 clean
```
