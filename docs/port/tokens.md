# Phase 1 — design tokens

**The token file is `apps/storefront/src/styles/tokens.css`**: the reference's complete stylesheet (lines 9–600 of
`temp/index.html`), byte-for-byte, with only the four `@font-face` `src` URLs pointed at the identical self-hosted files.
It is not a hand-written token layer because the reference *is* the token layer — it declares 20 custom properties and
uses them, and every other value is a literal the design repeats with intent.

`tests/port-reference.test.ts` fails if the file loses its last rule, loses a class the reference styles, or stops
matching the extracted reference.

## What is a token, and what is a one-off

The rule applied: **a value is a token when the design reuses it across patterns or names it as a role; it is a one-off
when it appears once, on one element, for one purpose.** Both are allowed; neither may be invented. The table below is the
complete inventory. `inventory.json` is the machine-readable version.

### Colour tokens (`:root`, reference line 10 and 348, 440, 490)

| Token | Value | Role |
| --- | --- | --- |
| `--ink` | `#2b0d14` | Every piece of text, the dark button fill, borders at low alpha, focus rings |
| `--cream` | `#f5e6df` | Page background, button text on ink, nav highlight on dark |
| `--dark` | `#2b0a12` | Marquee band, footer, `.btn.cr` text, `.how` mesh base |
| `--teal` | `#e0707f` | The one accent: `.btn.pri` arrow disc, marquee dots, `.bdg2`, step progress |
| `--c` | `#a3203a` | Default mesh colour; **every mesh overrides it with `--c` from server data** |
| `--e` | `cubic-bezier(.22,.8,.24,1)` | The design's single easing, used by 27 of the 41 transitions |
| `--g` | inline `feTurbulence` SVG, `baseFrequency .85`, `numOctaves 2`, alpha `.3` | Grain overlay on every `.mesh`, the footer, the alt marquee |
| `--sk` | `#fff` default; `rgba(245,230,223,.8)` in marquee/footer; `var(--ink)` on `.big2` | The `.out` ghost's fill (v13 replaced the stroke) |
| `--top` | `80px` desktop, `72px` ≤819 | Nav height + margin; `.ph`, `.pdp`, `.chk`, sticky rails all offset by it |
| `--fd` | `'Bricolage Grotesque','Archivo Black',Inter,system-ui,sans-serif` | Every display face |
| `--r` | `18px` | Card/tile radius at the current scale (`.cat`, `.tm`, `.tst`, `.card2`, `.stats div`, `.ftool`, `.perks`) |
| `--ln` | `rgba(43,13,20,.14)` | Declared; `.bd` is what is used |
| `--paper` | `#faf1ec` | Mobile nav pill, `.dd-l` (v13) |
| `--ink2` | `#4a1420` | `.cx:hover` |
| `--pg` | `#f5e6df` | Page surface (v14) |
| `--s1` | `#fffaf7` | Card surface: `.card2`, `#dr`, `#qvm`, `.df`, `.sbar`, `.ftool`, `.fchip`, inputs |
| `--s2` | `#f6e9e2` | Inset control surface: inputs inside cards, filter dropdowns, mobile filter triggers |
| `--bd` | `rgba(43,13,20,.14)` | Card and rail border |
| `--gut` | `clamp(16px,3.5vw,48px)`; ≥1600 `max(48px,calc((100vw - 1480px)/2))` | The one page gutter (v20) |

### Colour one-offs (21 hex, 88 rgba; the roles that matter)

| Value | Where | Why a one-off |
| --- | --- | --- |
| `#fff` ×58 | Nav highlight, card borders, `.card2` gradients, hover fills, white text on ink | White is used as a *material* (glass, rim, highlight), never as one role |
| `#000` ×9 | Mesh gradient second stop, image drop shadows, `.ly` line pattern | Shading only |
| `#fdf6f1` ×5 | `.cat`, `.tst`, `.stats div`, `.teal` tile text | Warm white for text on saturated meshes; distinct from `#fff` on ink |
| `#b3261e` ×4 | `.er`, `.field-error` | Error red. Deliberately not the teal |
| `#9b1b30` ×2 | `.dd-o .tk` (pre-v13), mobile nav dot, `.card2 input:focus` ring | A deeper crimson for small marks |
| `#c2506a`, `#7a0f26` | `::-webkit-scrollbar-thumb:hover` | Scrollbar gradient hover |
| `#4a1420` | `--ink2` | Ink lifted one step |
| `#7e1c31` | `.perks.mesh` | Perks panel base |
| `#f3c4ca` | `.mq.alt` linear gradient mid-stop | Alt marquee only |
| `#b5705e`, `#a3203a`, `#d1a45f`, `#d9788a`, `#e9a3ad` | `COL[]` in the script, `ACCENTS` in `tone.ts` | **The product palette.** Server-driven: the storefront reads `customFields.accent`, else hashes the handle into these five |
| `#ffb347`, `#ffd27a`, `#ff8fa3`, `#ffb3c1`, `#f3dcd2`, `#2a0d14`, `#ecdcdc` | Product art functions only | Part of the illustration, not the UI |
| 88 rgba | Mostly `rgba(43,13,20,α)` and `rgba(255,255,255,α)` | Alpha ramps of ink and white: `.04 .05 .06 .07 .08 .1 .12 .14 .15 .16 .18 .2 .22 .25 .28 .3 .32 .35 .4 .45 .5 .55 .6 .65 .7` and `.01 .02 .04 .07 .08 .1 .13 .18 .2 .22 .25 .28 .35 .38 .4 .45 .5 .55 .6 .62 .65 .7 .75 .8 .85 .9 .92 .95` |

