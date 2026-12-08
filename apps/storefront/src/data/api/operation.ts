import type { StorefrontClient, storefrontContract } from '@shopnex/storefront-sdk'
import type { ZodType } from 'zod'
import { parseResponse } from '@/data/schemas/response'

export type Transport = () => Promise<StorefrontClient>

export function operation<Args extends unknown[], Result>(
  transport: Transport,
  request: (client: StorefrontClient) => (...args: Args) => Promise<Result>,
  schema: (contract: typeof storefrontContract) => ZodType<Result> | undefined,
) {
  return async (...args: Args): Promise<Result> => {
    const [client, { storefrontContract: contract }] = await Promise.all([
      transport(),
      import('@shopnex/storefront-sdk'),
    ])
    return parseResponse(schema(contract), await request(client)(...args))
  }
}
