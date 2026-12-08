# Storefront migration map

Static audit of the supplied `storefront.zip`. The matching workspace supplied the wire contract. Runtime parity checks are tracked below. Source paths below are relative to the original storefront app. See [source-inventory.md](source-inventory.md) for the file ledger and [style-inventory.tsv](style-inventory.tsv) for source selectors, values and overrides.

## Framework and loading

The app is **TanStack Start with React, Vite and file-based TanStack Router**. All routes are direct children of `src/routes/__root.tsx`, including the routes whose filenames contain subdirectories. The root creates a document with HeadContent and Scripts, document language from the shop, a stable Lenis controller, a QueryClient provider, the site chrome and a single outlet. The router creates a QueryClient per router, with one retry, a 30-second default stale time, intent preloading and scroll restoration. Root and catalog loaders call `ensureQueryData`. Query options use 60 seconds for catalog data and zero for shopper data. Query-backed loader results are also returned to route components. Root reads shop, `main-menu`, and `footer` in parallel, catches each failure and renders fallbacks. The root also subscribes to those queries with loader data as initial data. Private reads use client queries because the browser owns the tokens. No authenticated SSR loader or application `createServerFn` is present.

| URL and route file | Inputs, data, fallback and SEO |
| --- | --- |
| `/` · `index.tsx` | SSR shop, first 24 products, first three collections, and pages `made-in-layers`, `kind-words`, `newsletter`; one product list per collection supplies count and lead. Partial data tolerated. Brand fallback Shop/USD/en. Shop SEO title/description. |
| `/shop` · `shop.tsx` | SSR shop, filtered products, first 12 collections; list products per collection for count. URL-backed grid, empty state on missing product results. Canonical `/shop`; title and catalogue description use shop name. |
| `/search` · `search.tsx` | SSR shop and filtered products only when `q` is present. Empty query and no matches render the same empty grid. Title `Search — {shop}`, noindex for all searches. |
| `/collections/$handle` · `collections/$handle.tsx` | Opaque router-decoded merchant handle, passed to SDK. Missing/unreadable collection throws notFound. SSR shop and filtered products using the returned collection handle. Collection SEO title/description, canonical and OG URL from returned handle, optional OG image. |
| `/products/$handle` · `products/$handle.tsx` | Router-decoded merchant handle, fetched by handle; unreadable result throws notFound. SSR shop and up to four related pieces, same type first, current product excluded. Path change resets window scroll. Product SEO, canonical from requested handle, index/follow, OG product metadata with optional image and alt, Twitter cards, major-unit price, currency, availability, and Product and BreadcrumbList JSON-LD. |
| `/pages/$handle` · `pages/$handle.tsx` | Router-decoded merchant handle, fetched by handle; unreadable result throws notFound. SSR sanitized body and shop. Article OG, canonical from returned handle, SEO overrides with summary fallback. |
| `/cart` · `cart.tsx` | Browser cart and checkout options, shop and products. Empty/completed cart, loading and error paths; up to four suggestions excluding cart items. Title `Your cart`, noindex. |
| `/checkout` · `checkout.tsx` | Browser cart and shop. Loading skeleton; empty or completed carts get a browse link. Title `Checkout`, noindex. |
| `/account` · `account.tsx` | Browser session, shop and orders. Email/code or signed-in profile/order history. Title `Account`, noindex. |
| `/orders/$id` · `orders/$id.tsx` | Opaque order ID from API. Signed-in order read is authorized by customer token. Guest order is shown only if checkout-status order ID matches. Missing guest token gives sign-in/contact links; signed-in pending and error states have distinct views. Title `Your order`, noindex. |
| `/payment/status` · `payment.status.tsx` | Browser cart token read after mount. Separate missing-token, confirming, no-order, pending, declined/retryable, cancelled and settled paths. Title `Your order`, noindex. |
| `/robots.txt` · `robots[.]txt.ts` | GET plain UTF-8, allows root; disallows cart, checkout, payment status, account, orders and search. Sitemap origin uses APP_URL or incoming request origin. |
| `/sitemap.xml` · `sitemap[.]xml.ts` | GET XML, product/collection/page SDK reads in 100-item pages; tolerates individual API errors. APP_URL or request origin. |
| Unknown paths · `$.tsx` | Splat throws notFound; custom root 404 with browse/home links and noindex for the splat. |

