import { useLoaderData, useRouteContext } from '@tanstack/react-router'
import { Link } from '@tanstack/react-router'
import { ThemesProblem } from './definition'
import { ThemeEditor } from './[id]/theme-editor'

export function ThemeEditorPage() {
  const { theme, storefront, definition, previewCatalog } = useLoaderData({ from: '/admin/online-store/editor/$id' })
  // The shop currency, for formatting a picked product's price when a product field fills sibling fields
  const currency = useRouteContext({
    from: '/admin/online-store/editor/$id',
    select: (context) => context.access.tenant?.shop.currency ?? 'USD',
  })
  if (!definition) {
    return (
      <ThemesProblem>
        {storefront.storefrontError ?? (
          <>
            <strong>{theme.name}</strong> is a copy of a theme this storefront does not include, so it cannot be edited.{' '}
            <Link to="/admin/online-store" className="underline">
              Back to themes
            </Link>
          </>
        )}
      </ThemesProblem>
    )
  }
  return (
    <ThemeEditor
      key={theme.id}
      definition={definition}
      previewCatalog={previewCatalog}
      storefrontUrl={storefront.storefront?.url ?? ''}
      theme={{ id: theme.id, name: theme.name, live: theme.role === 'live' }}
      currency={currency}
      initialDraft={theme.draft}
      initialPublished={theme.published}
    />
  )
}
