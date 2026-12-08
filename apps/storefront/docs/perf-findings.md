# Storefront performance findings

## Static diagnosis

These sources show where work is scheduled and repeated. A browser trace is still needed to rank their runtime cost and establish which ones cause visible jank on the original.

| Evidence in original | Likely cost | Change to evaluate against the baseline |
| --- | --- | --- |
| `src/motion/scrollbar.tsx:27–58,81–83` reads document scrollHeight, recomputes thumb geometry, writes display/height and moves the thumb on every scroll. It also observes body size and repeats the measurement every 1.5s. | Repeated layout-related work on the critical scroll path. Changing the fixed thumb height may invalidate layout even though the thumb does not affect document flow. | Cache thumb geometry on viewport/body size changes and coalesce transform writes. Preserve drag math, minimum 48px thumb and one-second fade. |
| `src/components/marquee.tsx:23–41` runs one frame loop per mounted band. Each reads scrollWidth after previous transform writes and updates transform using Lenis velocity without a visibility gate. | Continual width reads and JS style writes, including when the bands are outside the viewport. | Cache half-width, suspend offscreen and benchmark a compositor animation. Compare velocity and skew visually before choosing a CSS-only replacement. |
| `src/features/home/hero.tsx:149–184` runs an uncapped fine-pointer animation for its mounted lifetime. It queries the same layer each frame and updates transforms even offscreen. `src/features/product/product-page.tsx:254–286` writes gallery transform on every frame on hover-capable devices, even when the pointer target is stationary. | Avoidable main-thread work, with potential contention between frame-loop transforms and GSAP transforms. | Cache DOM references, gate loops by visibility and stop interpolation once it settles. Check float phase, pointer response and overlapping tweens. |
| `src/motion/smooth-scroll.tsx:98–119,163–200` and `src/motion/split-headings.tsx` schedule delayed sweeps. A callback that never reports completion keeps the 400ms interval alive until cleanup. Reveal sweeps repeatedly query the document and measure unseen elements. | Periodic selector/layout work persists during idle and scrolling. | Scope observers to the route outlet and preserve post-hydration timing, threshold, order and stagger. Unobserve revealed nodes and tear down on route change. |
| `src/components/site-header.tsx:136–170` calls two state setters per scroll. Header highlight measures offsetLeft then writes left, then reads offsetWidth and writes width. | Extra event work; React may bail out on unchanged booleans. Highlight resize can force a layout between a write and a read. | Read geometry before writes and commit scroll flags only when they change. Preserve 60px and down-past-260px rules and pill appearance. |
| `src/motion/tile-hover.ts:38–77`, `src/motion/magnetic.ts:16–32` and product gallery pointer zoom repeatedly read target geometry or start tweens on pointer movement. | Layout reads and tween creation can contend with existing animations. | Coalesce to one update per frame, re-use tween setters where they keep the same easing behavior, invalidate measured geometry on scroll/resize. |
| `src/styles/tokens.css`, curtain, hero, gallery and quick view animate shadow, clip-path, geometry or filter-like surfaces. The atmosphere and hero halo include repeating motion and blur. | Large paint areas and compositor costs are candidates; actual cost depends on platform, browser and compositing. | Trace paint/raster work, then compare bounded layers or transform equivalents. Avoid replacing a circular wipe with a visually different effect without evidence. |
| `src/components/cart-shell.tsx` subscribes to full cart state and owns the drawer while invoking a render prop for the main shell; root also observes the cart badge and shop/menu queries. `src/routes/cart.tsx` copies derived product suggestions into state with an effect. | Cart updates can re-render a broad shell and suggestions cause an extra commit. | Move drawer and badge subscriptions to their own subtrees, use narrow Query selectors and derive suggestions directly. Measure with React Profiler before adding memoization. |
| `src/routes/shop.tsx` and `src/routes/index.tsx` await lists before fanning out product requests for each collection. `src/start.ts` separately reads shop scripts for the document CSP. | SSR latency and request duplication candidates. Exact HTTP counts depend on cache, request lifecycle and prerender config. | Profile cold SSR with the real API. Preserve API calls, visible counts, HTML and CSP. Reuse compatible same-request result where a verified contract allows it. |
| `vite.config.ts` uses TanStack Start and no local custom split config. Global shell imports Lenis, GSAP, cart shell and drawer. Hero/photo surfaces lack explicit image dimensions; grid tiles already lazy-load with width/height. | Global imports are likely startup costs. CLS and transfer size cannot be inferred from missing dimensions alone because CSS sets some parent geometry and Vite/Start already may split chunks. | Inspect emitted chunks and browser requests before moving code or changing image priorities. Preserve image crops and reserve the same geometry. |

## Measurement procedure