No route-level redirect helper, configured custom pending component or custom router error boundary was found. Provider handoffs and explicit client navigation are part of the checkout flows below. Verify HTTP response codes, router default pending/error behavior and SSR output with a running original.

### Catalog URL state

Only `q`, `sort`, `price`, and `after` are accepted on shop, search, and collections. The parser trims a nonempty string `q`, drops invalid and repeated values, and accepts opaque `after` unchanged if trim is nonempty. Sort values: `featured` (API default), `price-asc` (PRICE, reverse false), `price-desc` (PRICE, reverse true), `newest` (CREATED_AT, reverse true). Price values `all`, `u1` (max 99999), `m` (100000–199999), `o` (min 200000) use minor units with fixed INR labels. A filter change clears the cursor. Clear all writes empty search. Load more navigates to a new cursor URL and displays that page's results. Cover pasted links, Back/Forward, repeated parameters, malformed values, and an empty query.

## API boundary

`src/lib/api/shopnex.ts` creates runtime clients; `queries.ts` and `query-keys.ts` centralize query keys/options. The supplied unit test records the SDK shop request at `/api/v1/storefront/shop`. [Upstream documentation](https://docs.shopnex.ai/docs/api/storefront) describes the `/api/v1/storefront` family and headers `x-shopnex-key`, `x-shopnex-language` and `x-shopnex-customer-token`. SSR uses the private API origin and sends no customer token. Browser calls use the stamped runtime public origin or Vite config. The verified HTTP contract below gives the exact method and path. Its linked OpenAPI subset includes the wire schemas. Below is the observed SDK boundary, including defined queries with no storefront screen consumer.

| SDK operation | Arguments observed | Result used |
| --- | --- | --- |
| `shop.get` | Empty object | Shop settings, language/currency, name, host config, SEO, ship-to list, consent, scripts, contact |
| `products.list` | first 24 normally, 100 for sitemap; optional collection, sortKey, reverse, after, query, minPrice, maxPrice, tag[], productType[], vendor[] | Product connection, nodes + pageInfo.hasNextPage/endCursor |
| `products.getByHandle` | handle | Product, including variants, options, media, descriptions, prices, availability, customFields and SEO |
| `products.facets` | Optional collection and query | Counted vendors, productTypes, tags and nullable min/max money. Defined query; no current screen call. |
| `collections.list` | first 3/12/100; sitemap continuation after | Collection connection |
| `collections.getByHandle` | handle | Collection |
| `pages.getByHandle` | handle | Page with body/bodySummary, SEO and handle |
| `pages.list` | first, optional sitemap continuation after | Page connection. Query definition defaults 20; sitemap calls SDK directly with 100. |
| `menu.get` | handle `main-menu` or `footer` | Menu and nested links |
| `cart.get` | id = cart token | Cart |
| `cart.create` | lines [{ merchandiseId, quantity }] | Cart including token-bearing id |
| `cart.linesAdd` | cartId and lines [{ merchandiseId, quantity }] | Cart |
| `cart.linesUpdate` | cartId and lines [{ id, quantity }] | Cart |
| `cart.linesRemove` | cartId and lineIds[] | Cart |
| `cart.discountCodesUpdate` | cartId, one trimmed code or [] for removal | Cart and code applicability |
| `cart.checkoutStatus` | cartId | Nullable order and payment status, including payment error |
| `checkout.options` | cartId; optional shippingRateId, countryCode, province, city, zip, address1 | Server quote, shipping rates, payment methods, shipping/tax/discount totals |
| `checkout.complete` | cartId, trimmed email/name/phone, object shippingAddress, optional shippingRateId/paymentMethodId, storefront origin + /payment/status as returnUrl | orderId, optional paymentUrl or paymentError |
| `checkout.retry` | cartId | paymentUrl or error |
| `customer.requestCode` | Trimmed email | Completion or normalized error |
| `customer.signIn` | Trimmed email and code | token and customer |
| `customer.get` | Empty object | Customer |
| `customer.update` | Profile name and phone patch | Customer |
| `customer.orders` | Empty object or after cursor in query helper | Customer order connection |
| `customer.order` | id | Customer order including shipping address and payment instructions |
| `customer.signOut` | Empty object | Best-effort token revocation |

Money is amountMinor/currencyCode. App errors use structured oRPC status/code/data with shopper copy for inventory limits, stale/missing carts, bad discounts, invalid shipping/payment choices, sign-in failures and a generic fallback. 401 handling clears the customer token once; cart identity has independent recovery. The extra production-runner request in `server.mjs` is a development-only POST to `/api/__test/set-stock` forwarding the test request body to the admin. The Vite dev equivalent uses the workspace DB. These paths are disabled unless the development test flag is enabled.

Configuration: `SHOPNEX_URL`, `SHOPNEX_PUBLIC_URL`, `SHOPNEX_PUBLISHABLE_KEY`, `APP_URL`, `VITE_SHOPNEX_URL`, `VITE_SHOPNEX_PUBLIC_URL`, `VITE_SHOPNEX_PUBLISHABLE_KEY`, `VITE_SHOPNEX_LANGUAGE`, plus `PORT`, `HOST`, `NODE_ENV`, `SHOPNEX_TEST_ENDPOINTS`. Tool/test config also refers to `STOREFRONT_URL`, `SMTP_SINK_URL`, `DATABASE_URL`, `SHOPNEX_TEST_DATABASE` and `FILES_DIR`. Preserve process runtime configuration after building without VITE keys; keep the server origin independent of the public origin.

## Verified HTTP contract

The storefront in ShopNex commit `d482196c05846fc7f3f6171f54ac23311ca6f6b1` matches the attached app file for file. The running repository generated [storefront-openapi.json](storefront-openapi.json), which captures the request parameters and bodies, response schemas and declared errors for the storefront operations below. The original SDK serializes requests through its oRPC OpenAPI link.

| Operation | HTTP request | Declared statuses |
| --- | --- | --- |
| `shop.get` | `GET /api/v1/storefront/shop` | 200 |
| `products.list` | `GET /api/v1/storefront/products` | 200 |
| `products.facets` | `GET /api/v1/storefront/products/facets` | 200 |
| `products.getByHandle` | `GET /api/v1/storefront/products/by-handle/{handle}` | 200, 404 |
| `collections.list` | `GET /api/v1/storefront/collections` | 200 |
| `collections.getByHandle` | `GET /api/v1/storefront/collections/{handle}` | 200, 404 |
| `pages.list` | `GET /api/v1/storefront/pages` | 200 |
| `pages.getByHandle` | `GET /api/v1/storefront/pages/{handle}` | 200, 404 |
| `menu.get` | `GET /api/v1/storefront/menus/{handle}` | 200, 404 |
| `cart.create` | `POST /api/v1/storefront/carts` | 200, 400, 404, 409 |
| `cart.get` | `GET /api/v1/storefront/carts/{id}` | 200, 404 |
| `cart.linesAdd` | `POST /api/v1/storefront/carts/{cartId}/lines` | 200, 400, 404, 409 |
| `cart.linesUpdate` | `PATCH /api/v1/storefront/carts/{cartId}/lines` | 200, 400, 404, 409 |
| `cart.linesRemove` | `POST /api/v1/storefront/carts/{cartId}/lines/remove` | 200, 400, 404, 409 |
| `cart.discountCodesUpdate` | `PUT /api/v1/storefront/carts/{cartId}/discount-codes` | 200, 400, 404, 409 |
| `cart.checkoutStatus` | `GET /api/v1/storefront/carts/{cartId}/checkout-status` | 200, 404 |
| `customer.requestCode` | `POST /api/v1/storefront/customer/code` | 200, 429, 503 |
| `customer.signIn` | `POST /api/v1/storefront/customer/sign-in` | 200, 400, 429 |
| `customer.signOut` | `POST /api/v1/storefront/customer/sign-out` | 200 |
| `customer.get` | `GET /api/v1/storefront/customer` | 200, 401 |
| `customer.update` | `PATCH /api/v1/storefront/customer` | 200, 401 |
| `customer.orders` | `GET /api/v1/storefront/customer/orders` | 200, 401 |
| `customer.order` | `GET /api/v1/storefront/customer/orders/{id}` | 200, 401, 404 |
| `checkout.options` | `GET /api/v1/storefront/carts/{cartId}/checkout-options` | 200, 404 |
| `checkout.complete` | `POST /api/v1/storefront/carts/{cartId}/complete` | 200, 400, 404, 409 |
| `checkout.retry` | `POST /api/v1/storefront/carts/{cartId}/retry-payment` | 200, 404, 409 |

## State ownership and flows

| Area | Current stores, readers, writers and edge cases |
| --- | --- |
| Public data | TanStack Query and loader results. Cache keys include complete catalog filters and handle. Root shell and route components consume catalog queries or loader snapshots. |
| Customer | `layered.customer-token` in localStorage; tab-memory fallback for storage failures; subscription plus storage/focus sync in session hook. Account requests email code, submits code or changes email, updates profile name/phone, signs out best effort and reads orders. Code input is a single numeric-input-mode field with one-time-code autocomplete. The UI enables submission at four trimmed characters despite the six-digit prompt; the server decides validity. Read-only profile email. Server data in Query. |
| Cart | `layered.cart-id` in localStorage with in-memory fallback. Badge/drawer/screens share Query cache. Creation on first add, stale cart recovery by creating a new cart, quantity and remove mutations, discount application/removal, checkout options and normalized errors. Completed cart excluded from shopping but its token kept for payment follow-up. Cart screen mirrors suggestions into local state after querying products. |
| Drawers | Shell-local cart open state, custom `shopnex:open-cart` event from header/add hook. Local filter sheet + quick-view product in catalog. Local draft, pending and errors in each cart-discount form and quick view. |
| Catalog/product | URL for filters; local load-more busy state. Product local option selection, quantity, submit busy/error and gallery view/swipe; pick available variant where possible, unavailable combination and sold-out CTA distinct, quantity 1–99. Price/compare-at changes by variant. Product specs exclude accent. Related products link to their own URLs. |
| Checkout | Local address, current step, field/order/discount errors, rate/method IDs, synchronous in-flight guard and pending flag. Address → Shipping → Payment; defaults use first supported country/rate/method when available. Validates before progressing/submitting and gates ship-to country. India requires a six-digit PIN and order submission requires phone, while shipping quotes do not. Debounces quote inputs 600 ms. Complete sends normalized address and return URL. Provider URL assigns location; paymentError is rendered; otherwise invalidate cart and go to order. Error refetches quote; repeat submit is suppressed. |
| Orders and returns | Browser Query holds status, order and payment. Guest token read after mount on payment return. Only pending provider attempts with an unsatisfied order poll every 3 seconds; cancellation, settlement, manual payment or ended attempt stops polling. A rejected/expired noncancelled attempt may retry; clearing cart token after settlement must preserve the currently displayed confirmation. Payment truth comes from API financial status. Show timeline, instructions/tracking when available, pending, failed, cancelled, refunded and shipped distinctions. |
| Home | Carousel index and interval, refs for photos/sections/swipes, first-visit splash via `sessionStorage.ly_splash`. Optional editorial blocks from shop pages. Newsletter interest form validates draft email and opens mailto to the merchant when configured. No subscription write endpoint. |
| Consent | localStorage `ly_consent` with `all` or `essential`, component mounted/choice state and same-window `shopnex:consent` event. Shop-configured scripts gated by consent, cross-tab storage listener, dedupe by URL, cleanup on effect replacement. |
| Runtime/UI | Header owns scroll flags, menu open state, active-pill geometry. Dropdown owns open/up state. Motion state held in GSAP, CSS, refs and Lenis; no persisted UI preferences beyond consent and splash. |

Wishlist, separate signup/login routes, contact form, reorder, invoice download, returns and back-in-stock are absent in this storefront. Contact and policies are merchant pages; WhatsApp is a shop contact link when configured.

## Primitives and interaction

| Primitive | Existing behavior to verify |
| --- | --- |
| Cart side drawer | Overlay and close button, Escape, initial close focus, Tab loop and focus return; locks body/Lenis. Pending/empty/error, quantity and discount controls. |
| Product quick-view dialog | Overlay, close button, Escape, initial focus on the close button. The source comment promises focus return, but the close handler has no explicit restoration or Tab trap; clip mask and backdrop fade; store URL/link, availability/error/adding states. |
| Mobile filters bottom sheet | 819px and below. Open via Filters, outside overlay/close/Show results/Escape; selection closes it; closes at 820px. Locks page scroll. Desktop filter rail is sticky. |
| Sort/price listboxes | Trigger with expanded state, closes on outside pointer and Escape with focus restore; measures up/down placement. Option buttons indicate selected state. Test original Tab behavior and add equivalent keyboard selection in the replacement. |
| Mobile navigation | Disclosure with aria-expanded; Escape closes and focuses trigger; outside pointer closes. Desktop active-link pill and scroll-dependent colors/hide. |
| Home carousel | Timed rotating pieces, next control, swipe and direct item links; static/fallback data handled. |
| Product gallery | Gallery source includes swipe, thumbnails and layer cross-fade, but constructs its views from only the featured image today. Thumbnail controls render only for multiple views; preserve the single-view result and pointer zoom. |
| Variant/quantity controls | Labeled buttons with aria-pressed for variants, plus/minus limits, disabled unavailable/adding. |
| Checkout stepper, rates and payment choices | aria-current step, labeled address fields with aria-invalid; native country select when multiple choices exist; rate/payment buttons carry aria-pressed. |
| Account code and profile forms | Native labeled controls, email and code step, change-email affordance, pending and validation messages. |
| Consent banner | Non-modal labeled dialog with polite live region and separately actionable consent choices. |
| Scrollbar | Fixed custom thumb, resize, drag and fade after one second; hidden if no scrolling available; touch indicator is noninteractive. |
| Feedback states | Inline errors, skeletons, unavailable states and loading button styles. CSS has additional selectors for toast and unused controls; compare rendered routes before porting any selector as a separate interactive feature. |

## Motion, assets and head

- Lenis uses lerp 0.11 and smooth wheel with multiplier 1. GSAP drives its ticker without lag smoothing. Native router restoration remains configured. Reduced motion bypasses Lenis; CSS removes transitions/animations and the GSAP global timeline is sped up.
- First session curtain holds 0.5s then clips out in 1.1s expo.inOut. Source contains 0.8s / 0.15s / 0.9s navigation wipe code, but the stored seen flag short-circuits it under normal storage. Verify actual behavior before replacing it.
- Route entrances are scheduled after hydration; later navigation uses 60px translate + opacity, 90ms stagger, 1.1s expo.out. Split headings use 60ms stagger, 1.2s expo.out. Process section maps sticky-track progress to opacity/y, layer scale and progress-bar scale.
- Home hero rotates every 5.6s; clip 1.15s expo.inOut, title 1.1s expo.out with 25ms stagger, photo 3.4s expo.out, caption 1.1s expo.out after 0.35s, object entry 1.4s scale elastic and 1.8s rotation expo.out, both after 0.3s. Product gallery clip 1.3s expo.inOut, zoom entry 2.4s expo.out after 0.3s. Cart drawer enters over 0.8s expo.out plus 0.5s backdrop. Quick-view open clip 0.9s expo.out, close clip 0.5s expo.in; overlay 0.5s/0.4s. Exact callbacks and remaining values are indexed in [motion-and-state-inventory.txt](motion-and-state-inventory.txt).
- Marquee drifts at 1.1 or 0.9 pixels per frame, adding half the magnitude of smoothed Lenis velocity. Default track also skews by that velocity, clamped to ±8°. Both wrap at half track width. Reduced-motion version is static. Fixed-rate CSS-only movement would discard velocity response. Measure an equivalent first and document a deviation if exact equivalent is unavailable.
- Styles load Tailwind, the reference rules and overrides. Core colors include cream, dark ink, pink/rose and amber accents; Bricolage Grotesque, Archivo Black, Inter and DM Mono are local WOFF2 files. Accent may be a valid merchant hex or a stable handle-derived palette color. Preserve that input and selectors currently matching inline accents. Responsive rules include the 819/820 boundary, narrow compact widths, 960/1100 navigation rules, 1600px gutters, height limits, coarse pointer and reduced motion. Style ledger captures the full CSS cascade including duplicate and overridden values; computed-token validation needs the browser.
- Merchant images use published media URLs, with the photo treatment fragment used on many surfaces. Grid tiles specify 640×800 and lazy loading. Hero image sets fetchPriority high; other images rely on parent geometry or lack size attributes. Preserve alt text and empty decorative alts, focal cropping, fallback mesh, SVG/PNG marks, and the review-widget product ID hook.
- Root head includes charset, viewport-fit=cover, merchant title/description, OG website/site name/branding, Twitter card, theme color, favicon SVG + PNGs, Apple icon, manifest and font preloads. Route overrides above layer on top of this. Product prices and media meta use `lib/seo/head.ts`; JSON-LD comes from `lib/seo/jsonld.ts`; sitemap helpers from `lib/seo/sitemap.ts`.
- Server middleware stamps runtime browser config and applies a per-request CSP nonce. Preserve the policy inputs and dynamic approved merchant script origins. Preserve sanitization of API HTML and app-script consent. Analytics integrations are merchant scripts; no first-party event catalogue was observed.

## Verification tooling shipped with the original

- Unit tests cover route-tree presence, catalog filters, query keys and freshness, error copy, storage, cart rules, checkout guards, SEO, CSP, sanitization, visual tokens and reduced motion. Some intentionally depend on root deployment files or generated port references missing from the ZIP.
- The end-to-end suite covers guest COD, stock changes, quantity/remove, invalid coupons, OTP, order returns, a second guest purchase, no false “paid” status, duplicate-submit protection, SSR, hydration and narrow-screen overflow.
- The seed, image renderer, rerender script, dev settings, SMTP sink, test stock routes and reference capture/diff scripts are tooling surfaces. Keep them in scope when restoring the executable baseline. Their database dependency is separate from storefront customer traffic.

## Intentional deviations

- Cart, quick view, mobile filters and catalog listboxes now use Base UI focus handling. Keyboard focus is scoped to open dialogs. The selector supports arrow keys, which the reference dropdown did not implement.
- The first checkout return render now uses the SSR-compatible payment heading until storage has loaded. Both versions show the same settled no-token screen. The reference threw a React hydration error during that handoff.
- The drawer and its checkout-options query load when the drawer first opens. Existing cart count, storage keys and SDK request contracts still apply.
- Scroll-bound marquee velocity and circular clip masks retain their original motion paths. Repeat work pauses outside the viewport. A fixed-speed CSS-only marquee or a scale-only mask would change the motion.
- The reference CSS cascade and branded social icons were retained for parity. With reduced motion, removing the permanent compositor hint produced small footer marquee lettering differences in some screenshots. Tailwind v4 theme variables and the palette cover the shared tokens used by the port. A full conversion of every CSS declaration remains open.

## Parity checklist

A checked item records the tested path or behavior. Live hosted payments, merchant-specific variants and unverified interactions remain open.

- [x] Root layout and global SEO
- [x] /
- [x] /shop
- [x] /search
- [x] /collections/$handle
- [x] /products/$handle
- [x] /pages/$handle
- [x] /cart
- [x] /checkout
- [x] /account
- [x] /orders/$id
- [x] /payment/status
- [x] /robots.txt
- [x] /sitemap.xml
- [x] Splat 404 and missing/unreadable resources
- [ ] URL validation, cursor navigation, intent preload and restoration
- [ ] Home sections, editorial fallbacks, mailto and WhatsApp
- [ ] Product selection, gallery, availability, specs and related products
- [x] Cart add/recovery, quantity, remove, discounts and totals
- [x] Checkout address and quote, step navigation and submit guard
- [ ] Guest and signed-in order visibility
- [ ] Provider return, polling, failure/retry, cancellation and settlement
- [x] Local cart/customer state migration and expired token behavior
- [x] Email OTP, profile update and sign-out
- [ ] Signed-in order history with a customer who has existing orders
- [ ] Consent choices, merchant scripts and review widget hook
- [x] Cart drawer primitive
- [x] Quick-view dialog primitive
- [x] Filter sheet primitive
- [x] Sort listbox primitive
- [x] Price listbox primitive
- [ ] Mobile navigation disclosure primitive
- [ ] Hero carousel primitive
- [ ] Product gallery control primitive
- [ ] Variant and quantity control primitives
- [x] Checkout stepper and shipping/payment choices
- [ ] Country select and input primitives
- [ ] Consent banner primitive
- [ ] Custom scrollbar primitive
- [x] Loading, empty and error feedback
- [ ] Curtain, parallax, entrances, magnetic hover, marquee and reduced motion
- [x] SSR HTML, canonical tags, structured data, CSP, media and assets
- [x] Exact SDK contracts and local API verification for catalog, customer, COD checkout and order status
- [x] Mobile, tablet and desktop comparison for the 12 captured route views
- [ ] Pixel parity in the footer marquee and visual coverage of the remaining configured states
- [x] Production build/typecheck and measured performance comparison
- [ ] Equal or better performance on every metric (paint time increased)
