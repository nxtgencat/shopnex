import { z } from 'zod'

export const catalogSearchSchema = z.object({
  q: z.string().trim().min(1).optional().catch(undefined),
  sort: z.enum(['featured', 'price-asc', 'price-desc', 'newest']).optional().catch(undefined),
  price: z.enum(['all', 'u1', 'm', 'o']).optional().catch(undefined),
  after: z.string().refine((value) => value.trim().length > 0).optional().catch(undefined),
})

export type CatalogSearch = z.infer<typeof catalogSearchSchema>
