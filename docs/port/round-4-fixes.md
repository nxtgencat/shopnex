# Round 4 — the navbar at sm and md

Both reports are caused by two reference rules that were written against the reference's *own* markup and silently misfire on
this one. `tokens.css` stays verbatim; the corrections are in `app.css`, at a higher specificity.

## 1. "Shop all" was missing at sm and md

**Cause.** tokens.css 201:

```css
@media (max-width: 1100px) { .cta { display: none } … }
```

The reference hides the button on every width under 1100 px. That is fine for the reference, whose pill carries the catalogue
link on its own; in this app it left sm (640) and md (820–960) with no way to reach the shop from the nav at all.

**Fix.** `.cta { display: grid }` from 480 px up.

480 is measured, not guessed. The button is 88 px wide; the nav's inner width minus the brand (113 px), the action group and its
gaps leaves:

| Width | Spare space | Button |
| --- | --- | --- |
| 375 | 61 px | hidden — no room |
| 414 | 4 px | hidden — too tight |
| 479 | 163 px * | hidden by the breakpoint |
| 480 | 68 px | shown |
| 640 | 228 px | shown |
| 900 | 535 px | shown |

\* At 479 px the spare figure is measured *without* the button in flow; adding it spends 88 px, which is why the breakpoint sits
at 480 rather than 414.

## 2. The icon and the title were missing at md

**Cause.** tokens.css 202:

```css
@media (min-width: 820px) and (max-width: 960px) { .brand span { display: none } }
```

The reference's `.brand` contains **one** span — the wordmark. This app's `.brand` wraps two: `.brand-mark` (the icon) and `.bn`
(the name). The rule therefore hid both, and between 820 and 960 px the nav had no logo and no name.

**Fix.** Both are restored inside that range.

The wordmark was checked for collision rather than assumed: the pill is absolutely centred and independent of the brand's width,
and the measured clearance between the brand and the pill is **151 px at 820** and **218 px at 960**. Nothing overlaps.

## Verified

Measured across the full range, asserting no child escapes the nav's box and the document does not scroll sideways:

```
320  brand 113  cta 0    gap   4
360  brand 113  cta 0    gap  44
375  brand 113  cta 0    gap  59
414  brand 113  cta 0    gap  98
479  brand 113  cta 0    gap 163
480  brand 113  cta 88   gap  68
520  brand 113  cta 88   gap 108
640  brand 113  cta 88   gap 228
768  brand 113  cta 88   gap 356
820  brand 113  cta 88   gap 458
900  brand 113  cta 88   gap 535
960  brand 113  cta 88   gap 593
1000 brand 113  cta 88   gap 631
1100 brand 113  cta 88   gap 727
1280 brand 113  cta 88   gap 900
```

No row reports overflow at any width. The active pill also still travels correctly at sm and md — at 900 px on `/` the "Home"
link is the one carrying `.on` and the highlight.

| Check | Result |
| --- | --- |
| `typecheck` | clean |
| `test` | 163 passing, 0 failing |
| `hydration-paths` | 5/5 clean |
| `flow-audit` | no errors |
| `console-audit` | no console errors |

Screenshots: `docs/port/evidence/6-nav/` — `sm-640`, `md-820`, `md-900`, `lg-1280`, the boundary pair `check-479`/`check-480`,
and `dark-900` (the nav over the hero).

## Note on the reference

Both rules are correct *for the reference*. They are not carried over unconditionally because this app's DOM and the reference's
differ in exactly two places: `.brand` has two spans, and a shop needs a persistent route to its catalogue. The design's own
values are untouched — same button, same sizes, same breakpoints — only the two `display` decisions change.
