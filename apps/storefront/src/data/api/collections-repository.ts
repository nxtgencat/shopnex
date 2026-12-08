import { operation, type Transport } from '@/data/api/operation'

export function collectionsRepository(transport: Transport) {
  return {
    list: operation(
      transport,
      (client) => client.collections.list,
      (contract) => contract.collections.list['~orpc'].outputSchema,
    ),
    getByHandle: operation(
      transport,
      (client) => client.collections.getByHandle,
      (contract) => contract.collections.getByHandle['~orpc'].outputSchema,
    ),
  }
}
