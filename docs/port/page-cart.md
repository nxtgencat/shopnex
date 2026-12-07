# Phase 4 — page 4 of 9: Cart

## What was done

The cart page is the reference's `.ph` header + `.two` grid (temp/index.html 731, `cartPage()` 748): the lines in a card on the
left, the summary in a sticky `aside.card2.stk` on the right, and the mobile `.sbar` total bar. It is client-rendered on
purpose — the cart token is browser-held, never sent to the server.

## Measured against the reference (1280 × 900, one line in the cart)

| Box | Reference | Port | |
| --- | --- | --- | --- |
| `.ph` | h 284 | h 272 | −12 (one-line title vs the demo header block) |
| `.two` | w **1190** | w **1190** | identical |
| `.two .card2` | w **665** | w **665** | identical |
| `.two aside` | w **475** | w **475** | identical |
| `.dskt` (desktop actions) | 421 × **104** | 421 × **104** | identical |
| `.ci` (cart row) | w **611** | w **611** | identical |
| `.tot` | w 421 | w 421 | identical |
| `.sbar` | mobile only | mobile only | identical |

Widths — the part of a layout that a grid decides — are identical throughout. Height differences are content: this port has no
free-shipping progress bar (see below) and a different product name length.

## What is identical to the reference

- `.ph` mesh header with breadcrumb and "Your cart".
- `.two` 1.4fr/1fr grid, `.card2` surfaces, `.stk` sticky summary, `.dskt` action pair, `.sbar` mobile bar.
- `.ci` lines: 76 px mesh thumbnail, `.ch2` name + `.rm` remove, `.mono` variant line, `.sm` stepper, price.
- `.tot` subtotal/shipping/total with the rule above the last row.
- `.empty` for the empty cart, with the design's own copy voice.

## Decisions recorded

1. **No "₹X away from free shipping" bar.** The reference computes it from a hard-coded ₹1,999 threshold. This app's rule
   (documented in `lib/domain/cart.ts`) is that `ShippingRate` exposes only the price already priced for the cart, so the
   cart says "Free shipping unlocked" or names the cheapest rate — it never invents a distance. The `.fs`/`.fsn` CSS stays;
   the bar renders only when the rate list actually proves the state.
2. **The discount field is kept** (it is in the app already and the API supports it), styled with the reference's `.f` form
   and `.lnk` remove link.
3. **An unavailable line is shown, not dropped** — with a reason and a remove control — so a shopper cannot check out believing
   they bought something the shop no longer has. This is the app's own invariant and does not conflict with the design.

## Screenshots

`docs/port/evidence/4-cart/` — `ref-1280-filled.png` and `port-1280-filled.png` (one line in the cart), plus the port at four
widths from the capture run.
