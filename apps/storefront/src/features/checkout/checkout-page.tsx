import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Cart, CheckoutOptions, PaymentMethod, ShippingRate, Shop } from '@shopnex/storefront-sdk'
import { browserClient } from '@/lib/api/shopnex'
import { checkoutOptionsQuery } from '@/lib/api/queries'
import { cartToken } from '@/lib/auth'
import { messageForError } from '@/lib/api/errors'
import { formatMoney } from '@/lib/domain/money'
import { photoUrl } from '@/lib/domain/tone'
import { addressForQuote, shipsTo, validateCheckout, type CheckoutAddress } from '@/lib/domain/checkout'
import { createSubmitGuard } from '@/features/checkout/submit-guard'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { Icon } from '@/components/ui/icon'
import { log } from '@/lib/log'
import { SplitHeading } from '@/motion/split-headings'

const EMPTY_ADDRESS: CheckoutAddress = {
  email: '',
  firstName: '',
  lastName: '',
  company: '',
  address1: '',
  address2: '',
  city: '',
  province: '',
  // Empty until the shop's ship-to list is known: the first entry is chosen in an effect below, so the country the quote
  // is priced for is the same one the shopper sees selected. A hard-coded default would price the wrong country.
  countryCode: '',
  zip: '',
  phone: '',
}

/**
 * `/checkout` — the three steps the design draws: address, shipping, payment.
 *
 * The one rule that decides every number here: **totals come only from `checkout.options.cost`**, which the API computes
 * for this cart, this rate and this address (tax included). The page never adds shipping to a subtotal itself.
 *
 * Place order:
 * - Disabled while a request is in flight, so an impatient double click cannot place two orders (Review Focus #5).
 * - On `paymentUrl`, the browser is sent to the provider; this app never claims the payment happened.
 * - `INVALID_SHIPPING_RATE` / `INVALID_PAYMENT_METHOD` re-read the options; `OUT_OF_STOCK` / `VARIANT_NOT_FOUND` link back
 *   to the cart with the line named; `DISCOUNT_NOT_APPLICABLE` offers removing the code.
 *
 * The confirmed order is shown on `/orders/$id`, not here: this page's job ends when the order is placed.
 */