**Rule for the port:** no component writes a colour literal. Product and collection colour comes from `accentFor()`
(server custom field → stable hash of the five), never from a list in a component.

### Typography

| Element | Family | Weight | Size | Line-height | Tracking | Transform |
| --- | --- | --- | --- | --- | --- | --- |
| `body` | Inter → system | 400 | 15px (v12; browser default before) | 1.5 | normal | none |
| `.disp` | `--fd` Bricolage | **800** | contextual | **1** | **-.035em** | **none** (v12 removed uppercase) |
| `.mono` | DM Mono | 500 | **10.5px** | normal | **.12em** | uppercase |
| `.out` | inherits | — | — | — | — | `color: var(--sk); opacity: .55` (v13; no stroke) |
| `.price` | Inter | 700 | 24px | — | 0 | none, tabular |
| `.tb em` | Inter | 600 | 14px | — | 0 | tabular |
| `.lead` | Inter | 400 | `clamp(16px,1.5vw,20px)` | 1.5 | — | — |
| `.h1` | `--fd` | 800 | `clamp(40px,6.6vw,96px)` desktop / `clamp(36px,12vw,56px)` ≤819 / `clamp(34px,12vw,56px)` ≤480 | .95 | -.035em | none |
| `.big2` | `--fd` | 800 | `clamp(30px,4.4vw,60px)` / `clamp(28px,8.6vw,40px)` ≤819 / `clamp(30px,10.4vw,44px)` ≤420 | .98 | -.035em | none |
| `#hero .title` | `--fd` | 800 | `clamp(34px,min(7.4vw,11vh),96px)` / `clamp(32px,10.5vw,52px)` ≤819 | 1 | -.035em | none |
| `#hero .count` | `--fd` | 800 | `clamp(36px,5vw,72px)` / 44px ≤819 | 1 | -.02em | none |
| `.ft .big` | `--fd` | 800 | `clamp(56px,13vw,190px)` | 1 | -.035em | none, opacity .92 |
| `.mqt` | `--fd` | 800 | `clamp(32px,4.4vw,60px)`; `.alt` `clamp(18px,2.2vw,28px)` | 1 | -.035em | none |
| `.cat h3` | `--fd` | 800 | `clamp(22px,2.2vw,30px)` / 24px ≤420 | 1 | -.035em | none |
| `.cat .n` | `--fd` | 800 | 52px / 46px ≤420 | 1 | -.035em | none |
| `.stp .sn` | `--fd` | 800 | `clamp(52px,min(9vw,15vh),130px)` | 1 | -.035em | none |
| `.stp h3` | `--fd` | 800 | `clamp(20px,min(2.4vw,4vh),32px)` | 1 | -.035em | none |
| `.how h2` | `--fd` | 800 | `clamp(28px,min(4.6vw,8vh),64px)`; hidden at `max-height:620px` | 1 | -.035em | none |
| `.dh h3` | `--fd` | 800 | 26px (v12) | 1 | -.035em | none |
| `.card2 h3.disp` | `--fd` | 800 | `clamp(22px,2.2vw,28px)` | 1 | -.035em | none |
| `.info h1` | `--fd` | 800 | `clamp(32px,4vw,56px)` | 1 | -.035em | none |
| `.nl` / `.perks` / `.tst` headings | `--fd` | 800 | per rule (28–44 / 32–54) | 1 | -.035em | none |
| `.empty h3` | `--fd` | 800 | `clamp(28px,4vw,48px)` | 1 | -.035em | none |
| `.badge` | DM Mono | 500 | 10.5px/18px | — | — | — |
| `.bdg2` | DM Mono | 500 | 10.5px | — | .12em | uppercase |
| `.tlw span` | DM Mono | 500 | 10.5px | — | .1em | uppercase |
| inputs | Inter | 400 | 15px (16px ≤819, so iOS does not zoom) | — | — | — |

