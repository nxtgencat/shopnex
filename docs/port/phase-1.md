# Phase 1 — result

## What was done

1. **The complete stylesheet is now carried.** `apps/storefront/src/styles/tokens.css` was 53,042 bytes and ended at the
   reference's line 355 (`.fd.w`), which is *before* the reference's `v12` block. It now carries lines 9–600 verbatim
   (74,417 bytes): the four faces, the reset, every component, and all 20 revision blocks in order. The only change is the
   four base64 `src` URLs, replaced by the byte-identical files under `/static/fonts`.
2. **The design's display face is installed.** Bricolage Grotesque (the face `v12` introduces as `--fd`) was not in the
   project at all. It is now self-hosted as `public/static/fonts/bricolage-grotesque-700.woff2` (76,888 bytes, Google's
   Latin variable file, which serves both 700 and 800), declared once with `font-weight: 700 800`, and preloaded.
3. **`app.css` was rewritten** so every rule uses a token (`--r`, `--gut`, `--s1`, `--fd`) instead of restating a literal,
   and the `.tb` grid correction now states only the axes the reference leaves implicit. Nothing in it overrides a
   reference rule except the four states the reference does not draw.
4. **`docs/port/tokens.md`** maps every value: 20 custom properties, 21 hex colours, 88 rgba values, 41 transition and 4
   animation declarations, 2 keyframes, 10 breakpoints, the radius/border/shadow/blur/opacity/z-index ladders, and the
   motion table with its scroll thresholds.
5. **`apps/storefront/scripts/port/extract.mjs`** slices the reference reproducibly into `docs/port/generated/`, and
   `tests/port-reference.test.ts` (7 tests) holds the port to it: the last rule, the class list, the byte-identical fonts,
   Bricolage.

## Files changed

| File | Change |
| --- | --- |
| `apps/storefront/src/styles/tokens.css` | Replaced with the reference's complete stylesheet (was truncated at v11) |
| `apps/storefront/src/styles/app.css` | Rewritten on tokens; Bricolage declared; five `@font-face` blocks |
| `apps/storefront/public/static/fonts/bricolage-grotesque-700.woff2` | Added (76,888 bytes) |
| `apps/storefront/src/routes/__root.tsx` | Preload the display face instead of Archivo Black |
| `apps/storefront/scripts/port/extract.mjs` | Added |
| `apps/storefront/tests/port-reference.test.ts` | Added |
| `docs/port/source-inventory.md`, `docs/port/tokens.md`, `docs/port/generated/*` | Added |

## Checklist

| Check | Result |
| --- | --- |
| Every source colour is a token or a documented one-off | **Pass** — `docs/port/tokens.md` §"Colour one-offs" |
| Every font size / line-height / tracking is documented per role | **Pass** — the typography table |
| Spacing, container, grid, section padding, breakpoints exact | **Pass** — 10 breakpoints, 1480 px column, `--gut` |
| Radii, borders, shadows, blur, opacity, z-index mapped | **Pass** |
| Every transition/animation with duration, delay, easing, keyframes | **Pass** — 41 transitions, 2 keyframes, 9 JS timelines recorded |
| Token file wired into the styling system | **Pass** — imported first by `app.css`, which is the only global stylesheet |
| No magic numbers in components | **Deferred to Phase 3** (no components rebuilt yet); the test that enforces it lands with the primitives |
| Tailwind removed | **Not yet** — see "Uncertain / for your decision" |

## Tests

```
pnpm --filter @shopnex/storefront-app test
ℹ pass 155   ℹ fail 0
```

The 7 new tests fail on the old `tokens.css` (13 missing classes, all `v12`–`v20`) and pass now.

## Uncertain — two decisions I need from you

1. **Tailwind.** The reference uses none, and Tailwind 4's preflight ships its own reset and `border-radius`/`font-family`
   defaults that compete with the design's reset. It is still in `app.css` only as `@import 'tailwindcss'`; no component
   uses a utility class. I would remove it in Phase 2 (`@tailwindcss/vite` + the import) so the design's reset is the only
   one. That is a dependency removal, which your Phase 2 checklist asks for, but it is also the one change that could
   expose a hidden utility class somewhere — I have grepped and found none.
2. **The reference's third-party CDN versions.** It loads GSAP **3.12.5** and Lenis **1.1.13**; the app installs GSAP
   `^3.15.1` and Lenis `^1.3.30`. Phase 2 says "same major versions" — both are the same major. Downgrading to the exact
   CDN patch would match the reference's bug-for-bug behaviour but is a regression in a dependency, so my plan is to keep
   the installed majors and record the difference. Tell me if you want exact pins instead.
