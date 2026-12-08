import { operation, type Transport } from '@/data/api/operation'

export function customerRepository(transport: Transport) {
  return {
    get: operation(
      transport,
      (client) => client.customer.get,
      (contract) => contract.customer.get['~orpc'].outputSchema,
    ),
    requestCode: operation(
      transport,
      (client) => client.customer.requestCode,
      (contract) => contract.customer.requestCode['~orpc'].outputSchema,
    ),
    signIn: operation(
      transport,
      (client) => client.customer.signIn,
      (contract) => contract.customer.signIn['~orpc'].outputSchema,
    ),
    signOut: operation(
      transport,
      (client) => client.customer.signOut,
      (contract) => contract.customer.signOut['~orpc'].outputSchema,
    ),
    update: operation(
      transport,
      (client) => client.customer.update,
      (contract) => contract.customer.update['~orpc'].outputSchema,
    ),
    orders: operation(
      transport,
      (client) => client.customer.orders,
      (contract) => contract.customer.orders['~orpc'].outputSchema,
    ),
    order: operation(
      transport,
      (client) => client.customer.order,
      (contract) => contract.customer.order['~orpc'].outputSchema,
    ),
  }
}
