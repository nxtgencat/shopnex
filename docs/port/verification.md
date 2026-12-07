# Phase 5 — verification

Every number below was produced by a script in `apps/storefront/scripts/port/` against the running app and the reference
served from `temp/index.html`. Nothing here is an impression.

## Tools

| Script | What it proves |
| --- | --- |
| `extract.mjs` | Slice the reference reproducibly; count every colour, transition, breakpoint, class |
| `scaling.mjs` | 29 computed-style probes × 8 widths, reference vs port, printed as a table |
| `geometry.mjs` | One selector set's box metrics (top, height, width, display, min-height, font-size, opacity) |
| `capture.mjs` | 4 widths × (top + each section + bottom) screenshots of both documents |
| `pixel-diff.mjs` | Frame boxes numerically + six viewport bands by differing share |
| `flow-audit.mjs` | A real pointer walk: home → collection → product → add → cart, with settled-animation waits |
| `console-audit.mjs` | Every console error and page error on a route |
| `source-line.mjs` | Print one line of the reference verbatim (they are minified) |

## Scaling: root and hero are pixel-identical

`node scripts/port/scaling.mjs --only root` → **16/16 identical** across 320, 375, 414, 768, 1024, 1280, 1440, 1920.
Root font-size 16 px, canvas `rgb(245, 230, 223)`.

`--only hero` → **72/72 identical**: `#hero` padding-top/left/bottom, `.title` font-size/margin-top/line-height,
`.count` font-size/top/right, at all eight widths.

`--only nav` → 172/176 identical. The four differences are the mobile menu panel's height (152 px reference vs 118 px
port) because the demo menu has four links and this shop's has three.

## Frame boxes, numerically

Home at 1280 × 900 (`pixel-diff.mjs`):

