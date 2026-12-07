# Phase 0 — source inventory

**Source of truth:** `temp/index.html` (898 lines, 268,864 bytes; ignored by git, never edited by this port).
Everything below was read from the file, not from a screenshot or a memory of it.

**Extracted, reproducible artefacts:** `docs/port/generated/` (regenerate with
`node apps/storefront/scripts/port/extract.mjs`):

| File | Contents |
| --- | --- |
| `reference.css` | The `@font-face` block + the complete `<style>` (72,705 bytes: 988 rule blocks, 192 classes, 10 distinct media queries, 2 keyframes, 41 transition and 4 animation declarations) |
| `reference.faces.json` | 4 faces with byte length + SHA-256 |
| `reference.markup.html` | The persistent shell (lines 604–612) |
| `reference.script.js` | The three in-page scripts (lines 616–895) |
| `inventory.json` | Every colour, rgba, transition, animation, keyframe, media query, class and id, counted |

**Line map of the source**

| Lines | What |
| --- | --- |
| 1–7 | `<head>`: meta, viewport, splash sniff, Google Fonts preconnect + Bricolage stylesheet, title |
| 8–13 | `<style>` open + the four base64 `@font-face` declarations (line 9 is 129 KB: the whole font payload) |
| 14–600 | The stylesheet, in the reference's own revision order (base, then `v3` … `v20`) |
| 601–603 | `</style></head><body>` |
| 604–612 | Persistent shell: atmosphere, curtain, nav, `#main`, overlay + toast, cart drawer, quick view |
| 613–615 | Three CDN scripts (GSAP, ScrollTrigger, Lenis) |
| 616–876 | The application script |
| 877–891 | Floating scrollbar script |
| 893–895 | Dropdown placement `MutationObserver` |
| 897 | `</body></html>` |

**The stylesheet's own revision blocks** (this matters: later blocks *override* earlier ones, and the current app's
`tokens.css` stops at line 355 — see "Why the previous port missed" at the end):

| Lines | Block | What it changes |
| --- | --- | --- |
| 14 | base | Tokens, reset, `.disp`/`.mono`/`.out`/`.mesh` |
| 17–114 | components | Nav, buttons, hero, marquee, sections, how-it's-made, shop/PDP, drawer/QV/curtain, cart/totals, checkout/account |
| 97–105 | `@media` | 819 px, reduced motion |
| 107–114 | `v3` | Dropdowns, checkboxes, switches, radios, focus rings, `.btn.pri`, breadcrumbs |
| 161–182 | `v4` | Nav hide/solid, slimmer dropdowns, `--top` |
| 183–199 | `v5` | Bottom quick-action bar, mobile filter sheet |
| 200–209 | `v6` | Cart drawer, scroll lock, totals |
| 211–241 | `v7` | Atmosphere `.atm`, section rings, card glass, footer rings, `.phi`, alt marquee |
| 243–254 | `v8` | Hero without overlaps, nav island, alt marquee, hero count |
| 255–272 | `v9` | Scrollbars, refined dropdown lists |
| 274–309 | `v10` | Atmosphere colour, tile shadows, hover set, close icons, filters, nav pill |
| 311–321 | `v6` fix | ≤480, ≤420 |
| 327–334 | `v8` | Floating thumb scrollbar `#sbt` |
| 336–338 | — | `.obj` floating product art |
| 340–345 | `v11` | Dropdown stacking above inputs |
| 347–435 | `v12` | **The type scale**: `--fd` Bricolage, `--top:80px`, `--r:18px`, body 15px, nav 56 px island, `.disp` 800/-.035em/no uppercase, `.mono` 10.5px, buttons 44px, hero, `.ph`, `.big2`, `.cat`, `.tm`, `.tst`, `.nl`, `.card2`, `.stats`, `.lead`, `.how`, `.ft`, PDP, drawer, OTP, `.dash`, focus ring |
| 437 | `v12` | 1-col grid ≤819, `.tile .qv` hidden, heart 34 px |
| 439–487 | `v13` | `.out` becomes a solid ghost, prices in Inter tabular, opaque nav, solid dropdowns, close/remove buttons, contrast |
| 489–533 | `v14` | Surface hierarchy `--pg/--s1/--s2/--bd`, scrollbar colour, cards, inset controls, filters, `.fcats` wrap |
| 535–539 | `v15` | Non-selectable decoration, `img` not draggable |
| 541–559 | `v16` | **Shop filters as a desktop left rail**; inline accordion dropdowns |
| 561–589 | `v17`–`v20` | Nav max-width 1480; dark-nav chips; one scrollbar look; sidebar scrollbar; `--gut` |
| 600 | `v20` | Account order rows (`.card2.oc`) |

