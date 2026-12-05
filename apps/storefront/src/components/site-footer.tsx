import { Link } from '@tanstack/react-router'
import type { Menu } from '@shopnex/storefront-sdk'
import { navItemsFromMenu } from '@/components/site-header'

/**
 * The footer is the design's: a huge outlined wordmark, link columns from the `footer` menu, and the shop's own name.
 *
 * Menu columns: a top-level item with children becomes a column titled with its label and listing its children (the
 * design's "Shop / Studio / Print notes" shape). Top-level items without children form one column named after the menu.
 * Nothing is invented, and a shop with no footer menu renders the wordmark alone.
 */
export function SiteFooter({ menu, shopName }: { menu: Menu | null; shopName: string | null }) {
  const columns = footerColumns(menu)

  return (
    <footer className="ft">
      <div className="disp out big">{shopName ?? ''}</div>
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
        </div>
      ) : null}
    </footer>
  )
}

interface FooterColumn {
  title: string
  links: ReturnType<typeof navItemsFromMenu>
}

export function footerColumns(menu: Menu | null): FooterColumn[] {
  if (!menu) return []
  const columns: FooterColumn[] = []
  const loose: FooterColumn = { title: menu.title, links: [] }

  for (const item of menu.items) {
    if (item.items.length === 0) {
      loose.links.push(...navItemsFromMenu({ ...menu, items: [item] }))
      continue
    }
    columns.push({
      title: item.title,
      links: navItemsFromMenu({ ...menu, items: item.items }),
    })
  }

  if (loose.links.length > 0) columns.unshift(loose)
  return columns
}
