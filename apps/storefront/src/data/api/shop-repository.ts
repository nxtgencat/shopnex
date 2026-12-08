import { operation, type Transport } from '@/data/api/operation'

export function shopRepository(transport: Transport) {
  return {
    get: operation(
      transport,
      (client) => client.shop.get,
      (contract) => contract.shop.get['~orpc'].outputSchema,
    ),
  }
}