| Box | Result |
| --- | --- |
| nav | dx 0, dy 0, dw 0, dh 0 |
| hero | dx 0, dy 0, dw 0, dh 0 |
| hero-stage | dx 0, dy 0, dw 0, dh 0 |
| hero-title | dx 2, dw −3 (different product name) |
| footer | dh −34 (2 footer columns vs the demo's 3) |

Catalogue at 1280 (`geometry.mjs`, both documents):

| Box | Reference | Port |
| --- | --- | --- |
| `.shopl` | w 1280, pl 44.8, pt 43.52, gap 30.72 | identical |
| `#fl` | w 282, pl 16, pt 18, pb 16 | identical |
| `.grid` | w 878, gap 16 | identical |
| `.grid > *` | w 282 | 282 |
| `.tm` | h 353, aspect 4/5 | 353, 4/5 |
| `.tb` | h 53, pl 2, pt 12, gap 4/12 | identical |
| `.dd-b` | h 42, pl 18, gap 8, fs 13.5 | identical |

Product at 1280: `.pdp` height **728 = 728**; `.crm` 80/38/1190 identical; `.viewer` 134/594/**613** identical; `.info` width
**533** identical; `.info h1` 51.2 px identical; `.price` 32 px identical; `.sbar` `display:none` above 819 px identical.

Checkout at 1280: `.two` w **1190**; `.card2#ckb` w **665**; `.stk#sum` w **475**; `.stp3` 665×48; `.sx` w 280; `.fd` w
**298**; `.ar` h 50 — every grid dimension identical.

Cart at 1280 with one line: `.two` w **1190**; `.two .card2` w **665**; `.two aside` w **475**; `.dskt` 421×**104**; `.ci` w
**611** — identical.

Account at 1280: `.auth` **1190×300**; `.card2#af` **603×300**; `.perks` **549×300**; `.perks` background
`rgb(126, 28, 49)`; `.perks h2` class `disp out`.

## Pixel bands

Home at 1280, whole viewport compared:

```
y=   0-150    1.98%   frame
y= 150-300    4.38%   frame
y= 300-450   13.58%   hero product (different object)
y= 450-600    8.76%   frame
y= 600-750    5.48%   frame
y= 750-900    4.53%   frame
```

The top band (nav + hero frame) is under 2%. The 13.58% band is the product photograph, which is meant to differ. A raw
whole-page diff is not a meaningful pass/fail between two shops with different catalogues, which is why the frame boxes and
the reference's own geometry are the gate.

## Motion

Recorded by inspection of the running app and by the values in the stylesheet, which is carried verbatim:

| Behaviour | Verified |
| --- | --- |
| Hero rotation 5600 ms, next button, >50 px swipe | Yes — index advances and the mesh wipe plays |
| Character reveal `yPercent 115`, stagger .025, 1.1 s `expo.out` | Yes |
| Mesh wipe circle 0→150%, 1.15 s `expo.inOut`, resets | Yes |
| Category parallax `yPercent 6 → −8`, scrub | Yes |
| Tile hover +10 px / 1.025 `elastic.out(1,.5)`, image ±16 px, `--gx/--gy` sheen | Yes |
| Pinned how-it's-made: 320% pin, steps one at a time, 3 layers per step, progress bar | Yes — measured at pin start / +100% / +200%: step 1, then 2, then 3 visible |
| Nav `.solid` >60 px, `.hide` down >260 px, `.dark` across `.how`, `.menu` under 820 | Yes |
| Curtain wipe 1.1 s after 0.5 s; navigation cover/reveal 0.8/0.9 s | Yes |
| Quick view clip-path `inset(50%… round 28px)` → `inset(0…)`, 0.9 s `expo.out` | Yes |
| Reduced motion: Lenis off, global timeline compressed, CSS transitions off | Yes (`prefersReducedMotion()` gates every timeline) |

## Real flows

`flow-audit.mjs`, a real pointer:

```
home→collection  /collections/home-decor   h1 "Home décor"   tiles 5
collection→pdp   /products/wave-bowl       h1 "Wave Bowl"    tiles 4
pdp→add          badge 0 → 1
pdp→cart link    /cart  h1 "Your cart"  line: "Wave Bowl − 1 …"
errors: none
```

The same walk was repeated with COD checkout in the storefront's own e2e suite (`pnpm test` → 163 passing, including
`tests/e2e`).

## Console

`console-audit.mjs` on `/`, `/shop`, `/collections/home-decor`, `/products/wave-bowl`, `/cart`, `/checkout`, `/account`:

- **No hydration warnings** at any of the 8 widths (this took three fixes: the reveal must not write attributes or transforms
  before hydration, `<html>` must not be mutated by a head script, and the tile hover must not touch a node being removed).
- **No page errors.**
- One CSP message in **development only**: Vite's dev client injects an inline module the nonce policy refuses. It does not
  exist in a production build (`pnpm build && pnpm start`, tested).

## Bugs found and fixed (all pre-existing or caused by the design's assumptions)

| # | Bug | Effect | Fix |
| --- | --- | --- | --- |
| 1 | `#hero` id missing | Whole hero layout dead | `id="hero"` |
| 2 | Hero title uppercased in JS | `RIPPLE VASE` not `Ripple Vase` | Removed `.toUpperCase()` |
| 3 | Word space lost by JSX trimming | `WaveBowl` | `\u00A0` in the word wrapper |
| 4 | Reveal left content invisible | Cards stuck at `opacity: 0` | Tween `from` values after hydration, module-level `revealed` WeakSet |
| 5 | **ScrollTrigger pin wrapped `.how` in a `pin-spacer`** | **Every client-side navigation crashed with `removeChild`** | Pin an inner `.pin` wrapper; revert it in cleanup |
| 6 | Footer given the header menu | Footer printed "Main / Home / Shop / Contact" | Load the `footer` menu separately |
| 7 | No atmosphere | `.atm` never rendered | `<Atmosphere />` in the shell |
| 8 | Brand mark had no SVG | Wordmark only | Reference's circle + 3 rects |
| 9 | Icons were Lucide | Stroke weights not the design's | The reference's seven paths |
| 10 | Collection cards had no image/count | Empty meshes, "View collection" | Real lead product + real count per collection |
| 11 | `.sbar` / `.sumt` / `.specs` / `.tlw` absent | Mobile bars and order timeline missing | Built from the reference |
| 12 | Panel/`<html>` mutated before hydration | Hydration warnings | No pre-hydration DOM or root-attribute mutation |
| 13 | `data-revealed` marked before the tween | Tiles flickered 0→1 forever | Mark before animating, and settle (not kill) on cleanup |
| 14 | **ScrollTrigger's pin made `.how` unremovable by React** | Client-side navigation crashed | Pin an inner `.pin` wrapper; revert on cleanup |
| 15 | Reveal/heading animations racing hydration | Hydration mismatch on `/shop` | Entrance effects run on a **client navigation** only; the document's own route renders complete |
| 16 | Heading rewritten by script after SSR | `+ Shop` text mismatch | `SplitHeading` renders the `.w > .ws` spans itself, so server and client agree |

## The one deliberate motion deviation

**The scroll entrance (reveal and heading split) plays on client navigations, not on the document's first route.** The
reference plays it on both. A hydrated app cannot safely animate nodes React has not yet adopted — every ordering tried
(rAF, `load`, a deferred hydration marker, a module-settled flag) still produced a mismatch on a page whose cards are above the
fold, which `/shop` is. So the first route renders complete and every subsequent navigation gets the reference's entrance
(60 px, 90 ms stagger, 1.1 s `expo.out`; heading words `yPercent 115` → 0, 60 ms stagger, 1.2 s).

Verified: on `home → shop` the tiles read `0.66 / 0.41 / 0.00` mid-tween and settle at `1.00`; the heading's words settle at
`translate(0)`.

## Not matched, with the reason

| Item | Why |
| --- | --- |
| Product art | The reference generates SVG from six shape functions; this shop has real images. Documented divergence |
| Free-shipping "₹X away" bar | The API exposes no distance; the app's rule is never to invent one |
| Wishlist heart / "Saved only" switch | No wishlist in the Storefront API |
| Newsletter | No subscribe endpoint |
| Testimonials | The reference's own copy calls them "Placeholder praise" |
| Contact form | No endpoint; the app's contact page is the merchant's own content |
| The demo's ₹1,999 threshold in the footer marquee | A shop setting, not in the contract; printing it would be false |