`font-optical-sizing: auto` on `.disp`; the reference's Google request asks for `opsz 12..96` and `wght 700;800`, and
Bricolage is only ever used at 800 through `.disp` / `.av`. The port therefore ships the **Latin file once** and declares it
for both 700 and 800 (they resolve to the same file on Google's CDN — verified, one URL for both weights).

### Spacing, containers, grid

| Role | Value |
| --- | --- |
| Page gutter | `--gut`: `clamp(16px,3.5vw,48px)`; ≥1600 `max(48px,calc((100vw - 1480px)/2))` |
| Section padding | `.sec`: `clamp(52px,6vw,88px) var(--gut)`; `.pg`: `clamp(28px,3.4vw,48px) var(--gut) 64px` |
| Page header | `.ph`: `var(--top) var(--gut) clamp(32px,4vw,56px)`, radius `0 0 28px 28px` (`0 0 26px 26px` ≤819 before v12, `0 0 28px` after) |
| Max content width | **1480px** — the nav is `max-width:1480px` (v17) and `--gut` grows past 1600 to centre the same column |
| Nav lane | `width:calc(100% - 2*clamp(10px,2vw,28px))`, `margin-inline:auto`, `max-width:1480px` |
| Grids | `.grid`: `repeat(auto-fill,minmax(min(100%,220px),1fr))`, gap 16px; ≤819: `1fr 1fr`, gap 12px |
| Collections / stats | `repeat(3,1fr)`, gap 16px (`18px` pre-v12); ≤819 `1fr` |
| Dashboard | `210px minmax(0,1fr)`, gap `clamp(20px,3vw,40px)`; ≤819 `1fr` |
| Shop | `.shopl`: `clamp(236px,22vw,284px) minmax(0,1fr)`, gap `clamp(20px,2.4vw,32px)` |
| Two-column | `.two`: `1.4fr 1fr`, gap `clamp(20px,4vw,56px)`; ≤819 `1fr` |
| PDP | `1.15fr 1fr`, gap `16px clamp(20px,3.4vw,48px)`; ≤819 `1fr` |
| Form grid | `.fg`: `1fr 1fr`, gap 16px; ≤819 `1fr` |
| Auth | `minmax(0,1.1fr) minmax(0,1fr)`; ≤819 `1fr` |
| Order timeline | `repeat(4,1fr)`, gap 8px |
| Specs | `repeat(3,1fr)`, gap 10px |

### Breakpoints (all 10, exact)

`(max-width:819px)` · `(min-width:820px)` · `(max-width:1100px)` · `(min-width:820px) and (max-width:960px)` ·
`(max-width:480px)` · `(max-width:420px)` · `(min-width:1600px)` · `(max-height:620px)` · `(hover:none)` ·
`(prefers-reduced-motion:reduce)`

The design is **two-layout**: everything below 820 px is the phone layout, everything from 820 px is the desktop one.
`820` is the single most important number in the file.

### Radii

`99px` (pills: buttons, chips, badge, bars on mobile, filter chips) · `--r` 18px (cards, tiles, categories, testimonials,
stats, filter rail) · `22px` (drawer section, `.dd-l` pre-v12, `.ftool` pre-v12, `.perks`) · `24px` (modal, `.nl`, mobile
sheet) · `26px`/`28px` (`.ft` top, `.ph` bottom, drawer, viewer) · `36px` (`.ft` top at ≥820 pre-v12) · `14px` (cart
thumb, OTP) · `12px` (`.ir` thumb, `.cnt`) · `10px`/`16px`/`18px`/`20px` (dropdown internals by revision) · `50%`
(circles) · `9px`/`7px`/`6px`/`3px`/`2px` (badge, checkbox, mobile checkbox, progress, timeline bar).

### Borders

`1.5px solid` is the design's structural weight (nav pill pre-v12, `.btn.ol`, `.qty`, `.sm`, `.rd`, `.ck i`, `.ph` none,
`.dh`, `.ci`, `.df`, `.tot`); `1px` appears only in v9–v14 for the *refined* controls (`.dd-b`, `.dd-l`, `.fchip`,
`.ftool`, `--bd` cards, `.side`); `2px` for `.sw button` and the active switch thumb ring.

### Shadows (complete list, in `inventory.json`)

Elevation is expressed as a **negative spread**: `0 22px 40px -32px rgba(43,13,20,.4)` for cards, `-24px 0 60px -30px` for
the drawer, `0 -24px 60px -24px` for the mobile sheet, `0 34px 50px -30px` for a hovered tile. The plus-spread shadows are
reserved for small controls (`.rnd 0 6px 20px rgba(70,10,25,.12)`, the switch thumb `0 1px 3px rgba(0,0,0,.28)`).
Rings are shadows, not borders: `0 0 0 3px rgba(43,13,20,.1)` on a selected radio, `0 0 0 4px rgba(217,120,138,.28)` on an
open dropdown, `0 0 0 3px rgba(155,27,48,.18)` on a focused card input.