---

## 1. Pages, sections, DOM order

The reference is a hash router: `#home`, `#shop`, `#product-<id>`, `#cart`, `#checkout`, `#order-<id>`, `#account`,
`#about`, `#contact`, and everything else → `nf` (lines 809). Each page template lives in `PG` (721–742), is rendered by
`render()` (812–818), and is followed by `foot()` (704). Persistent chrome (nav, drawers, overlay, toast, curtain,
atmosphere, scrollbar) is outside `#main` and never re-renders.

### 1.0 Persistent shell — lines 604–612 (extracted to `reference.markup.html`)

```html
<div class="atm" aria-hidden="true"><i></i><i></i><i></i><i></i></div>          <!-- 604 -->
<div id="cur" class="mesh" style="--c:#2b0d14"><span class="disp out" id="curw"></span></div>  <!-- 605 -->
<header class="nav" id="nav">                                                  <!-- 606 -->
  <a class="brand" href="#home" aria-label="Home">
    <svg viewBox="0 0 36 36" aria-hidden="true">
      <circle class="mk-bg" cx="18" cy="18" r="18"/>
      <g class="mk-fg">
        <rect x="8" y="12" width="20" height="3.4" rx="1.7"/>
        <rect x="10.5" y="17" width="15" height="3.4" rx="1.7"/>
        <rect x="13" y="22" width="10" height="3.4" rx="1.7"/>
      </g>
    </svg>
    <span class="bn"></span>                                                    <!-- filled with BRAND.toUpperCase() -->
  </a>
  <nav class="pill" id="pill" aria-label="Sections">                           <!-- 607 -->
    <span class="hl" id="hl"></span>
    <a href="#home" data-s="home">Home</a>
    <a href="#shop" data-s="shop">Shop</a>
    <a href="#about" data-s="about">About</a>
    <a href="#contact" data-s="contact">Contact</a>
  </nav>
  <div class="acts">                                                           <!-- 608 -->
    <a class="chip ic" href="#account" aria-label="Account"><svg …account…/></a>
    <button class="chip ic mag" data-a="cart" aria-label="Open cart">
      <svg …bag…/>
      <span class="badge" id="bdg">0</span>
    </button>
    <a class="cta" href="#shop">Shop all</a>
    <button type="button" class="chip mbtn" data-a="menu" aria-expanded="false" aria-label="Menu">Menu</button>
  </div>
</header>
<main id="main"></main>                                                        <!-- 609 -->
<div class="ov" id="ov" data-a="close"></div>                                  <!-- 610 -->
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<aside id="dr" aria-label="Cart" data-lenis-prevent></aside>                    <!-- 611 -->
<div id="qvm" role="dialog" aria-label="Quick view" data-lenis-prevent></div>   <!-- 612 -->
<div id="sbt" aria-hidden="true"></div>                                        <!-- appended by the scrollbar script, 877 -->
```

