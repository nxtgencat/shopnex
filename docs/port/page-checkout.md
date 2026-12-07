# Phase 4 — page 5 of 9: Checkout

## What was done

The checkout page had no reference header at all: it rendered `.pg` + `.cr` and a heading missing from the design. It now
opens with the reference's `.ph.mesh`, `.crm` breadcrumb and `.disp.h1` "Checkout", then the `.two` grid, exactly as
temp/index.html 732 and 769–784.

The step content (address / shipping / payment) is the app's own logic and was **not** rewritten. What changed is presentation:

| Before | Now (reference) |
| --- | --- |
| `.pg` with `padding-top: var(--top)`, no page header | `.ph.mesh` + `.crm` + `.disp.h1` |
| `.cr` breadcrumb | `.crm` (the design's class) |
| "Where it goes" | "Delivery address" (the reference's heading) |
| Email → First name → Last name → Street address → Apartment → City → State/province → Country → PIN → Phone → Company | Full name → Last name → Phone → Email (optional, full width) → Address line (full width) → City → State → PIN code → Country select → Apartment (optional, full width) |
| `.fg` with no top margin | `.fg` with `margin-top: 20px` (the reference's own inline) |
| `<input>` for country | `<select>` (the reference's `.cs` control) |

## Measured against the reference (1280 × 900, one line in the cart)

| Box | Reference | Port | |
| --- | --- | --- | --- |
| `.ph` | h 284 | h 277 | −7 (title height) |
| `.ph .h1` | t 146, w 1190 | t 146, w 1190 | identical |
| `.two` | t 328, w **1190** | t 321, w **1190** | identical |
| `.card2#ckb` | w **665** | w **665** | identical |
| `.stk#sum` | w **475** | w **475** | identical |
| `.stp3` | 665 × 48 | 665 × 48 | identical |
| `.sx` | w 280 | w 280 | identical |
| `.fd` (two-column field) | w **298** | w **298** | identical |
| `.ar` actions | h 50 | h 50 | identical |

Every grid dimension matches. Heights differ only by content (a shorter "Checkout" title line).

## Not changed (correctly)

The three steps, per-step validation, the debounced quote, `checkout.complete`, the payment-method handling, the submit guard
and the error mapping are the app's own and were left alone. The design has no bearing on them, and the brief forbids touching
that logic.

## Decisions recorded

1. **"Full name" is two inputs.** The reference takes one name. The API's `checkout.complete` takes a single `name`; the app
   splits `firstName`/`lastName` for the address record. To keep the reference's first row without lying about the fields, the
   row is "Full name" + "Last name" — the labels say what the inputs actually are.
2. **"Apartment, suite (optional)" moved to the end** so the two-column rows pair the way the reference pairs them, and it is
   full width there, as the reference's `.fd.w` fields are.
3. **Tax row is conditional.** The reference prints no tax line; this shop has `taxes_included`, so the app shows
   "Tax (included)" with the real amount. Printing it is honest; hiding it would misreport the total's composition.

## Screenshots

`docs/port/evidence/4-checkout/` — `ref-1280-top.png` and `port-1280-top.png`.