### Blur

`backdrop-filter: blur(12px) saturate(1.3)` on the nav (v10 reduced it from `18px/1.5` and v14 made it opaque);
`blur(14px)` on `.card2` (v7, removed in v10, not restored); `blur(4px)` on the overlay; `blur(10px)` on `.btn.nx`;
none on `.dd-l`, `.sbar`, `#ckb .ar`, the mobile pill — every one of those was deliberately made opaque for legibility
(v13/v14). Atmosphere blobs use no blur in v10+ (they are radial gradients with `will-change: transform`).

### Opacity

`.out` .55 (marquee .5, alt .55) · `.ft .big` .92 · disabled `.4` · `.tb .mono`/`.tlw span`/`.specs .mono`/`.ci .mono`
.75 · `.crm nav a` .7 · `.ft .fc a` .9 · `.ft p.mono` .75 · `.sep` .5 · placeholders .5 · `.avatar` none · atmosphere .26
(v14, from 1) · `.sx` .7, `.sx.on/.dn` 1.

### Z-index map (complete)

| z | Layer |
| --- | --- |
| -1 | `.atm` atmosphere, `.sec::before` rings |
| 0 | `.hl` (inside the pill's own stacking context) |
| 1 | `.crm`, `.ph .mono/.h1`, `.ci .ct img`, `.tm img` |
| 2 | `.stage`, mobile `.nav .pill` |
| 3 | `.heart`, `.qv` |
| 20 | `#ckb .ar` sticky bar |
| 30 | `.dd` open, `.dd-l` |
| 40 | `.sbar` |
| 50 | `.nav` |
| 60 | `.title`, `.hm`, `.chk`, `#ckb :has(.dd.open)` |
| 80 | `.ov` |
| 85 | `#dr`, `.flw` |
| 86 | `#qvm` |
| 90 | `#cur` |
| 95 | `.toast` |
| 120 | `#sbt` |

### Motion

| Group | Values |
| --- | --- |
| Easing | `--e: cubic-bezier(.22,.8,.24,1)` (27 uses); `power3.out`/`power3.in` (drawer, toast, overlay); `expo.out` (entrances, drawer slide, quick view, magnetic return); `expo.inOut` (mesh wipe, curtain); `elastic.out(1,.5)` and `(1,.6)` (hero object, tile lift, heart pop); `back.out(2.4)` (badge count); `sine.inOut` (category parallax, `.phi` float); `power1.inOut` (progress bar, rings); `step`-free |
| Durations | CSS: `.2s`–`.9s`; JS: 0.2 s page out / 0.45 s in; 0.5 s overlay; 0.6 s badge; 0.7 s toast in; 0.8 s drawer, 0.9 s quick-view clip; 1.1 s scroll reveal; 1.15 s mesh wipe; 1.4 s object scale; 1.8 s object rotate; 2.6 s toast hold; 5600 ms hero rotation; 30 s OTP resend; 1000 ms scrollbar fade; 1500 ms scrollbar re-measure |
| Keyframes | `sp` — `.btn.ld::after` spinner, `.9s cubic-bezier(.5,.1,.4,.9) infinite`; `dr` — atmosphere drift, `22s cubic-bezier(.45,.05,.55,.95) infinite alternate`, delays `-7s -13s -4s`, disabled ≤819 |
| Scroll triggers | reveal batch `top 94%` once; category parallax `top bottom`→`bottom top` scrub; how-it's-made pin `top top` `+=320%` scrub; rings `yPercent -18` `rotate 30` same range; `.ph .rings` `yPercent -14` `top top`→`bottom top`; nav `.dark` toggled between `top 60px` and `bottom 60px` of `.how`; header `.solid` at 60 px; header `.hide` down past 260 px |
| Reduced motion | `@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}` plus `gsap.globalTimeline.timeScale(60)`, Lenis not constructed, splashes and rotations skipped |

## Checklist

| Check | Result |
| --- | --- |
| Every value in the source CSS maps to a token or is documented as a one-off | **Pass** — `inventory.json` lists all 21 hex, 88 rgba, 41 transition declarations, 4 animations, 2 keyframes, 10 breakpoints, 192 classes; the tables above assign each to a role |
| The token file is the source's own, not a re-expression of it | **Pass** — `tokens.css` is the extracted slice; `port-reference.test.ts` asserts its last rule is line 600's |
| No magic numbers in components after this phase | **Deferred to Phase 3** — components are rebuilt from these classes; the check is re-run in Phase 6 |
| Responsive changes captured per element | **Pass** — the breakpoint table above plus the per-element sizes; the CSS itself is the authority |
| Fonts named identically | **Pass** — `Inter`, `DM Mono`, `Archivo Black`, `Bricolage Grotesque`; one addition: Bricolage is self-hosted rather than linked |
