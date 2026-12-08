import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Cart, CheckoutOptions, Shop } from '@shopnex/storefront-sdk'
import { browserClient } from '@/data/api/client'
import { checkoutOptionsQuery } from '@/data/api/queries'
import { messageForError } from '@/data/api/errors'
import { addressForQuote, checkoutCountries, shipsTo, validateCheckout, type CheckoutAddress } from '@/lib/domain/checkout'
import { createSubmitGuard } from '@/features/checkout/submit-guard'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { log } from '@/lib/log'

const EMPTY_ADDRESS: CheckoutAddress = {
  email: '',
  firstName: '',
  lastName: '',
  company: '',
  address1: '',
  address2: '',
  city: '',
  province: '',
  countryCode: '',
  zip: '',
  phone: '',
}

export function useCheckout(cart: Cart, shop: Shop | null) {
  const client = useMemo(() => browserClient(), [])
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [step, setStep] = useState<0 | 1 | 2>(0)
  const [draft, setAddress] = useState<CheckoutAddress>(EMPTY_ADDRESS)
  const countries = checkoutCountries(shop?.shipToCountries ?? [])
  const address = { ...draft, countryCode: draft.countryCode || countries[0] || '' }
  const [rateId, setRateId] = useState<string | null>(null)
  const [methodId, setMethodId] = useState<string | null>(null)
  const [errors, setErrors] = useState<Partial<Record<keyof CheckoutAddress, string>>>({})
  const [orderError, setOrderError] = useState<string | null>(null)
  const [discountError, setDiscountError] = useState<string | null>(null)
  const [placing, setPlacing] = useState(false)
  const [guard] = useState(() => createSubmitGuard(setPlacing))

  // The quote is keyed by cart + address + rate. Typing an address would otherwise fire one `checkout.options` request per
  // character; the quote only needs the address when a step is submitted, so it is debounced.
  const quotedAddress = useDebouncedValue(addressForQuote(address), 600)
  const quote = useQuery({
    ...checkoutOptionsQuery(client, cart.id, { ...quotedAddress, shippingRateId: rateId ?? undefined }),
    retry: false,
  })
  const options = quote.data as CheckoutOptions | undefined

  useEffect(() => {
    if (!options) return
    // Pick the API's own default (the first rate/method) the first time options arrive, and keep a choice the shopper made.
    if (!rateId && options.shippingRates[0]) setRateId(options.shippingRates[0].id)
    if (!methodId && options.paymentMethods[0]) setMethodId(options.paymentMethods[0].id)
  }, [options, rateId, methodId])

  const rates = options?.shippingRates ?? []
  const methods = options?.paymentMethods ?? []
  const cost = options?.cost

  const goToShipping = () => {
    const next = validateCheckout(address)
    // The shop's ship-to list is a hard gate, not a hint: a country it does not serve stops here.
    if (address.countryCode && !shipsTo(address.countryCode, shop?.shipToCountries ?? [])) {
      next.countryCode = 'This shop does not deliver there'
    }
    setErrors(next)
    if (Object.keys(next).length > 0) return
    setStep(1)
  }

  const placeOrder = async () => {
    await guard.run(async () => {
      const next = validateCheckout(address)
      setErrors(next)
      if (Object.keys(next).length > 0) {
        setStep(0)
        return
      }
      setOrderError(null)
      setDiscountError(null)
      try {
        const result = await client.checkout.complete({
          cartId: cart.id,
          email: address.email.trim(),
          name: `${address.firstName.trim()} ${address.lastName.trim()}`.trim(),
          phone: address.phone.trim() || undefined,
          shippingAddress: {
            firstName: address.firstName.trim(),
            lastName: address.lastName.trim(),
            company: address.company.trim() || undefined,
            address1: address.address1.trim(),
            address2: address.address2.trim() || undefined,
            city: address.city.trim(),
            province: address.province.trim() || undefined,
            countryCode: address.countryCode.toUpperCase(),
            zip: address.zip.trim(),
            phone: address.phone.trim() || undefined,
          },
          ...(rateId ? { shippingRateId: rateId } : {}),
          ...(methodId ? { paymentMethodId: methodId } : {}),
          // Come back to this storefront after paying, in its own design, rather than the admin's hosted page
          returnUrl: `${window.location.origin}/payment/status`,
        })
        // The API answered. A hosted payment takes over the tab; an order without one goes to its placed screen.
        if (result.paymentUrl) {
          window.location.assign(result.paymentUrl)
          return
        }
        if (result.paymentError) {
          setOrderError(result.paymentError)
          return
        }
        await queryClient.invalidateQueries({ queryKey: ['cart'] })
        // The cart token stays: it is what lets this browser read the order's payment state (and retry it) without an
        // account. The placed pages clear it once the order has settled — paid, refunded or cancelled.
        await navigate({ to: '/orders/$id', params: { id: result.orderId } })
      } catch (error) {
        log.error('checkout complete', error)
        const message = messageForError(error)
        setOrderError(message)
        if (/code|coupon/i.test(message)) setDiscountError(message)
        // A stale rate or method is fixed by re-reading the options, not by asking the shopper to guess.
        void quote.refetch()
      }
    })
  }

  return {
    step,
    setStep,
    address,
    countries,
    setAddress,
    rateId,
    setRateId,
    methodId,
    setMethodId,
    errors,
    orderError,
    discountError,
    placing,
    rates,
    methods,
    cost,
    goToShipping,
    placeOrder,
    loadingQuote: quote.isFetching,
  }
}
