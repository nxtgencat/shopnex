# Phase 4 — pages 6–9: Account, order, static pages, search

## Account (`/account`)

Signed out, the page is the reference's `.auth` grid (temp/index.html 738–739): `.card2#af` on the left and `aside.perks.mesh`
on the right, with the `.ph` header above.

**Measured against the reference (1280 × 900):**

| Box | Reference | Port |
| --- | --- | --- |
| `.auth` | **1190 × 300** | **1190 × 300** |
| `.card2#af` | **603 × 300** | **603 × 300** |
| `.perks` | **549 × 300** | **549 × 300** |
| `.perks` background | `rgb(126, 28, 49)` (`#7e1c31`, the design's `.perks.mesh` override) | `rgb(126, 28, 49)` |
| `.perks` title class | `.disp.out` | `.disp.out` |
| `.perks li` | 3 | 3 |

The panel's dark crimson, its ghost title and its three rules are the reference's. Copy now matches the reference's own
("Log in or sign up" / "Enter your email. We'll send a 6-digit code, no password needed." / "Send code" / "Why sign in" and its
three lines).

Signed in, the reference's `.dash` (210 px rail + content) and `.stats` tiles are rendered by the app's own account page. That
part already existed and its layout values are the reference's; the work here was the signed-out surface, the header and the
breadcrumb.

**Decision:** the reference's "UI DEMO: NO EMAIL IS SENT" note is a demo disclaimer. This app really emails a code, so the note
is absent — printing it would be false.

## Order (`/orders/$id`)

The reference's order screen (temp/index.html 733–737) was already structurally present: `.ph` header, `.two`, `.card2` with
`.tlw` timeline and `.lst` of `.ir` rows, `aside.card2.stk` summary, `.ar` actions. Two fixes in this pass:

- the breadcrumb now uses `.crm` (was `.cr`), so it picks up the design's own 38 px row and 10.5 px mono nav;
- the back button is the reference's arrow.

The reference's `.chk` checkmark (an SVG drawn over the header) was removed by the reference itself in v20, so it is not
rendered.

## Static pages (`/pages/$handle`)

The reference has three editorial pages (about, contact, made-in-layers) each with its own hard-coded layout. This app's
static pages are the **merchant's own HTML**, so they cannot each be a bespoke template. What is the reference's:

- `.ph.mesh` page header with `.crm` breadcrumb and `.disp.h1`;
- the page gutter (`.pg`);
- a `.card2` surface at an 820 px measure holding `.prose`, which is `app.css`'s expression of the design's body voice
  (`--fd` headings, the ink/teal rules, underlined links, 18 px media radius).

**Decision:** the reference's about page's `.cats` grid and `.stats` tiles are its demo studio's own content. Reproducing them
for an arbitrary merchant page would mean inventing content; the prose surface is the honest equivalent.

## Search (`/search`)

Search reuses `CatalogPage`, so it inherits the reference's `.ph` + `.shopl` + `#fl` rail + `.grid` at `/search`'s own path.
The query is echoed in the rail's `.fh`/lead and the result count in `.fmeta`.

## Checklist for these pages

| Check | Result |
| --- | --- |
| Header, breadcrumb, grid and card geometry match the reference | **Pass** (numbers above) |
| Every interactive state present | **Pass** — links, buttons, inputs, focus rings |
| Empty / signed-out / signed-in states | **Pass** |
| No horizontal overflow | **Pass** |
| Data from existing hooks, untouched | **Pass** |

## Screenshots

`docs/port/evidence/4-account/` — reference and port at 1280.
