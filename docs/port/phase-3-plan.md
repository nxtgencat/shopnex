# Phase 3 plan — shells and primitives

The reference's shell is seven persistent elements (inventory §1.0) plus ten page-level patterns. This phase rebuilds the
shell and every primitive **in the reference's own markup**, so Phases 4's pages are assembly rather than styling.

Component → reference location → what makes it the reference's, not "a card"

## App shell

| Component | Reference | Non-obvious requirements |
| --- | --- | --- |
| `Atmosphere` | 604, 213–215, 275–276, 282 | `.atm` with exactly four `i`; gradient colours and `animation-delay: -7s/-13s/-4s`; animation off at ≤819 |
| `Curtain` | 605, 89, 349 | `#cur.mesh` with `--c`, `.disp.out` word; `.nosplash` from `sessionStorage` hides it — the sniff is in `<head>`, before paint |
| `Nav` | 606–608 | `.brand` = inline 36px SVG (circle + 3 rects, `.mk-bg`/`.mk-fg`) + `.bn`; `.pill` with `.hl` measured from `offsetLeft/offsetWidth`; `.chip.ic` account + cart with `.badge`; `.cta`; `.chip.mbtn` |
| `Nav states` | 22–23, 164–167, 242–246, 452–460, 564–568 | `solid` >60px, `hide` down >260px, `light` on non-home/order pages, `dark` across `.how`, `menu` on mobile |
| `Footer` | 704, 73, 222–223, 400 | alt marquee **outside** `.ft`; `.ft` has its own rings `::before`; `.big` is `.disp.out`; `.fc` columns gap `clamp(30px,8vw,120px)` |
| `Scrollbar` | 877–891, 330–334 | 6px ink thumb, `-7px` hit inset, fade after 1s, hidden on touch |
| `Overlay` | 610, 82 | `.ov` opacity + `pointer-events`; blur 4px |
| `Toast` | 610, 155, 717 | y24→0, 0.7s expo.out, hold 2.6s, then 0.5s power3.in |
| `ScrollLock` | 848–849, 201 | `html.lock{overflow:hidden}` **and** lenis stop |
| `RouteTransition` | 812–822 | 0.2s out, scroll to 0, 0.45s in; `busy` guard; ignore a stale hash |
| `Reveal` | 687, 817 | words `.w>.ws` stagger .06; batch `top 94%`, y60→0, stagger .09, 1.1s |

## Primitives

| Primitive | Reference | Variants / states |
| --- | --- | --- |
| `Button` | 25–26, 129–132, 284–285, 362–363 | default, `cr`, `ol`, `pri` (+ `::after` disc + hover slide), `nx`, `ld`; disabled .4; heights 44 / 50 (`pri`) |
| `Chip` | 18–19, 244, 360 | `.ic` square, `.on` ink fill, hover white |
| `Field` | 71–72, 125–126, 365, 483, 502–506 | `.fd` + `.mono` label + `input` + `.er`; `.w` full width; `.bad` border #b3261e; card-inset surface `--s2` |
| `Checkbox` | 115–118 | `.ck i` 22px, radius 7, tick `stroke-dasharray 14` → 0 |
| `Switch` | 119–120, 302 | 44×26 track, 20px thumb, `translateX(18px)` |
| `Radio` | 121–123, 485 | 22px ring, 10px dot `scale(0→1)`, `.on` ring 3px |
| `Dropdown` | 107–114, 169–173, 259–267, 462–471 | `.dd-b` (label + value + chevron), `.dd-l` (`.dd-h`, `.dd-o`); `up` flip; mobile inline |
| `Badge` | 20, 608 | 18px pill, DM Mono 10.5/18, `scale(0)` when empty |
| `Tag` (`.bdg2`) | 150 | teal or brass `.p` |
| `Tile` | 690, 53–59 | `.tm` 4/5 → `.glr` → `.tb` (b/em/mono) → `.heart` → `.qv`; hover lift |
| `CategoryCard` | 724, 49–51 | `.cat` with h3, `.n`, img, `.mono`; parallax |
| `CartLine` | 79, 204–207 | `.ci` 76px thumb, `.ch2` + `.rm`, `.mono` variant, `.sm` stepper, price |
| `OrderLine` | 104, 154 | `.ir` 60px thumb, name × qty, mono price |
| `Totals` | 80, 696 | `.fs` bar + `.fsn`, `.tot` rows, last row rule |
| `Empty` | 78, 96 | `.empty` h3.disp + optional lead + `.btn.pri` |
| `Skeleton` | not in reference | `app.css`, design vocabulary |
| `Rating` / `Divider` | not in reference | **omit** — inventing them would be the previous port's mistake |
| `Icon` | 622, 707, 854 | the seven paths |
| `Price` | 447–448 | Inter 700 tabular, no `₹` glyph issue |

## Patterns

`SectionHeading`, `Breadcrumb` (`.crm` + `.back`), `PageHeader` (`.ph` + `.reveal` + `.rings` + `.crm` + `.h1`),
`ProductGrid`, `QuickView` (`.qvm` + clip-path), `CartDrawer`, `SummaryPanel`, `Stepper` (`.stp3`), `OrderTimeline` (`.tlw`),
`AuthPanel`, `PerkPanel`, `StatTile`, `Marquee`, `FilterRail`.

## `/__kit` verification route

A development-only route that renders every primitive in every state on the reference's own grid: each button variant ×
default/hover/focus/disabled/loading, each field × default/focus/error/filled, each control × on/off, both dropdowns open
and closed, badge 0/1/12, tile with/without image/sale/sold-out, drawer open, quick view open, toast visible, empty state,
skeleton. Removed in Phase 6.

## Order of work

1. Shell: atmosphere, curtain, scrollbar, overlay, toast, nav, footer, reveal, route transition.
2. Form controls: field, checkbox, switch, radio, dropdown.
3. Display: button, chip, badge, tag, price, icon.
4. Product: tile, category card, cart line, order line, totals, empty.
5. Patterns: page header, breadcrumb, drawer, quick view, summary, stepper, timeline, auth, perks, stats, marquee, filter rail.
6. `/__kit`, screenshot every state, compare computed styles with the reference.