1. Use the matching workspace and one seeded or staging catalog with the same image bytes, data and API origin for both builds. Use a test buyer and the SMTP sink or a designated test inbox. Provider flow checks need sandbox credentials configured in the backend.
2. Run production builds. Save emitted client chunk sizes and gather initial transferred and decoded JS from the browser network log. Measure home, shop and one product separately. Do not include source archives, server chunks, lazy routes not actually requested, or development HMR.
3. For repeated runs, use three cold-cache mobile Lighthouse loads of the same routes using the same Chromium version and throttling. Record the median performance score, LCP, CLS and TBT with the audit JSON. Compare warm navigations separately.
4. Capture matched performance traces after the entry curtain clears. Scroll the hero, marquee and process track, then scroll a loaded shop grid and product page. Capture one wheel run and one mobile gesture run. Record frame-time p50/p95, frames over 16.7ms, layout/recalculate-style/paint time and long tasks with a fixed input sequence.
5. Compare synchronized screenshots at 390×844, 820×1180 and 1440×900, and test 819/820 boundaries, reduced motion, motion progress, key/focus behavior and provider-return states. Keep checklist entries open until verified.

## Original production baseline at d482196

The repository matches the supplied archive. Production Vite build and strict typecheck succeeded using the repository lockfile. The original Vite config emitted an extensionless-config-import warning. The storefront ran against the repository's actual ShopNex API backed by a fresh, in-memory PGlite database with its existing demo seed.

| Metric | Original |
| --- | ---: |
| Mobile Lighthouse home performance | 93 |
| Home LCP | 1354 ms |
| Home CLS | 0 |
| Home TBT | 123 ms |
| Top-to-interior home wheel trace p50 / p95 | 16.7 / 16.8 ms |
| Frames above 20 ms in sampled wheel run | 2 of 166 |
| Initial decoded JS, home / shop / product (mobile) | 876999 / 720865 / 869326 bytes |
| Emitted client JavaScript | 940660 bytes across 23 chunks |

These are single-run local benchmarks. The plain local HTTP server does not compress responses. Production CDN transfer sizes and real-device behavior require separate evidence.

## Production comparison

The production builds used the same demo catalog and local ShopNex API. Tests used Chromium 158. Lighthouse ran with the mobile profile. Initial JS reports decoded browser resource sizes at 390px, including module preloads. Dev and server chunks are excluded.

| Metric | Original | Rewrite |
| --- | ---: | ---: |
| Mobile Lighthouse performance | 93 | 96 |
| Home LCP | 1354 ms | 1353 ms |
| Home CLS | 0 | 0 |
| Home TBT | 123 ms | 28 ms |
| Initial home JS | 876,999 B | 832,763 B |
| Initial shop JS | 720,865 B | 673,072 B |
| Initial product JS | 869,326 B | 827,246 B |
| Style recalculation during the original wheel trace comparison | 181 ms | 127 ms |
| Layout in the same trace | 3.18 ms | 2.53 ms |
| Paint in the same trace | 22.82 ms | 23.80 ms |
| p95 frame time in the same trace | 16.8 ms | 16.8 ms |
| Frames above 20 ms in the same trace | 2 | 5 |

These single runs establish the local result, including variation in paint and slower frames. The storefront production build emits no Vite chunk-size warnings. The largest emitted client entry in the comparison is approximately 413 kB before compression, with the existing Lenis and GSAP code independently emitted.

### Repeated wheel traces

Three alternating original/rewrite pairs used the same 1,440×900 viewport, initial post-hydration delay, and 4,875 px wheel sequence. Median results are below.

| Wheel trace metric | Original | Rewrite |
| --- | ---: | ---: |
| p95 frame interval | 33.2 ms | 16.8 ms |
| Frames above 20 ms | 8 | 1 |
| Style recalculation time | 202 ms | 124 ms |
| Layout time | 2 ms | 2 ms |
| Paint time | 21 ms | 28 ms |

The repeated traces show reduced style work and steadier frame delivery. Paint time increased in the repeated sample.

### Visual and functional evidence

- Compared 12 route views at 390×844, 820×1180 and 1440×900 after fonts and requests settled with reduced motion. 23 of 36 screenshot pairs matched pixel for pixel. The other differences were confined to the footer marquee lettering. Home, shop, product, collection, empty cart and the 404 page matched at all three tested widths.
- HTTP status, document title and first heading matched in the visual matrix and the supplemental route checks. The rewrite eliminated the original no-token payment-return hydration error at each width.
- The production build and strict typecheck passed. All 167 unit tests and 25 browser tests passed. The extended OTP case also verified saving a profile and signing out. Eight server integration tests passed, and eight Postgres seed tests were skipped because the comparison used a local in-memory ShopNex API.
- The real local API supported catalog, stock, discounts, checkout, email codes and order status. Live Cashfree or other hosted-provider settlement remains open until a sandbox app and webhook configuration are available.
