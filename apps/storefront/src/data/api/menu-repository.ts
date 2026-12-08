import { operation, type Transport } from '@/data/api/operation'

export function menuRepository(transport: Transport) {
  return {
    get: operation(
      transport,
      (client) => client.menu.get,
      (contract) => contract.menu.get['~orpc'].outputSchema,
    ),
  }
}
