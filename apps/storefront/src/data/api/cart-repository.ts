import { operation, type Transport } from '@/data/api/operation'

export function cartRepository(transport: Transport) {
  return {
    get: operation(
      transport,
      (client) => client.cart.get,
      (contract) => contract.cart.get['~orpc'].outputSchema,
    ),
    create: operation(
      transport,
      (client) => client.cart.create,
      (contract) => contract.cart.create['~orpc'].outputSchema,
    ),
    linesAdd: operation(
      transport,
      (client) => client.cart.linesAdd,
      (contract) => contract.cart.linesAdd['~orpc'].outputSchema,
    ),
    linesUpdate: operation(
      transport,
      (client) => client.cart.linesUpdate,
      (contract) => contract.cart.linesUpdate['~orpc'].outputSchema,
    ),
    linesRemove: operation(
      transport,
      (client) => client.cart.linesRemove,
      (contract) => contract.cart.linesRemove['~orpc'].outputSchema,
    ),
    discountCodesUpdate: operation(
      transport,
      (client) => client.cart.discountCodesUpdate,
      (contract) => contract.cart.discountCodesUpdate['~orpc'].outputSchema,
    ),
    checkoutStatus: operation(
      transport,
      (client) => client.cart.checkoutStatus,
      (contract) => contract.cart.checkoutStatus['~orpc'].outputSchema,
    ),
  }
}
