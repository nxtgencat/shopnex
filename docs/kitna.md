# Kitna

India domestic delivery prices at checkout, from a rate card you control.

Kitna is a bundled ShopNex carrier app. Once a buyer has entered an address, checkout asks it what shipping
costs for this cart, from this PIN to that PIN. It answers in rupees, for one parcel, with the couriers you
switch on.

## What it does

- Prices **PIN to PIN** using the first digit of each PIN as the region: `110001` to `110002` is one zone,
  `110001` to `400001` is another, and a different zone costs `zoneMultiplier` (1.3× by default).
- Bills the way Indian couriers do: a **1 kg minimum**, then **500 g steps rounded up**. A 1.8 kg parcel is
  billed at 2 kg.
- Takes the **heavier** of the items' weight and the box's volumetric weight, `(L × W × H) ÷ 5000`.
- Offers **Cash on Delivery** honestly: the contract carries no payment method, so Kitna can show the COD
  surcharge as its own rate beside the prepaid one rather than guessing.
- Never slows checkout down: the pricing is arithmetic over your rate card, with no network call at all.

## What it does not do

- **It does not quote live courier rates.** There is no public unauthenticated rate API for Indian couriers.
  The numbers come from the rate card you maintain, and checkout shows them as your shipping options.
- **No labels, tracking, pickups, manifests, or RTO/NDR workflows.**
- **No international shipping.** A destination outside India gets no rates.
- **No currency conversion.** A shop that is not in INR gets no rates, and the settings page says so.
- **No per-product weights.** ShopNex stores none, so every item counts at one weight you set and the whole
  cart ships as one box.

## Getting started

1. Start ShopNex with the app: `pnpm --filter @shopnex/kitna dev`, or `docker compose --profile kitna up`.
   Set `KITNA_APP_KEY` to a `snxk_…` private key, the same way the other bundled apps do.
2. Install **Kitna** from Settings → Shipping.
3. Open the app's settings page:
   - Enter the **PIN you ship from**.
   - Correct the **rate card** against your own courier contract. The defaults are indicative retail
     estimates and are labelled as such.
   - Press **I've checked these rates**. Nothing is quoted until you do, and editing any number clears the
     confirmation so the next change gets the same look.
4. Place a test order with an Indian address and check what checkout offers.

## The rate card

Stored in your shop's own ShopNex data, under `config`, as JSON. Each courier row is rupees for the first
500 g in the same zone, plus a per-extra-500 g rate, a COD percentage and floor, and a delivery window.
`zoneMultiplier` and `volumetricDivisor` apply to the whole card. The settings page edits every one.

The default eight are India Post, Shadowfax, Xpressbees, DTDC, Ekart, Ecom Express, Delhivery and Blue Dart.
Each row can be switched off in the settings page. Adding a courier of your own is not supported yet: the card
ships with these eight, and corrections to their numbers are what the page edits.

A field left empty keeps the amount it already had, so clearing one to retype it never silently turns a rate
into ₹0.

## The cap on rates

ShopNex keeps at most 20 rates from one app. Kitna offers the cheapest rate from **every** courier you switched
on before it offers a courier's second-best, so adding Express or Surface cannot make a courier vanish from
checkout — it only trims each courier's own alternatives. The settings page says when your card offers more than
20, with the count.

## Why it is not ready after install

A fresh install has a valid rate card full of estimates. Without a gate, it would quote invented rupee
amounts under real courier names on the first page load. Readiness needs all three of: a ship-from PIN, a
confirmed rate card, and an INR shop. Editing a rate takes the confirmation away again.

## Failure behaviour

Any reason it cannot price — no PIN, a PIN that is not six digits, a cart entirely fulfilled by another app
(such as CJ Dropshipping), a parcel over 50 kg, every courier switched off — answers with no rates rather
than an error. Checkout then falls back to your flat shipping rates, so a buyer never sees a shipping step
that failed.

## Files

- `apps/kitna/src/tariff.ts` — the rate card type, the defaults, and validation.
- `apps/kitna/src/pricing.ts` — the arithmetic: weight, slabs, zones, COD, ETA.
- `apps/kitna/src/config.ts` — settings storage, the confirmation gate, readiness.
- `apps/kitna/src/rates.ts` — the one function ShopNex's request goes through.
- `apps/kitna/src/server.tsx` — routes, registration, the settings page wiring.
- `apps/kitna/tests/` — the rupee amounts, pinned.