**Nav states** (class combinations the CSS/JS produce): `nav` (default, transparent), `nav solid` (>60 px scroll, line 857),
`nav light` (non-home, non-order pages, line 813), `nav dark` (while the how-it's-made section crosses 60 px, line 764),
`nav hide` (scrolling down past 260 px, line 857), `nav menu` (mobile menu open, line 856). Dark overrides exist twice
(lines 23 and 565–568) and the second wins.

### 1.1 `home` — lines 722–728 (+ `foot()` 704)

| # | Section | Structure | Line |
| --- | --- | --- | --- |
| 1 | Hero | `section.hero.mesh#hero` → `div.reveal.mesh`, `div.rings`, `div.stage`, `div.count.disp.out#cnt`, `h1.title.disp#ttl`, `div.hm` → `a.btn.cr.mag#hc`, `button.btn.nx.mag[data-a=next]` + arrow svg | 722 |
| 2 | Marquee | `div.mq` → `div.mqt#mq` = 8 × (`span.disp.out`, `i`, `span.disp`, `i`, `span.disp.out`, `i`) | 723 |
| 3 | Collections | `section.sec` → `p.mono`, `h2.disp.big2[data-split]`, `div.cats` → 3 × `a.cat.mesh[--c]` → `h3.disp`, `span.n.disp.out`, `img`, `span.mono` | 724 |
| 4 | Featured | `section.sec[style=padding-top:0]` → `div.row` (`h2.disp.big2[data-split]`, `a.btn.ol.mag`), `div.grid[style=margin-top:30px]` → 4 × tile | 725 |
| 5 | How it's made | `section.how.mesh` → `div.glow`, `div.rings`, `div.hw` → `div` (`p.mono`, `h2.disp`, `div.sl` → 4 × `div.stp`), `div.stack` → 12 × `i.ly[--w]`; then `div.pbar` → `b` | 726 |
| 6 | Testimonials | `section.sec` → `p.mono`, `h2.disp.big2[data-split]`, `div.cats` → 3 × `div.tst.mesh[--c]` → `span.qm.disp`, `q`, `div.tf` → `span.av.mesh`, `div` → `span.stars`, `br`, `span.mono` | 727 |
| 7 | Newsletter | `section.nl.mesh` → `p.mono`, `h2.disp.big2.out[data-split]`, `form#nlf` → `input[type=email]`, `button.btn.cr.pri.mag` | 728 |
| 8 | Footer | `div.mq.alt` → `div.mqt` = 8 × (`span.disp.out`, `i`, `span.disp`, `i`, `span.disp.out`, `i`); `footer.ft` → `div.disp.out.big`, `div.fc` → 3 × `div` (`b.mono`, links/spans), `p.mono` | 704 |

**Tile pattern** — `tile()` line 690, used by home #4, shop grid, cart suggestions, PDP related, wishlist:

```html
<article class="tile" style="--c:<accent>">
  <a href="#product-<id>" class="tl">
    <div class="tm mesh"><img src="…" alt="…"><i class="glr"></i></div>
    <div class="tb"><b class="disp">…</b><em>…</em><span class="mono">…</span></div>
  </a>
  <button class="heart [on]" data-a="wish" data-v="…" aria-label="Wishlist">…heart svg…</button>
  <button class="qv chip" data-a="qv" data-v="…">Quick view</button>
</article>
```

### 1.2 `shop` — lines 729, 836–838, 150

```html
<section class="ph mesh [dk]" style="--c:<collection colour>">
  <div class="reveal mesh"></div><div class="rings"></div>
  <div class="crm">…back + breadcrumb…</div>
  <h1 class="disp h1" data-split>Shop</h1>
</section>
<div class="pg shopl">
  <aside class="fwrap" id="fl" aria-label="Filters" data-lenis-prevent>…fbar()…</aside>
  <div class="grid" id="sg">…tiles…</div>
</div>
```

The filter rail (`fbar()`, 836) is a second, larger template: `.fhd` (desktop title + "Clear all"), `.frow` (mobile
"Filters" trigger + count), `.fh` ("Category"), `.fcats` (All + 3 collections, each `.fchip` with `.i` check + `small`
count), then `.ftool.flw` containing `.fsh`, two `.dd` (Price, Sort), `.fsw` (2 switches), `.fmeta` (count + clear),
`.btn.pri.fdone`. The grid's empty state is `.empty` with `h3.disp`, `p.lead`, `.btn.pri` (838).

### 1.3 `pdp` — line 730 (+ `INIT.pdp` 767–768)

```html
<section class="pdp">
  <div class="crm">…</div>
  <div class="viewer mesh" id="vw" style="--c:…">
    <div class="reveal mesh"></div><div class="rings"></div><div class="stage" id="stg"></div>
  </div>
  <div class="info">
    <h1 class="disp">…</h1><div class="price"></div><p style="line-height:1.55;max-width:460px">…</p>
    <div><p class="mono">Colour · …</p><div class="sw">5 × button[style=background]</div></div>
    <div><p class="mono">Size</p><div class="opt">3 × button.chip</div></div>
    <div class="opt" style="align-items:center">
      <div class="qty">button − · span · button +</div>
      <button class="btn pri mag">Add to cart</button>
      <button class="heart" style="position:static;border:1.5px solid rgba(43,13,20,.5)">…</button>
    </div>
    <div class="specs">3 × div (b.disp + span.mono)</div>
    <p class="mono" style="opacity:.6">Free shipping over ₹1,999</p>
  </div>
</section>
<div class="sbar"><div><span class="mono">Total</span><b></b></div><button class="btn pri mag">Add to cart</button></div>
<section class="sec"><h2 class="disp big2" data-split>You may also like</h2><div class="grid">4 × tile</div></section>
```

### 1.4 `cart` — lines 731, 748 (+ `cartPage()`)

`section.ph` (Your cart) → `.pg` → `#cp` = `cartPage()` → optional `.two` (card with `.lst` of cart rows, `aside.card2.stk`
with summary) → `.sbar`; then a `section[style=padding:64px 0 0]` "Add something" grid of 4 tiles.

### 1.5 `checkout` — lines 732, 769–784

`section.ph` (Checkout) → `.pg` → `.two` → `div` → `.stp3#sp` + `.card2#ckb`; `aside.card2.stk#sum`. Empty cart → `.empty`.

Each step inside `#ckb`:

- **0 Address** — `h3.disp` "Delivery address", `form#ckf.fg[style=margin-top:20px]` with 7 × `.fd` (`span.mono` + `input` +
  `em.er`; email/line are `.fd.w`), a `.fd.w` with `.ck` + `.swt`, then `.ar` with `.btn.ol` (Back to cart) and `.btn.pri`.
- **1 Shipping** — `h3.disp`, `.lst[style=margin-top:20px]` with 2 × `.rd`, `.ar` (Back + Continue).
- **2 Payment** — `h3.disp`, `.lst` with 3 × `.rd`, then a UPI `.fd` or a card `form#ckf.fg` with 3 `.fd`, then `.ar`
  (Back + Place order).
- **Summary `#sum`** — a `.sumt` button (mobile only) + `h3.disp.sh3` + `.sumb` → `.lst` of `.ir` rows, `.tot`, `a.lnk.mono`,
  `p.mono`.

### 1.6 `order` — lines 733–737

`section.ph` (Order placed / Your order) → `.pg` → `.two` → `.card2` (`p.mono` order id · date, `.tlw` 4 steps, `.lst` of
`.ir`) and `aside.card2.stk` (`h3.disp` Summary, `.tot` subtotal/shipping/total, `.tot` with deliver-to/payment/status
`.bdg2`) → `.ar` with Continue shopping / All my orders.

### 1.7 `account` — lines 738–747 (+ `accTab()` 744–747)

Signed in: `section.ph` ("Hi, <name>") → `.pg` → `.dash` → `nav.side` (4 × button with `span` + `span.cn`) + `.card2#ab`:
- **Orders** — `.stats` 3 × `.mesh` tile, `h3.disp`, `.lst` of `a.card2.oc` (`.tz` thumbnails, id/date, right total + `.bdg2`).
- **Wishlist** — `h3.disp`, `.grid` of tiles or `.empty`.
- **Addresses** — `h3.disp`, `.lst` of `.card2` rows + `.fg#adf` with one `.fd.w`.
- **Profile** — `h3.disp`, `.fg#pfm` with 2 `.fd`, `.lst` with 2 `.swt`, `.ar` with Save profile / Log out.

Signed out: `.auth` → `.card2#af` (OTP flow, 789–804) + `aside.perks.mesh` (`h2.disp.out`, `ul` of 3 `li`).
OTP states: email → 6-digit `.otp` grid (+ `.demo` code) → name.

### 1.8 `about` — line 740 · `contact` — line 741 · `nf` (404) — line 742

About: `.ph` → `.pg` → `p.lead`, `.cats` 3 × `.cat` (02/03 order), `.stats` 3 × `.mesh` tile.
Contact: `.ph` → `.pg` → `.two` → `form.f#cf` (2 inputs + textarea + `.btn.pri`) + `aside.perks.mesh`.
404: `section.hero.mesh[--c:#a3203a]` → `.rings`, `h1.title.disp.out` (404), `.hm` → `.btn.cr.mag`.

---

## 2. Component instances, grouped

| Pattern | Source | Instances in the reference |
| --- | --- | --- |
| Brand mark | 606 | 1 (shell) |
| Nav pill + `.hl` | 607 | 1 |
| Nav chip (icon) | 608 | 2 (account, cart) |
| Nav CTA | 608 | 1 |
| Nav menu button | 608 | 1 (≤819 px) |
| Badge | 608 | 1 |
| Button | 25–26, 129–132, 284–285, 362–363 | `.btn` (dark), `.btn.cr` (cream), `.btn.ol` (outline), `.btn.pri` (with arrow disc + hover slide), `.btn.nx` (glass, hero), `.btn.ld` (spinner). Sizes: base 44 px, `.pri` 50 px, mobile `.hm` 44 px, `.sbar` 50 px |
| Chip | 18–19, 244–246, 360 | Nav chips, filter chips (`.fchip` 296–299), option chips, quick-view chip |
| Heart | 58, 474 | Tile heart, PDP heart |
| Switch | 119–120, 302 | Filter rail ×2, checkout ×1, profile ×2 |
| Checkbox | 115–118 | Checkout "save address" |
| Radio | 121–123, 485 | Shipping ×2, payment ×3 |
| Dropdown | 107–114, 169–173, 259–267, 462–471 | Filters: Price, Sort |
| Text input / textarea / select | 71–72, 365, 483, 502–506 | Newsletter, contact, checkout, account, address |
| Field wrapper `.fd` + `.er` | 125–126 | Every form |
| OTP box | 412 | 6 inputs + `.demo` |
| Progress bar `.fs` + `.fsn` | 87, 449 | Drawer and cart summary |
| Totals `.tot` | 87, 209 | Drawer, cart, checkout, order |
| Quantity stepper `.sm` | 86, 156 | Drawer line, cart line |
| Quantity stepper `.qty` | 80, 404 | PDP |
| Cart line `.ci` | 85, 204 | Drawer, cart page |
| Order line `.ir` | 154 | Checkout summary, order |
| Order row `.card2.oc` | 149, 600 | Account orders |
| Timeline `.tlw` | 153 | Order |
| Badge `.bdg2` | 150, 156 | Order status, addresses |
| Stats tile | 95, 226 | Account, about |
| Testimonial | 68, 390 | Home ×3 |
| Perks panel | 147, 415 | Account, contact |
| Sidebar tabs `.side` | 145–146, 159 | Account |
| Segmented `.seg` | 148 | Defined, unused by the current script |
| Drawer | 83, 202–208 | Cart |
| Quick view | 88, 408 | Modal |
| Overlay | 82 | 1 |
| Toast | 155, 180 | 1 |
| Curtain `#cur` | 89, 349 | 1 |
| Scrollbar `#sbt` | 330–334, 494 | 1 |
| Atmosphere `.atm` | 213–215, 275–276 | 1 |
| Rings `.rings` | 31 | Hero, `.ph`, `.how`, footer, viewer, 404 |
| Empty state `.empty` | 96, 156 | Drawer, cart, checkout, wishlist, shop |
| Skeleton / spinner | 132 (`@keyframes sp`) | `.btn.ld` only |

---

## 3. JavaScript behaviour

| Behaviour | Detail | Lines |
| --- | --- | --- |
| Boot | Fonts ready → build art → first render → splash (once per session, `sessionStorage.ly_splash`) | 870–875 |
| Router | Hash → page; 0.2 s fade out, swap, scroll to 0, 0.45 s fade in | 808–822 |
| Nav | `.light` per page, `.dark` over how-it's-made (`toggleClass` ScrollTrigger), `.solid` >60 px, `.hide` down >260 px | 812–818, 857, 764 |
| Nav highlight | `moveHl()`: `offsetLeft`/`offsetWidth` of `a.on`, on resize | 680, 811 |
| Mobile menu | `ACT.menu`: `.menu` on `#nav`; closes on Escape, outside click | 847, 856 |
| Scoffolding/scroll lock | `.lock` class + Lenis stop | 848–849 |
| Hero rotation | Every 5600 ms, `next`, swipe >50 px; `.ch` char reveal, mesh wipe | 751–757 |
| Hero marquee | GSAP ticker, `1.1 px`/frame − velocity×0.5, skew ±8° | 758–759 |
| Card parallax | `.cat img` yPercent 6→−8, scrub | 815 |
| Hover parallax | `.tile/.cat` lift + img offset + `--gx/--gy` | 861–868 |
| Magnetic | `.mag` translate to pointer, elastic return | 862–866 |
| Scroll reveal | `.tile,.cat,.tst,.stats div,.card2,.perks,.specs div,.empty` y60/op0 → batch at `top 94%` | 817 |
| Split words | `[data-split]` → `.w > .ws`, `yPercent 115` stagger .06 | 687 |
| Character split | Hero title → `.w > .ch`, stagger .025 | 688 |
| Mesh wipe | `.reveal` circle 0→150% at (x,y), 1.15 s `expo.inOut` | 689 |
| Pinned how-it's-made | Timeline, pin 320%, scrub; steps ×4; layers 3 at a time; `.pbar b` scaleX | 761–764 |
| Drawer | `drawerTo`: GSAP x 102%→0, 0.8 s `expo.out`; overlay 0.5 s `power3.out` | 699 |
| Quick view | `display:grid` + clip-path inset 28px, 0.9 s `expo.out` | 826 |
| Toast | y24/op0 → y0/op1 0.7 s `expo.out`, fade out at 2.6 s | 717 |
| Dropdowns | `ddt` toggles `.open`; outside click and Escape close; a MutationObserver flips `.up` and clamps height | 841, 847, 893–895 |
| Filters | `F` state → `fbar()` rebuild + `sgrid(anim)`; header wipe on collection change; mobile `.flw` sheet | 836–845 |
| Cart | `addItem`, `save()` re-renders badge (GSAP scale, `back.out(2.4)`) and drawer | 692–700 |
| Checkout | 3 steps, validation per step, `.ld` on place, step scroll | 769–784 |
| Account | OTP flow, resend countdown 30 s, paste, arrow keys | 786–804 |
| Newsletter / contact | Client-side validation, replaces form with a sentence | 765, 860 |
| Scrollbar | Floating thumb, drag, fade after 1 s, 1.5 s re-measure | 877–891 |
| Reduced motion | `gsap.globalTimeline.timeScale(60)`, Lenis off, CSS `transition/animation: none` | 618, 104, 255 |

---

## 4. External dependencies

| Dependency | Version | Delivery | Used for |
| --- | --- | --- | --- |
| GSAP | **3.12.5** | cdnjs (`gsap.min.js`) | Ticker, tweens, timelines |
| GSAP ScrollTrigger | **3.12.5** | cdnjs | Batch reveal, pin, parallax, nav dark |
| Lenis | **1.1.13** | jsDelivr (`lenis.min.js`) | Smooth scroll (lerp 0.11) |
| Download: Bricolage Grotesque | Google Fonts, `opsz,wght@12..96,700;12..96,800` | `fonts.googleapis.com/css2` | `--fd`, every display face |
| Archivo Black | embedded base64 woff2 | inline `@font-face` | Named first in the pre-v12 `.disp` stack; kept declared so an old rule cannot fall through |
| Inter | embedded base64 woff2, weight 100–900 | inline `@font-face` | Body |
| DM Mono | embedded base64 woff2, 400 + 500 | inline `@font-face` | `.mono`; prices before v13 moved them to Inter tabular |

**No other libraries.** No Swiper, no headless UI, no Tailwind. Bricolage is the one network dependency outside the page,
and it is a stylesheet (not a script), so it needs no CSP script allowance.

---

## 5. Assets

| Asset | Where | How used |
| --- | --- | --- |
| Brand mark SVG | 606 | Inline `<svg>`; `.mk-bg` fill = ink/cream, `.mk-fg` = cream/dark |
| Account / bag / arrow / heart / check / chevron / close icons | 608, 622, 707, 854 | Inline SVG strings, `stroke=currentColor` |
| Product art | 635–677 | **Generated** at runtime: one `data:image/svg+xml` per product, per colour, from six hand-written shape functions (vase, diya, kalash, knot, figure, cat). Baked SVG renders, shown as `<img>` |
| Atmosphere | 604 | Four `.atm i` divs with radial gradients (no image) |
| Noise | `--g` (11) | Inline SVG `feTurbulence` data URL |
| Rings | 31 | CSS `repeating-radial-gradient`, no image |
| Fonts | 9 | Four base64 woff2 (already extracted to `public/static/fonts`, byte-identical) |
| Favicon | — | **None in the reference** |
| Google Fonts CSS | 6 | Bricolage Grotesque |

The product art is the only "imagery": the storefront must show the **server's product images** instead. That is the one
place where the port cannot copy the source, and the brief allows it ("product images are baked renders, show as-is").

---

## 6. Why the previous port missed

Three concrete causes, each verifiable:

1. **The stylesheet was truncated.** `apps/storefront/src/styles/tokens.css` is 53,042 bytes and ends at the reference's
   line 355 (`.fd.w`), i.e. it stops exactly before `v12` (line 347) is applied and contains **none** of `v12`–`v20`.
   So the app shipped the *old* type system: `.disp` with `Archivo Black`, uppercase, `line-height:.92`; `.mono` at 11.5 px;
   nav 94 px tall at the top edge; body at the browser default size; no `--top`, no `--gut`, no surface hierarchy, no
   desktop filter rail, no 44 px buttons. Every page inherits that.
2. **Class names drifted.** `catalog-page.tsx` uses `.cr` where the source has `.crm`, `.back` markup that differs, and a
   `.chip` collection row the source does not have. The shell renders `<span class="bn disp">` with no mark SVG, and
   `ProductTile` includes an `onQuickView` chip the shell never provides, while the source's quick view is a real modal.
3. **The design's own interactions are missing.** The desktop filter rail (`.shopl` + `#fl`), the `.sbar` mobile bar, the
   `.sumt` summary toggle, the `.tlw` timeline, `.fcats` counts, the alt marquee, the atmosphere, the alt hero markup, the
   `.out` ghost treatment (v13 replaced the text stroke with a solid, 55 % opacity fill) are all absent or approximated.

None of these is a data problem: the hooks, endpoints and money/checkout rules are correct and stay untouched. The rebuild
is CSS + markup.
