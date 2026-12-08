import { operation, type Transport } from '@/data/api/operation'

export function checkoutRepository(transport: Transport) {
  return {
    options: operation(
      transport,
      (client) => client.checkout.options,
      (contract) => contract.checkout.options['~orpc'].outputSchema,
    ),
    complete: operation(
      transport,
      (client) => client.checkout.complete,
      (contract) => contract.checkout.complete['~orpc'].outputSchema,
    ),
    retry: operation(
      transport,
      (client) => client.checkout.retry,
      (contract) => contract.checkout.retry['~orpc'].outputSchema,
    ),
  }
}
