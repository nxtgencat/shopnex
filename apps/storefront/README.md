# @shopnex/storefront-app

The public storefront for this ShopNex shop: a TanStack Start (React + Vite, server-rendered) app that talks to the
ShopNex **Storefront API** directly. It replaces the Astro/Liquid storefront for this shop and shares no code or theme
with it.

## Run it

```sh
pnpm install
cp apps/storefront/.env.example apps/storefront/.env   # fill the URLs
pnpm --filter @shopnex/storefront-app seed:demo        # optional: the INR demo shop
pnpm dev                                                # admin/API on :3000, this app on :4321
```

For a production-style run:

```sh
pnpm --filter @shopnex/storefront-app build
pnpm --filter @shopnex/storefront-app start             # node server.mjs, PORT defaults to 4321
```

`pnpm dev` at the repo root starts both. `STOREFRONT=none pnpm dev` starts the admin/API alone.

## Configuration

| Variable                       | Used by | What it is                                                                   |
| ------------------------------ | ------- | ---------------------------------------------------------------------------- |
| `SHOPNEX_URL`                  | server  | The API origin server loaders call. **Not** the storefront's own origin.     |
| `SHOPNEX_PUBLIC_URL`           | server  | Fallback public API origin.                                                  |
| `VITE_SHOPNEX_URL`             | browser | The API origin the browser calls (Vite only exposes `VITE_*`).               |
| `VITE_SHOPNEX_PUBLIC_URL`      | browser | Public API origin; may equal the above.                                      |
| `SHOPNEX_PUBLISHABLE_KEY`      | server  | `pk_…` key. Optional on a single-tenant shop; a wrong key is a 401.          |
| `VITE_SHOPNEX_PUBLISHABLE_KEY` | browser | The same key, exposed to the bundle.                                         |
| `APP_URL`                      | server  | This storefront's public origin: canonical URLs, the sitemap, product media. |

`server.mjs` reads `.env` itself (Vite reads it for dev/build only); a real environment variable always wins.

## Source structure

```text
src/
├── app/            # Document shell, navigation, provider wiring and query client
├── components/
│   ├── shared/     # Product tiles, brand, fallback and contact elements
│   └── ui/         # Base UI select wrappers and shared visual primitives
├── data/
│   ├── api/        # HTTP client, resource repositories, query options, keys and error messages
│   └── schemas/    # API response parsing and catalog URL validation
├── features/       # Route views, components, hooks and the cart drawer store
├── lib/            # Env, browser token store, domain rules, formatting and SEO
├── motion/         # Scroll engine, locks, reveal observers and interaction effects
├── routes/         # TanStack Start URLs, loaders, metadata and HTTP handlers
├── server/         # CSP and local test infrastructure
└── styles/         # Reference cascade and Tailwind v4 theme variables
```

- TanStack Start keeps the existing server-rendered catalog and public URLs. Cart, checkout, account and order credentials are available to browser queries only.
- ShopNex repositories use the existing SDK transport and validate each successful response with the matching contract schema. A private API origin serves SSR and the public API origin serves browser requests.
- TanStack Query owns catalog and shopper data. Zustand owns the cart drawer and browser-token subscriptions. Tokens use the existing raw localStorage keys and stay independent on sign-out.
- Base UI supplies dialog and listbox focus handling. The existing layout cascade, brand assets and Lenis/GSAP behavior provide the visual reference. Drawer, quick view and filter popups load on demand.
- Per-request CSP, consent, API HTML sanitization, robots, sitemap and product structured data stay part of the storefront.
- The [migration map](docs/migration-map.md) records compatibility and observed differences. [Performance findings](docs/perf-findings.md) contain the original and comparison measurements.

## Things it deliberately does not do

- **No theme document.** The admin's _Online store → Themes_ editor has no target for this shop: content is edited as
  products, collections, pages and menus. Merchant copy comes from **pages**, never from theme settings.
- **Home content.** Publish merchant pages with the handles `made-in-layers`, `kind-words` and `newsletter` to populate the process, testimonials and newsletter sections. The storefront displays labeled examples or availability copy when content is missing. The newsletter supports a published signup link or a `mailto:` address. The Storefront API has no subscriber endpoint.
- **Storefront API scope.** Wishlist, contact form, invoice download, returns, reorder and back-in-stock have no storefront integration.
- **No "₹X away from free shipping".** `ShippingRate` exposes only the price already priced for the cart, so the cart says
  "Free shipping unlocked" or names the cheapest rate — it never invents a distance.
- **No payment status of its own.** A provider-paid order says "waiting for payment confirmation" and links to the hosted
  page; the app never renders "paid" from a redirect.

## Payments, and where the buyer comes back

The storefront places the order and then hands the browser to the provider's own page, which collects the card
or UPI details. It comes back to **`/payment/status`** on this app, not to the admin's hosted checkout: the storefront sends
`returnUrl` with `checkout.complete`, and the API honours it only on this shop's storefront origin.

`/payment/status` reads the order by **cart token** (`cart.checkoutStatus`) and polls while the money is moving, so a guest
sees the real status without an account. "Paid" is only ever shown from `financialStatus`; the redirect proves nothing.
The webhook is what settles the order.

The cart token stays in `localStorage` until the order settles (paid, refunded or cancelled); it is what lets a buyer
retry a failed payment, and what the return page reads.

## Scripts

| Script                                            | What it does                                                      |
| ------------------------------------------------- | ----------------------------------------------------------------- |
| `pnpm --filter @shopnex/storefront-app dev`       | Vite dev server on :4321                                          |
| `pnpm --filter @shopnex/storefront-app build`     | client + server build into `dist/`                                |
| `pnpm --filter @shopnex/storefront-app start`     | `node server.mjs`                                                 |
| `pnpm --filter @shopnex/storefront-app test`      | `node:test` unit tests and the built-server smoke tests           |
| `pnpm --filter @shopnex/storefront-app typecheck` | `tsc --noEmit`                                                    |
| `pnpm --filter @shopnex/storefront-app seed:demo` | idempotent INR demo catalogue, settings, pages and menus          |
| `node --import tsx server/smtp-sink.ts`                         | local SMTP sink on :1025 (+ `GET :1026/last-code?to=…` for tests) |

## Local sign-in

Email is off by default. The demo seed points the shop's SMTP at `127.0.0.1:1025`; run `node --import tsx server/smtp-sink.ts` and the
next sign-in code is in the sink. The code is never written to a log.
