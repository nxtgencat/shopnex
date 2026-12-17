# Forma for ShopNex

Built against shopnex-ai/shopnex commit `be66447e80abaa7d81124f095fc95c314bf297a8`. The patch registers a sixth theme. It leaves the current theme, credentials and store settings alone.

## Install from the repository root

Use the Node and pnpm versions supported by this checkout. Run the first two commands only once, before this file exists.

```sh
git apply --check Forma-ShopNex.patch
git apply Forma-ShopNex.patch
pnpm install --frozen-lockfile
pnpm --filter shopnex-storefront build
```

Restart the storefront with the updated theme directory. ShopNex serves the available themes at `/shopnex/theme.json`. Deploy the themes directory alongside the build as usual. In development use `pnpm dev`.

## Optional reference catalog

Use a test shop first. This inserts **active** products and **published** pages. It can trigger catalog webhooks. It never clears data, changes currency or publishes a theme. For an existing catalog, skip the demo products and follow the manual content setup below.

1. Finish ShopNex setup and select INR. Configure the root `.env` for the target shop. Check DATABASE_URL, APP_URL and FILES_DIR. Use the same absolute storage directory as the API, or the same configured S3 backend. The default local destination is apps/admin-ui/.data/files. APP_URL must be the public API origin because file URLs are saved with that origin.
2. With PGlite use an absolute database path and stop the app before seeding. Only one process can own that database. For PostgreSQL, run the usual ShopNex migrations first.
3. From the repository root run the following. Append the shop ID for a specific tenant.

```sh
pnpm --filter @shopnex/api exec node --env-file-if-exists=../../.env --import tsx scripts/seed-forma.ts
```

The seed reads `modules/api/scripts/forma.json` and the included WebP files. It checks for existing handles before uploading, adds 11 files, 10 products with the original prices and variants, three collections and seven CMS pages. A repeated run refuses conflicting handles. If the database transaction fails the script attempts to remove its own uploads. No test payments, orders, accounts, OTPs, shipping rates or discounts are created.

4. Start the store. In **Online Store → Themes**, add **Forma**, open **Customize**, and choose the **Forma sample store** style to reproduce the supplied sample copy. Review the preset before publishing. It replaces the home and shared section configuration and includes example delivery and return claims. Replace the sample contact address, shipping terms and privacy copy. Configure actual shipping, payment and discount rules in ShopNex separately.

## Manual content setup and editing

- Create or reuse published pages with handles `about`, `help`, `privacy`, `contact`, `collections`, `wishlist` and `bag`. Their titles and optional rich text come from Online Store → Pages. The page template uses handles for routing. Other pages render their own title and body.
- Under Home, edit or reorder hero slides, benefits, featured items, image promotion, collection tiles and FAQ. Product handle means the segment after `/products/`. Hero slides and picks use live products and allow image overrides. Clear an override to follow the catalog photo. A standalone hero image can link to the primary action. Turn on Cutout for transparent images. Choose collection tiles in both the homepage and shared settings.
- Change the hero's optional Ends at field with a timezone, for example `2027-12-03T23:59:00+05:30`. The browser displays remaining hours, minutes and seconds and the end message on expiry. This is presentation only. It uses the device clock and does not create or enforce an offer.
- Catalog titles, prices, galleries, options, inventory and collection membership come from ShopNex. The sample uses Product type for the colour caption. The editor's Cutout product field identifies a transparent product by handle. The low-price collection preview uses the first 50 products, with up to four matches. Listing pages use ShopNex cursor pagination. Tile counts use the theme API's 50-product collection window.
- Use theme settings for branding, navigation labels, optional menu handles, social links, backgrounds, support details, shopping controls, account messages and order labels. Clear a translated label override to use its locale. Preserve placeholders in account messages. Extra sections may be added below the main templates. The product preview path uses the sample day-tote handle.
- Customer sign-in and orders use ShopNex account routes. The account layout follows the platform's form and order structure. The wishlist stores product handles on the current device. The contact form opens a mail draft. The cart uses the Storefront SDK and links to hosted checkout. Checkout and confirmation use ShopNex's own flow with supported theme branding. The HTML prototype's simulated review, OTP, payment and order records are deliberately omitted.

## Development

Liquid renders the initial HTML. `src/motion.ts` handles the carousel, swipe gestures, pointer movement, scroll effects, reveals and countdown. `src/bag.ts` handles cart mutations. `src/theme.ts` connects interactions, search, filters, variants, image zoom and the wishlist. The original CSS and theme adjustments are in assets. Built theme.js is generated by ShopNex. Funnel fonts and Tabler SVGs ship with their licenses.

The shared renderer adds request-cached `all_products[handle]` and optional customer label overrides. No schema migration or new runtime dependency is needed.

```sh
pnpm --filter shopnex-storefront test
pnpm --filter shopnex-storefront build
```