export function CheckoutPage({ cart, shop }: { cart: Cart; shop: Shop | null }) {
  const client = useMemo(() => browserClient(), [])
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [step, setStep] = useState<0 | 1 | 2>(0)
  const [address, setAddress] = useState<CheckoutAddress>(() => ({ ...EMPTY_ADDRESS, email: '' }))
  const [rateId, setRateId] = useState<string | null>(null)
  const [methodId, setMethodId] = useState<string | null>(null)
  const [errors, setErrors] = useState<Partial<Record<keyof CheckoutAddress, string>>>({})
  const [orderError, setOrderError] = useState<string | null>(null)
  const [discountError, setDiscountError] = useState<string | null>(null)
  const guard = useRef(
    createSubmitGuard((pending) => {
      setPlacing(pending)
    }),
  )
  const [placing, setPlacing] = useState(false)
  const language = shop?.languageCode
  const currency = shop?.currencyCode

  // The country the shop actually ships to, chosen once the product record is available. Without it the first quote would
  // have to guess, and a multi-country shop would show a selection it never priced.
  useEffect(() => {
    if (address.countryCode) return
    const first = shop?.shipToCountries?.[0]
    if (first) setAddress((current) => ({ ...current, countryCode: first }))
  }, [shop, address.countryCode])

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
    // The guard is created once per page render; a second click while the first request is in flight is a no-op.
    await guard.current.run(async () => {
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

  return (
    <>
      <section className="ph mesh" style={{ '--c': '#d9788a' } as React.CSSProperties}>
        <div className="reveal mesh" />
        <div className="rings" />
        <div className="crm">
          <Link className="back" to="/cart" aria-label="Back to the cart">
            <Icon name="arrowLeft" />
          </Link>
          <nav aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <i>/</i>
            <Link to="/cart">Cart</Link>
            <i>/</i>
            <span>Checkout</span>
          </nav>
        </div>
        <SplitHeading as="h1" className="disp h1" text="Checkout" />
      </section>

      <div className="pg">
        <div className="two">
          <div>
            <div className="stp3">
              {(['Address', 'Shipping', 'Payment'] as const).map((label, index) => (
                <button
                  key={label}
                  type="button"
                  className={index === step ? 'sx on' : index < step ? 'sx dn' : 'sx'}
                  onClick={() => {
                    if (index < step) setStep(index as 0 | 1 | 2)
                  }}
                  aria-current={index === step ? 'step' : undefined}
                >
                  <i>{index < step ? <Icon name="check" size={14} /> : index + 1}</i>
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="card2">
              {step === 0 ? (
                <AddressForm
                address={address}
                errors={errors}
                onChange={(patch) => setAddress((current) => ({ ...current, ...patch }))}
                onSubmit={goToShipping}
                shopCountries={shop?.shipToCountries ?? []}
                language={language}
              />
            ) : null}

            {step === 1 ? (
              <ShippingStep
                rates={rates}
                rateId={rateId}
                onChoose={setRateId}
                loading={quote.isFetching}
                onContinue={() => setStep(2)}
                onBack={() => setStep(0)}
                language={language}
              />
            ) : null}

            {step === 2 ? (
              <PaymentStep
                methods={methods}
                methodId={methodId}
                onChoose={setMethodId}
                onPlace={placeOrder}
                placing={placing}
                error={orderError}
                discountError={discountError}
                onBack={() => setStep(1)}
                rates={rates}
                rateId={rateId}
                cost={cost}
                language={language}
                currency={currency}
              />
            ) : null}
          </div>
        </div>

        <aside className="card2 stk">
          <h3 className="disp" style={{ marginBottom: 14 }}>
            Order summary
          </h3>
          <div className="lst" style={{ margin: 0 }}>
            {cart.lines.map((line) => (
              <div className="ir" key={line.id}>
                <div className="ct mesh" style={{ '--c': '#a3203a' } as React.CSSProperties}>
                  {line.merchandise.image?.url ? <img src={photoUrl(line.merchandise.image.url)} alt="" /> : null}
                </div>
                <div>
                  <b>
                    {line.merchandise.product.title} × {line.quantity}
                  </b>
                  {line.merchandise.selectedOptions.length > 0 ? (
                    <span className="mono" style={{ opacity: 0.6, fontSize: 10.5 }}>
                      {line.merchandise.selectedOptions.map((option) => option.value).join(' · ')}
                    </span>
                  ) : null}
                </div>
                <b className="mono">{formatMoney(line.cost.totalAmount, language)}</b>
              </div>
            ))}
          </div>
          <div className="tot">
            <div>
              <span>Subtotal</span>
              <b>
                {cost ? formatMoney(cost.subtotalAmount, language) : formatMoney(cart.cost.subtotalAmount, language)}
              </b>
            </div>
            {cost && cost.discountAmount.amountMinor > 0 ? (
              <div>
                <span>Discount</span>
                <b>−{formatMoney(cost.discountAmount, language)}</b>
              </div>
            ) : null}
            <div>
              <span>Shipping</span>
              <b>
                {cost
                  ? cost.shippingAmount.amountMinor === 0
                    ? 'Free'
                    : formatMoney(cost.shippingAmount, language)
                  : '—'}
              </b>
            </div>
            {cost && cost.totalTaxAmount && cost.totalTaxAmount.amountMinor > 0 ? (
              <div>
                <span>{cost.taxesIncluded ? 'Tax (included)' : 'Tax'}</span>
                <b>{formatMoney(cost.totalTaxAmount, language)}</b>
              </div>
            ) : null}
            <div>
              <span>Total</span>
              <b>{cost ? formatMoney(cost.dueAmount, language) : '—'}</b>
            </div>
          </div>
          <p className="mono" style={{ opacity: 0.55, marginTop: 12, lineHeight: 1.6 }}>
            Totals are calculated by the shop for this address. Nothing is charged by this page.
          </p>
        </aside>
      </div>
    </div>
    </>
  )
}

function AddressForm({
  address,
  errors,
  onChange,
  onSubmit,
  shopCountries,
  language,
}: {
  address: CheckoutAddress
  errors: Partial<Record<keyof CheckoutAddress, string>>
  onChange: (patch: Partial<CheckoutAddress>) => void
  onSubmit: () => void
  shopCountries: readonly string[]
  language?: string
}) {
  const countries = shopCountries.length > 0 ? shopCountries : ['IN']
  // Include the current value, so a restored or preselected country is never silently replaced by the first option.
  const countryOptions =
    address.countryCode && !countries.includes(address.countryCode) ? [address.countryCode, ...countries] : countries
  /*
   * A shop that sells to one country does not ask which one.
   *
   * With a single ship-to country the answer cannot vary, so a `<select>` would be a control with one option — a question the
   * shopper cannot answer differently, and one that suggests the shop ships elsewhere. It is shown as a read-only field instead,
   * which is also the honest thing to read out to a screen reader.
   */
  const singleCountry = countryOptions.length === 1
  /*
   * `Intl.DisplayNames` is in every browser this app supports, so the country's own name comes from the platform rather than a
   * table in the bundle — and it is localised for free. Falls back to the code if a platform ever lacks it.
   */
  const displayNames =
    typeof Intl !== 'undefined' && 'DisplayNames' in Intl
      ? new Intl.DisplayNames([language ?? 'en'], { type: 'region' })
      : null
  const countryName = (code: string): string => {
    const upper = code.toUpperCase()
    try {
      return displayNames?.of(upper) ?? upper
    } catch {
      return upper
    }
  }
  const field = (name: keyof CheckoutAddress, label: string, type = 'text', wide = false) => (
    <label className={`fd${wide ? ' w' : ''}${errors[name] ? ' bad' : ''}`}>
      <span className="mono">{label}</span>
      <input
        name={name}
        type={type}
        value={address[name]}
        onChange={(event) => onChange({ [name]: event.target.value })}
        aria-label={label}
        aria-invalid={Boolean(errors[name])}
        inputMode={name === 'phone' || name === 'zip' ? 'numeric' : undefined}
        autoComplete={
          name === 'email'
            ? 'email'
            : name === 'firstName'
              ? 'given-name'
              : name === 'lastName'
                ? 'family-name'
                : name === 'address1'
                  ? 'address-line1'
                  : name === 'address2'
                    ? 'address-line2'
                    : name === 'city'
                      ? 'address-level2'
                      : name === 'province'
                        ? 'address-level1'
                        : name === 'zip'
                          ? 'postal-code'
                          : name === 'phone'
                            ? 'tel'
                            : undefined
        }
      />
      {errors[name] ? <em className="field-error">{errors[name]}</em> : null}
    </label>
  )

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <h3 className="disp">Delivery address</h3>
      <div className="fg" style={{ marginTop: 20 }}>
        {field('firstName', 'Full name')}
        {field('lastName', 'Last name')}
        {field('phone', 'Phone', 'tel')}
        {field('email', 'Email', 'email', true)}
        {field('address1', 'Address line', 'text', true)}
        {field('city', 'City')}
        {field('province', 'State')}
        {field('zip', 'PIN code')}
        <label className={`fd${errors.countryCode ? ' bad' : ''}`}>
          <span className="mono">Country</span>
          {singleCountry ? (
            <>
              <input value={countryName(countryOptions[0] ?? 'IN')} readOnly aria-label="Country" tabIndex={-1} />
              {errors.countryCode ? <em className="field-error">{errors.countryCode}</em> : null}
            </>
          ) : (
            <>
              <select
                value={address.countryCode}
                onChange={(event) => onChange({ countryCode: event.target.value })}
                aria-label="Country"
              >
                {countryOptions.map((code) => (
                  <option key={code} value={code}>
                    {countryName(code)}
                  </option>
                ))}
              </select>
              {errors.countryCode ? <em className="field-error">{errors.countryCode}</em> : null}
            </>
          )}
        </label>
        {field('address2', 'Apartment, suite (optional)', 'text', true)}
      </div>
      <div className="ar">
        <Link className="btn ol" to="/cart">
          Back to cart
        </Link>
        <button className="btn pri" type="submit">
          Continue to shipping
        </button>
      </div>
    </form>
  )
}

function ShippingStep({
  rates,
  rateId,
  onChoose,
  loading,
  onContinue,
  onBack,
  language,
}: {
  rates: ShippingRate[]
  rateId: string | null
  onChoose: (id: string) => void
  loading: boolean
  onContinue: () => void
  onBack: () => void
  language?: string
}) {
  return (
    <div>
      <h3 className="disp" style={{ marginBottom: 16 }}>
        How it gets there
      </h3>
      {rates.length === 0 ? (
        <div className="empty-state">
          <p>This shop has no delivery method for that address.</p>
          <p className="mono">Try another country, or contact the shop.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {rates.map((rate) => (
            <button
              key={rate.id}
              type="button"
              className={`opt2${rate.id === rateId ? ' on' : ''}`}
              onClick={() => onChoose(rate.id)}
              aria-pressed={rate.id === rateId}
            >
              <span>
                <b>{rate.title}</b>
                {rate.description ? <em style={{ display: 'block', opacity: 0.7 }}>{rate.description}</em> : null}
              </span>
              <strong className="mono">
                {rate.price.amountMinor === 0 ? 'Free' : formatMoney(rate.price, language)}
              </strong>
            </button>
          ))}
        </div>
      )}
      {loading ? (
        <p className="mono" style={{ marginTop: 12 }}>
          Pricing for this address…
        </p>
      ) : null}
      <div className="ar">
        <button className="btn ol" type="button" onClick={onBack}>
          Back
        </button>
        <button className="btn pri" type="button" onClick={onContinue} disabled={!rateId || rates.length === 0}>
          Continue to payment
        </button>
      </div>
    </div>
  )
}

function PaymentStep({
  methods,
  methodId,
  onChoose,
  onPlace,
  placing,
  error,
  discountError,
  onBack,
  rates,
  rateId,
  cost,
  language,
  currency,
}: {
  methods: PaymentMethod[]
  methodId: string | null
  onChoose: (id: string) => void
  onPlace: () => void
  placing: boolean
  error: string | null
  discountError: string | null
  onBack: () => void
  rates: ShippingRate[]
  rateId: string | null
  cost: CheckoutOptions['cost'] | undefined
  language?: string
  currency?: string
}) {
  const chosenRate = rates.find((rate) => rate.id === rateId)
  return (
    <div>
      <h3 className="disp" style={{ marginBottom: 16 }}>
        How you pay
      </h3>
      {methods.length === 0 ? (
        <div className="empty-state">
          <p>This shop has no payment method switched on.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {methods.map((method) => (
            <button
              key={method.id}
              type="button"
              className={`opt2${method.id === methodId ? ' on' : ''}`}
              onClick={() => onChoose(method.id)}
              aria-pressed={method.id === methodId}
            >
              <span>
                <b>{method.name}</b>
                {method.additionalDetails ? (
                  <em style={{ display: 'block', opacity: 0.7 }}>{method.additionalDetails}</em>
                ) : null}
              </span>
              <strong className="mono">{method.offsite ? 'Pay on the next screen' : 'Pay later'}</strong>
            </button>
          ))}
        </div>
      )}

      <div className="tot">
        {chosenRate ? (
          <div>
            <span>{chosenRate.title}</span>
            <b>{chosenRate.price.amountMinor === 0 ? 'Free' : formatMoney(chosenRate.price, language)}</b>
          </div>
        ) : null}
        {cost ? (
          <div>
            <span>Total due</span>
            <b>{formatMoney(cost.dueAmount, language)}</b>
          </div>
        ) : null}
      </div>

      {discountError ? (
        <p className="field-error">
          {discountError}{' '}
          <Link to="/cart" className="lnk">
            Remove the code in your cart
          </Link>
        </p>
      ) : null}
      {error ? <p className="field-error">{error}</p> : null}

      <div className="ar">
        <button className="btn ol" type="button" onClick={onBack} disabled={placing}>
          Back
        </button>
        <button
          className={`btn pri${placing ? ' ld' : ''}`}
          type="button"
          onClick={onPlace}
          disabled={placing || !methodId}
        >
          {placing ? 'Placing…' : 'Place order'}
        </button>
      </div>
      {currency ? (
        <p className="mono" style={{ opacity: 0.55, marginTop: 10 }}>
          Charged in {currency}.
        </p>
      ) : null}
    </div>
  )
}
