import { Link } from '@tanstack/react-router'
import type { Menu } from '@shopnex/storefront-sdk'
import { FaInstagram, FaWhatsapp } from 'react-icons/fa6'
import { navItemsFromMenu } from '@/app/site-header'
import { BrandWordmark } from '@/components/shared/brand-wordmark'
import { Marquee } from '@/features/home/components/marquee'
import { SHOP_CONTACT, instagramHref, whatsappHref } from '@/lib/shop-contact'

/**
 * The footer, as the reference draws it (temp/index.html 704, styled at 73, 222-223, 400): an alt marquee above a dark
 * footer with the wordmark, link columns and a quiet note.
 *
 * Structure, in the reference's order:
 *   div.mq.alt > div.mqt (8 × word + dot)          ← the alt marquee is OUTSIDE footer.ft, not inside it
 *   footer.ft > div.disp.out.big                    â† the shop's own name, as the oversized ghost word
 *            > div.fc > div × n (b.mono + links)    ← the columns
 *            > p.mono                                â† the quiet note
 *
 * The columns are the `footer` menu's own top-level items and their children (the design's "Shop / Studio / Print notes"
 * shape). A shop with no footer menu still gets the wordmark and the alt marquee; nothing is invented, and no copy is
 * hard-coded.
 */
export function SiteFooter({ menu, shopName }: { menu: Menu | null; shopName: string | null }) {
  const columns = footerColumns(menu)

  return (
    <>
      <FooterMarquee />
      <footer className="ft">
        {/*
         * The logo, not the shop name set in type. The reference prints the name as a 260 px ghost word; that only worked
         * because its name was one short word. A script wordmark at the same scale would be a smear, and printing the
         * artwork beside the name in type would say it twice — so the artwork replaces the word, and the accessible name
         * comes from the `img` role below.
         */}
        <div className="ft-brand">
          <BrandWordmark className="ft-wordmark" />
          {shopName ? <span className="sr-only">{shopName}</span> : null}
        </div>
        {columns.length > 0 ? (
          <div className="fc">
            {columns.map((column) => (
              <div key={column.title}>
                <b className="mono">{column.title}</b>
                {column.links.map((link) =>
                  link.external ? (
                    <a key={link.id} href={link.to} rel="noreferrer">
                      {link.label}
                    </a>
                  ) : (
                    <Link key={link.id} to={link.to}>
                      {link.label}
                    </Link>
                  ),
                )}
              </div>
            ))}
            {/*
             * The shop's own contact column, after the menu's. It is the one column that is not menu data: the storefront
             * contract has no phone or handle field, so these come from `lib/shop-contact.ts`.
             */}
            <div>
              <b className="mono">Contact</b>
              <a href={whatsappHref()} target="_blank" rel="noreferrer">
                {SHOP_CONTACT.phoneDisplay}
              </a>
              <a href={whatsappHref()} target="_blank" rel="noreferrer" className="soc">
                <FaWhatsapp />
                WhatsApp
              </a>
              <a href={instagramHref()} target="_blank" rel="noreferrer" className="soc">
                <FaInstagram />
                @{SHOP_CONTACT.instagram}
              </a>
            </div>
          </div>
        ) : null}
        {shopName ? <p className="mono">© {new Date().getFullYear()} {shopName}</p> : null}
      </footer>
    </>
  )
}

/**
 * The alt marquee (temp/index.html 704, styled by `.mq.alt` at 221 and 238–239).
 *
 * The reference's phrase is three beats: "Free shipping over â‚¹1,999", "Printed layer by layer", "Hand-finished". The middle
 * and last are the studio's own static words and are carried as-is; the first names a price threshold that belongs to the
 * shop's shipping rates, not to the design, so it is **not** copied — a hard-coded ₹1,999 would be a lie in any shop whose
 * free-shipping threshold differs, and this footer renders on every page without that rate loaded.
 *
 * The shared marquee repeats its content to fit the measured band width.
 */
const ALT_WORDS = ['Printed layer by layer', 'Hand-finished']

function FooterMarquee() {
  return <Marquee words={ALT_WORDS} variant="alt" />
}

interface FooterColumn {
  title: string
  links: ReturnType<typeof navItemsFromMenu>
}

export function footerColumns(menu: Menu | null): FooterColumn[] {
  if (!menu || menu.items.length === 0) return []
  const columns: FooterColumn[] = []
  const loose: FooterColumn = { title: menu.title, links: [] }

  for (const item of menu.items) {
    if (item.items.length === 0) {
      loose.links.push(...navItemsFromMenu({ ...menu, items: [item] }))
      continue
    }
    columns.push({ title: item.title, links: navItemsFromMenu({ ...menu, items: item.items }) })
  }

  if (loose.links.length > 0) columns.unshift(loose)
  return columns
}
