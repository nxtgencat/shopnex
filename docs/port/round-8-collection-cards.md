# Round 8 — the collection card's photo state

The screenshot showed a collection card with the photograph covering only the left three quarters and a band of bare mesh down
the right, with dark text on it. Two separate faults, both from `.cat` rules written for a *cut-out*.

## 1. The photo did not reach the card's right edge

`.cat` (tokens.css 94) centres a cut-out that is 62% of the card:

```css
.cat img{position:absolute;left:50%;bottom:6%;width:62%;margin-left:-31%}
```

The reference's v21 overrides the image's `inset` and `width` for a `#ph` photo — but **not `margin-left`**. The photograph
therefore kept `margin-left: -31%`, which is **−119.7 px on a 386 px card**, and was drawn 120 px to the left.

Measured before and after:

| | before | after |
| --- | --- | --- |
| image box | 386 × 333 | 386 × 333 |
| `margin-left` | **−119.688 px** | **0 px** |
| left offset | **−120 px** | **0 px** |
| right offset | **+120 px** | **0 px** |

The rule that fixes it resets the margin only in the photo state, so a card that ever shows a cut-out keeps the design's
centring.

## 2. The label was dark on a dark photograph

tokens.css 570:

```css
.cat[style*="d1a45f"]{color:var(--ink);--sk:var(--ink)}   /* and e9a3ad, d9788a */
```

That rule exists because those three *mesh* colours are light, so the card's label switches from cream to ink to stay readable.
Behind a photograph the assumption is gone — the pixels under the label come from the image, not the mesh — and ink on a dark
subject is unreadable.

With a photo the card is dark by definition, so the label returns to the cream it starts with:

```css
.cat:has(img[src$='#ph']) { color: #fdf6f1; --sk: #fdf6f1 }
```

## 3. A scrim, because the mesh colour is not the backdrop any more

The reference's own photo treatment puts a radial from the lower-left over a tile. On a collection card the **title sits
top-left**, which that gradient leaves on bare pixels: fine over a dark photograph, weak over a light one — and the light-mesh
collections do show through, since a cut-out PNG painted with `cover` still lets its own colour field through.

The card now carries two scrims, one per corner that holds text, leaving the middle of the card (the subject) untouched:

```css
background:
  linear-gradient(180deg, rgba(18,5,7,.55) 0, rgba(18,5,7,.18) 26%, transparent 46%),
  radial-gradient(120% 90% at 0% 100%, rgba(18,5,7,.78), transparent 58%),
  linear-gradient(0deg, rgba(18,5,7,.5), transparent 42%);
```

The title, ordinal and count are lifted above it with `z-index: 2`.

Verified after the change: all three titles and counts read at full contrast, including over the pale Devotional and Anime
cards (`cats-fixed2.png`).

## Verified

```
desktop  card 386×333  image 386×333  left 0  right 0  margin 0px
mobile   card 343×300  image 343×300  left 0  margin 0px  no horizontal overflow
label    colour rgb(253,246,241) on every collection card
```

| Check | Result |
| --- | --- |
| `typecheck` | clean |
| `test` | 163 passing, 0 failing |
| `hydration-paths` | 5/5 clean |
| `flow-audit` | no errors |
| `console-audit` | no console errors |

Screenshots: `docs/port/evidence/6-images/cats-fixed2.png` (desktop) and `cats-mobile.png` (375 px).

## Pattern worth noting

This is the third defect in this port caused by the same thing: a reference rule drawn for a cut-out or a mesh, which the
reference's own photo path never exercises because its demo has exactly one photo product. `.tm img` and `.cat img` both set a
fractional width; both needed the margin reset; `.cat[style*=…]` needed the text colour re-deciding. Any further photo surface
should be checked for a stale margin, a stale width, and an inherited text colour.
