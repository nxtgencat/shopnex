import { operation, type Transport } from '@/data/api/operation'

export function productsRepository(transport: Transport) {
  return {
    list: operation(
      transport,
      (client) => client.products.list,
      (contract) => contract.products.list['~orpc'].outputSchema,
    ),
    getByHandle: operation(
      transport,
      (client) => client.products.getByHandle,
      (contract) => contract.products.getByHandle['~orpc'].outputSchema,
    ),
    facets: operation(
      transport,
      (client) => client.products.facets,
      (contract) => contract.products.facets['~orpc'].outputSchema,
    ),
  }
}
