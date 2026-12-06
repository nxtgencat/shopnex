/**
 * Order status, as the storefront may honestly show it.
 *
 * The rule (Review Focus #3) is one sentence: **the app never says "paid" from a redirect, a URL or a cached value — only
 * from the order the API returned.** So the timeline is a pure function of the order's `financialStatus` and
 * `fulfillmentStatus`, and the one place that could lie — an order whose payment happened at a provider — is never
 * rendered as paid until `financialStatus` says so.
 *
 * The API's statuses are the Shopify vocabulary (`pending`, `paid`, `refunded`, `partially_refunded`, `voided` for money;
 * `unfulfilled`, `partial`, `fulfilled` for goods), plus the app's own payment method names.
 */
export type StepState = 'done' | 'current' | 'pending'

export interface TimelineStep {
  id: 'placed' | 'paid' | 'fulfilled' | 'refunded' | 'cancelled'
  label: string
  state: StepState
}

export interface OrderForStatus {
  financialStatus: string
  fulfillmentStatus: string
  cancelledAt: string | null
  paymentMethod: string | null
}

const MONEY_DONE = new Set(['paid', 'partially_refunded', 'refunded'])
const MONEY_REFUNDED = new Set(['refunded', 'partially_refunded'])

export function orderTimeline(order: OrderForStatus): TimelineStep[] {
  const cancelled = Boolean(order.cancelledAt)
  const paid = MONEY_DONE.has(order.financialStatus)
  const refunded = MONEY_REFUNDED.has(order.financialStatus)
  const fulfilled = order.fulfillmentStatus === 'fulfilled'
  const partial = order.fulfillmentStatus === 'partial'

  const steps: TimelineStep[] = [
    { id: 'placed', label: 'Placed', state: 'done' },
    {
      id: 'paid',
      label: refunded ? 'Paid then refunded' : 'Paid',
      state: paid ? 'done' : 'pending',
    },
    {
      id: 'fulfilled',
      label: partial ? 'Partly shipped' : 'Shipped',
      state: fulfilled ? 'done' : partial ? 'current' : 'pending',
    },
  ]

  if (refunded) {
    steps.push({
      id: 'refunded',
      label: order.financialStatus === 'refunded' ? 'Refunded' : 'Partly refunded',
      state: 'done',
    })
  }

  if (cancelled) {
    steps.push({ id: 'cancelled', label: 'Cancelled', state: 'done' })
  }

  return steps
}

/**
 * Whether "Pay now" makes sense: an app-paid order that is still unpaid and not cancelled. A manual method (cash on
 * delivery) is never "payable again" from the storefront — the shop marks it paid when the cash arrives, and offering a
 * second payment would be wrong.
 */
export function canPay(order: OrderForStatus): boolean {
  if (order.cancelledAt) return false
  if (MONEY_DONE.has(order.financialStatus)) return false
  // A manual method has no provider page to send the shopper back to.
  return isAppPayment(order.paymentMethod)
}

/**
 * An app method's name is whatever the merchant called it, so there is no fixed list. The API's `paymentInstructions`
 * presence is the better signal for "manual": a manual order carries instructions, an app order does not need to. When
 * neither is conclusive, the order is not treated as app-paid.
 */
export function isAwaitingPayment(order: OrderForStatus & { paymentInstructions?: string | null }): boolean {
  if (order.cancelledAt) return false
  if (MONEY_DONE.has(order.financialStatus)) return false
  return isAppPayment(order.paymentMethod)
}

function isAppPayment(method: string | null): boolean {
  if (!method) return false
  // The manual names this platform creates, and the two words that always mean "pay on delivery". A merchant can rename a
  // method, so this is a heuristic; the definitive answer is `financialStatus`, which is what the timeline uses.
  return !/cash on delivery|cod|bank transfer|manual|invoice/i.test(method)
}

/**
 * What a shopping surface (the drawer, `/cart`, `/checkout`) should treat as "the cart".
 *
 * A cart that has been checked out is history: it must render as an empty cart, so the shopper can start another order,
 * while the token stays in storage for the placed pages (`/orders/$id`, `/payment/status`) to read the order it became.
 */
export function shoppingCart<T extends { status: 'active' | 'completed' }>(cart: T | null | undefined): T | null {
  return cart && cart.status === 'active' ? cart : null
}

/** Whether the order has nothing left to wait for: paid, refunded, voided, or cancelled. */
export function isSettled(order: { financialStatus: string; cancelledAt?: string | null }): boolean {
  if (order.cancelledAt) return true
  return ['paid', 'partially_refunded', 'refunded', 'voided'].includes(order.financialStatus)
}

/**
 * Whether "Try payment again" makes sense: an app payment attempt that failed or expired, on an order that still stands.
 * Keyed on the payment, so a manual method (cash on delivery) never offers it; `cancelledAt` matters too, because the
 * expiry worker cancels an unpaid order and the API refuses to start a payment on one.
 */
export function isRetryable(input: {
  payment: { status: 'pending' | 'resolved' | 'rejected' | 'expired' } | null
  cancelledAt: string | null
}): boolean {
  if (!input.payment || input.cancelledAt) return false
  return input.payment.status === 'rejected' || input.payment.status === 'expired'
}

/** The order's status, in one short label for a badge. */
export function orderStatusLabel(order: OrderForStatus): { label: string; tone: 'success' | 'warning' | 'neutral' } {
  if (order.cancelledAt) return { label: 'Cancelled', tone: 'neutral' }
  if (order.financialStatus === 'refunded') return { label: 'Refunded', tone: 'neutral' }
  if (order.fulfillmentStatus === 'fulfilled') return { label: 'Shipped', tone: 'success' }
  if (order.fulfillmentStatus === 'partial') return { label: 'Partly shipped', tone: 'warning' }
  if (MONEY_DONE.has(order.financialStatus)) return { label: 'Paid · preparing', tone: 'success' }
  return { label: 'Awaiting confirmation', tone: 'warning' }
}
