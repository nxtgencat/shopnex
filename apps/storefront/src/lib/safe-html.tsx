import sanitizeHtml from 'sanitize-html'

/**
 * The one renderer for API HTML: product descriptions and page bodies.
 *
 * ShopNex sanitizes on the way out; this is the second layer, so a compromised or misconfigured backend still cannot run
 * script in the storefront. It is `sanitize-html` rather than DOMPurify because it needs no DOM: the same function runs
 * during SSR, in the browser and in the test runner, so the server and the client produce identical markup.
 *
 * Allowed: the prose the design styles. Gone: `<script>`, `<style>`, `<iframe>`, `<object>`, form controls, every `on*`
 * attribute, and any URL scheme other than http(s), mailto and tel.
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'p',
    'br',
    'hr',
    'strong',
    'b',
    'em',
    'i',
    'u',
    's',
    'small',
    'sub',
    'sup',
    'span',
    'div',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'ul',
    'ol',
    'li',
    'blockquote',
    'pre',
    'code',
    'a',
    'img',
    'figure',
    'figcaption',
    'table',
    'thead',
    'tbody',
    'tfoot',
    'tr',
    'th',
    'td',
    'caption',
  ],
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'width', 'height', 'loading'],
    '*': ['class'],
  },
  // Only these schemes survive; javascript:, data:, vbscript: and friends are dropped with their attribute.
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  transformTags: {
    // A link that leaves the shop opens in a tab and cannot reach back through window.opener.
    a: (tagName, attribs) => {
      const external = typeof attribs.href === 'string' && /^https?:/i.test(attribs.href)
      return {
        tagName,
        attribs: external ? { ...attribs, target: '_blank', rel: 'noopener noreferrer' } : attribs,
      }
    },
  },
}

/** Clean one HTML fragment with this app's policy. Pure; the same result on the server and in the browser. */
export function sanitizeApiHtml(html: string): string {
  return sanitizeHtml(html, OPTIONS)
}

/**
 * The one component that renders API HTML. `<SafeHtml>` is a name for the policy, so a reviewer can search for every
 * place raw HTML is allowed: there are exactly three (product description, page body, step body), and all of them go
 * through this file.
 */
export function SafeHtml({ html, className }: { html: string; className?: string }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: sanitizeApiHtml(html) }} />
}
