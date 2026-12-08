import { operation, type Transport } from '@/data/api/operation'

export function pagesRepository(transport: Transport) {
  return {
    list: operation(
      transport,
      (client) => client.pages.list,
      (contract) => contract.pages.list['~orpc'].outputSchema,
    ),
    getByHandle: operation(
      transport,
      (client) => client.pages.getByHandle,
      (contract) => contract.pages.getByHandle['~orpc'].outputSchema,
    ),
  }
}
