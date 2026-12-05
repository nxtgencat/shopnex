/**
 * A merchant page can drive the design's "how it's made" section: its body is parsed into steps at each `##` (`<h2>`)
 * heading, so the words on the home page are the merchant's own — never a paragraph written into the bundle.
 *
 * Parsing is deliberately small and pure: split the sanitized HTML on top-level `<h2>` elements, keep each heading as a
 * step title and the markup between it as the step body. Text before the first heading becomes the section's intro.
 * No DOM is used, so this runs on the server during SSR and in the test runner alike.
 */
export interface PageStep {
  title: string
  bodyHtml: string
}

export interface ParsedSteps {
  introHtml: string
  steps: PageStep[]
}

const H2 = /<h2\b[^>]*>([\s\S]*?)<\/h2>/gi

/** Strip tags for a short, plain label (a step title, an announcement). */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+));/gi, (_, dec: string, hex: string) =>
      String.fromCodePoint(dec ? Number.parseInt(dec, 10) : Number.parseInt(hex, 16)),
    )
    .replace(/&(rsquo|lsquo);/g, "'")
    .replace(/&(rdquo|ldquo);/g, '"')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&hellip;/g, '…')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Split a page body into its intro and its `##` steps. A body with no headings yields no steps, and the caller omits the
 * section rather than inventing a sequence.
 */
export function parseSteps(html: string): ParsedSteps {
  const matches = [...html.matchAll(H2)]
  if (matches.length === 0) return { introHtml: html.trim(), steps: [] }

  const first = matches[0]
  const introHtml = first && first.index !== undefined ? html.slice(0, first.index).trim() : ''
  const steps: PageStep[] = []

  for (let i = 0; i < matches.length; i += 1) {
    const match = matches[i]
    if (!match || match.index === undefined) continue
    const headingEnd = match.index + match[0].length
    const next = matches[i + 1]
    const end = next?.index !== undefined ? next.index : html.length
    steps.push({
      title: plainText(match[1] ?? ''),
      bodyHtml: html.slice(headingEnd, end).trim(),
    })
  }

  return { introHtml, steps }
}
