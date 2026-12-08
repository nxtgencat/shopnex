import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { Menu } from '@shopnex/storefront-sdk'
import { browserClient } from '@/data/api/client'
import { menuQuery } from '@/data/api/queries'

/**
 * The main menu. On the first SSR request the root loader already filled this cache, so the query resolves from it without
 * a second request; after that the browser keeps it fresh for a minute like the rest of the catalog.
 */
export function useMainMenu(initial: Menu | null = null): Menu | null {
  const client = useMemo(() => browserClient(), [])
  const query = useQuery({ ...menuQuery(client, 'main-menu'), retry: false })
  return (query.data as Menu | undefined) ?? initial
}
