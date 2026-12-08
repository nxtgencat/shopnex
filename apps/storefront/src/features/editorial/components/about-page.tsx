import { Link } from '@tanstack/react-router'
import { Icon } from '@/components/ui/icon'
import { SplitHeading } from '@/motion/split-headings'
import { entrance } from '@/components/ui/reveal'
import { ABOUT_CONTACT, ABOUT_INTRO, ABOUT_SECTIONS, ABOUT_STATS, PLA_BADGE } from '@/data/about-content'
import { SHOP_CONTACT, instagramHref, whatsappHref } from '@/lib/shop-contact'
import { toneAt } from '@/lib/domain/tone'

/**
 * `/pages/about` — the storefront's own About page.
 *
 * The shop's pages table is empty, so a merchant-authored body cannot be the source of this page: the About link in the nav
 * has to lead somewhere that is written and designed. Products, collections and images stay dynamic; this page is the
 * studio's own story, laid out in the design's existing vocabulary rather than in prose dropped into a card:
 *
 *   section.ph.mesh          the header and the lead
 *   section.sec > .stats     three facts about the process
 *   section.sec > .about-*   one block per section, each with its label, title and paragraphs
 *   section.nl.mesh          the closing contact block, in the newsletter card's shape
 *
 * Where a merchant *has* published an `about` page, its body is appended after the studio copy: the studio story is the
 * storefront's, and a merchant's own words belong after it rather than instead of it.
 */
export function AboutPage() {
  return (
    <>
      <section className="ph about-head mesh" style={{ '--c': 'var(--ink)' } as React.CSSProperties}>
        <div className="crm">
          <Link className="back" to="/" aria-label="Back home">
            <Icon name="arrowLeft" />
          </Link>
          <nav aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <i>/</i>
            <span>{ABOUT_INTRO.label}</span>
          </nav>
        </div>
        <SplitHeading as="h1" className="disp h1" text={ABOUT_INTRO.title} />
        <p className="lead" style={{ marginTop: 18 }}>
          {ABOUT_INTRO.lead}
        </p>
      </section>

      <section className="sec" style={{ paddingBottom: 0 }}>
        <div className="stats">
          {ABOUT_STATS.map((stat, index) => (
            <div key={stat.label} className="mesh" style={{ '--c': toneAt(index) } as React.CSSProperties} {...entrance}>
              <b className="disp">{stat.value}</b>
              <span className="mono">{stat.label}</span>
              <p>{stat.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="sec">
        <div className="about-sections">
          {ABOUT_SECTIONS.map((section) => (
            <article className="about-section" key={section.id} {...entrance}>
              <div className="about-heading">
                <p className="mono">{section.label}</p>
                <SplitHeading className="disp about-title" text={section.title} />
              </div>
              <div className="about-body">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 32)} className="lead">
                    {paragraph}
                  </p>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/*
       * The material card, in the product page's `PLA` shape. It is the one block that is quoted verbatim from the studio's
       * material notes, so it reads the same wherever a shopper meets it.
       */}
      <section className="sec" style={{ paddingTop: 0 }}>
        <div className="pla-card mesh" style={{ '--c': 'var(--ink)' } as React.CSSProperties}>
          <span className="pla-mark" aria-hidden="true">
            <Icon name="leaf" size={22} />
            <Icon name="cube" size={22} />
          </span>
          <div>
            <p className="mono">{PLA_BADGE.label} · material</p>
            <h2 className="disp big2" style={{ margin: '6px 0 10px' }}>
              {PLA_BADGE.title}
            </h2>
            <p className="lead" style={{ margin: 0 }}>
              {PLA_BADGE.note}
            </p>
          </div>
          <ul className="pla-points mono">
            {PLA_BADGE.points.map((point) => (
              <li key={point}>
                <Icon name="check" size={14} />
                {point}
              </li>
            ))}
          </ul>
          <p className="pla-tagline mono">{PLA_BADGE.tagline}</p>
        </div>
      </section>

      <section className="nl mesh" style={{ '--c': 'var(--ink)' } as React.CSSProperties}>
        <p className="mono">{ABOUT_CONTACT.label}</p>
        <SplitHeading className="disp big2 out" style={{ '--sk': '#fff', marginBottom: 0 } as React.CSSProperties} text={ABOUT_CONTACT.title} />
        <p className="lead" style={{ color: 'inherit', marginTop: 14 }}>
          {ABOUT_CONTACT.body}
        </p>
        <div className="about-contact-links">
          <a className="btn cr mag" href={whatsappHref()} target="_blank" rel="noreferrer">
            WhatsApp {SHOP_CONTACT.phoneDisplay}
          </a>
          <a className="btn ol mag" href={instagramHref()} target="_blank" rel="noreferrer">
            @{SHOP_CONTACT.instagram}
          </a>
          <Link className="btn ol mag" to="/pages/$handle" params={{ handle: 'contact' }}>
            Contact page
          </Link>
        </div>
      </section>

    </>
  )
}
