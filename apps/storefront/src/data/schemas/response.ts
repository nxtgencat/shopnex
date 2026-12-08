import type { ZodType } from 'zod'

export function parseResponse<Result>(schema: ZodType<Result> | undefined, value: unknown): Result {
  if (!schema) throw new Error('Storefront operation has no response schema')
  return schema.parse(value)
}
