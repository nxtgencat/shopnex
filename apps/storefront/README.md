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

## How it is put together

- **Routes** (`src/routes`): `/`, `/shop`, `/search`, `/products/$handle`, `/collections/$handle`, `/pages/$handle` are
  server-rendered with real `<title>`, meta, canonical, Open Graph and JSON-LD; `/cart`, `/checkout`, `/account`,
  `/orders/$id` and `/payment/status` are client-rendered because their credential is a browser-held token.
- **Data** (`src/lib/api`): one TanStack Query layer over `@shopnex/storefront-sdk`. SSR calls the API origin directly;
  the browser calls the public origin. There is no proxy, no cookie and no server session.
- **Identity**: the customer token and the cart token live in `localStorage` (`layered.customer-token`,
  `layered.cart-id`), exactly as the SDK expects. A 401 clears the customer token once and keeps the cart.
- **Design**: the tokens and component rules in `src/styles/tokens.css` are the design's own; `app.css` adds the states
  the design does not draw (skeletons, empty states, field errors, the image fallback, prose).
- **Security**: a per-request nonce CSP (`src/server/csp.ts`, attached in `src/start.ts`), no third-party scripts until
  the shopper consents, and all API HTML passes through `src/lib/safe-html.tsx`.

## Things it deliberately does not do

- **No theme document.** The admin's _Online store → Themes_ editor has no target for this shop: content is edited as
  products, collections, pages and menus. Merchant copy comes from **pages**, never from theme settings.
- **No fake features.** Wishlist, newsletter, contact form, invoice download, returns, reorder and back-in-stock are not
  in the Storefront API, so they are absent rather than mocked.
- **No "₹X away from free shipping".** `ShippingRate` exposes only the price already priced for the cart, so the cart says
  "Free shipping unlocked" or names the cheapest rate — it never invents a distance.
- **No payment status of its own.** A provider-paid order says "waiting for payment confirmation" and links to the hosted
  page; the app never renders "paid" from a redirect.

## Payments, and where the buyer comes back

The storefront places the order and then hands the browser to the provider (Cashfree's own page), which collects the card
or UPI details. It comes back to **`/payment/status`** on this app, not to the admin's hosted checkout: the storefront sends
`returnUrl` with `checkout.complete`, and the API honours it only on this shop's storefront origin.

`/payment/status` reads the order by **cart token** (`cart.checkoutStatus`) and polls while the money is moving, so a guest
sees the real status without an account. "Paid" is only ever shown from `financialStatus`; the redirect proves nothing.
The webhook is what settles the order.

The cart token stays in `localStorage` until the order settles (paid, refunded or cancelled); it is what lets a buyer
retry a failed payment, and what the return page reads.

### Testing a real sandbox payment

`tests/e2e/cashfree-sandbox.spec.ts` runs the whole round trip. It is skipped unless:

- the Cashfree app is installed for the shop and its keys are verified (Admin → Settings → Payments → Cashfree);
- `CASHFREE_APP_URL` is an **https** tunnel — Cashfree must be able to reach the app's webhook, or the order never
  turns paid and the test reports a false failure.

```sh
cloudflared tunnel --url http://localhost:5200       # the Cashfree app
# .env: CASHFREE_APP_URL=https://<tunnel>
CASHFREE_APP_URL=https://<tunnel> pnpm --filter @shopnex/storefront-app exec playwright test tests/e2e/cashfree-sandbox.spec.ts
```

Cashfree **sandbox** accepts an `http` return URL (this app on `localhost:4321`); **production** requires `https`, which
is a property of the shop's own address, not of this app.

## Scripts

| Script                                            | What it does                                                      |
| ------------------------------------------------- | ----------------------------------------------------------------- |
| `pnpm --filter @shopnex/storefront-app dev`       | Vite dev server on :4321                                          |
| `pnpm --filter @shopnex/storefront-app build`     | client + server build into `dist/`                                |
| `pnpm --filter @shopnex/storefront-app start`     | `node server.mjs`                                                 |
| `pnpm --filter @shopnex/storefront-app test`      | `node:test` unit tests and the built-server smoke tests           |
| `pnpm --filter @shopnex/storefront-app typecheck` | `tsc --noEmit`                                                    |
| `pnpm --filter @shopnex/storefront-app seed:demo` | idempotent INR demo catalogue, settings, pages and menus          |
| `tsx server/smtp-sink.ts`                         | local SMTP sink on :1025 (+ `GET :1026/last-code?to=…` for tests) |

## Local sign-in

Email is off by default. The demo seed points the shop's SMTP at `127.0.0.1:1025`; run `tsx server/smtp-sink.ts` and the
next sign-in code is in the sink. The code is never written to a log.
