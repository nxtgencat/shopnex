// The settings page, embedded in the ShopNex admin. It has one job beyond editing: telling the truth about what
// these numbers are. They come from the merchant's own rate card, so the page says so, says when the card has not
// been checked, and refuses to look ready until it has.
import { Badge, Banner, Button, Card, Form, Page, Select, Text, TextField } from '@shopnex/app/ui'
import type { Config } from './config'
import { isReady } from './config'
import type { CodMode } from './tariff'
import { MAX_RATES } from './pricing'

export type SettingsView = {
  config: Config
  /** The shop's currency: anything but INR can never quote */
  currency: string
  /** Set when ShopNex didn't take the carrier service */
  carrierError: string | null
  /** Switched off by staff in Settings → Shipping */
  carrierOff: boolean
  /**
   * How many rates the current card would offer for a typical cart, and how many couriers have one. Above
   * ShopNex's cap the cheapest per courier survive, so a merchant needs to know before one is pushed out.
   */
  offered?: { rates: number; couriers: number; active: number }
}

/** Every rupees field is a value a merchant types, not one they nudge: a fraction must be accepted as typed. */
const anyStep = 'any'

export function SettingsPage({ config, currency, carrierError, carrierOff, offered }: SettingsView) {
  const { tariff, parcel } = config
  const ready = isReady(config, currency)
  const confirmed = Boolean(tariff.confirmedAt)
  const rupees = currency === 'INR'
  const modes = new Set(tariff.modes)
  const overCap = Boolean(offered && offered.rates > MAX_RATES)

  return (
    <Page
      title="Kitna"
      subtitle="India delivery prices at checkout, from a rate card you control."
      actions={<Badge tone={ready ? 'success' : 'warning'}>{ready ? 'Quoting rates' : 'Not set up'}</Badge>}
    >
      {carrierError ? (
        <Banner tone="critical" title="ShopNex didn't accept the carrier service">
          {carrierError}
        </Banner>
      ) : carrierOff ? (
        <Banner tone="warning" title="Switched off">
          Kitna rates are switched off in Settings → Shipping.
        </Banner>
      ) : !rupees ? (
        <Banner tone="critical" title="Kitna prices in rupees only">
          This shop's currency is {currency}, so no rates will be offered. Set the shop to INR, or use another carrier
          app.
        </Banner>
      ) : !config.shipFromPin ? (
        <Banner tone="warning" title="Almost there">
          Add the PIN you ship from below.
        </Banner>
      ) : !confirmed ? (
        <Banner tone="warning" title="Check the rate card before going live">
          The rates below are indicative retail estimates, not live courier quotes and not your contract rates. Correct
          them, then press “I've checked these rates”. Until you do, checkout will not offer Kitna.
        </Banner>
      ) : (
        <Banner tone="success" title="Quoting rates">
          Once the buyer has entered an address, checkout offers these prices. They are your estimates, not live courier
          quotes.
        </Banner>
      )}

      {overCap && offered && (
        <Banner tone="warning" title={`More rates than checkout keeps`}>
          This card offers {offered.rates} rates for a typical cart, and ShopNex keeps {MAX_RATES}. The cheapest rate
          from each of your {offered.couriers} couriers is always kept, so turning on more modes only trims each
          courier's own alternatives. Switch a mode off below if you want them all shown.
        </Banner>
      )}

      <Card
        title="Ship-from and parcel"
        description="ShopNex stores no product weights or dimensions, so every item counts at the weight below and the whole cart is one box."
      >
        <Form action="/api/config" reload>
          <TextField
            label="Ship-from PIN"
            name="shipFromPin"
            value={config.shipFromPin ?? ''}
            placeholder="110001"
            help="Six digits. The first digit sets the zone, compared with the buyer's PIN. Changing it clears your confirmation."
          />
          <TextField
            label="Weight of one item (g)"
            name="itemWeightGrams"
            type="number"
            step={anyStep}
            value={parcel.itemWeightGrams}
            help="Anything lighter than 1 kg is billed as 1 kg, as couriers do."
          />
          <TextField label="Box length (cm)" name="lengthCm" type="number" step={anyStep} value={parcel.lengthCm} />
          <TextField label="Box width (cm)" name="widthCm" type="number" step={anyStep} value={parcel.widthCm} />
          <TextField label="Box height (cm)" name="heightCm" type="number" step={anyStep} value={parcel.heightCm} />
          <div>
            <Button>Save</Button>
          </div>
        </Form>
        <Text tone="subdued" size="small">
          Volumetric weight is (L × W × H) ÷ {tariff.volumetricDivisor}. The heavier of that and the items' weight is
          billed.
        </Text>
      </Card>

      <Card
        title="Rate card"
        description={`Rupees for the first 500 g at the same zone; ×${tariff.zoneMultiplier} between zones. A field left empty keeps the amount it had.`}
      >
        <Form action="/api/tariff" reload>
          {tariff.couriers.map((c, i) => (
            <fieldset
              class="sx-field"
              style="border:1px solid var(--sx-border,#e5e7eb);border-radius:.5rem;padding:.75rem"
            >
              <legend>
                <strong>{c.name || `Row ${i + 1}`}</strong>
              </legend>
              <input type="hidden" name={`couriers.${i}.code`} value={c.code} />
              <TextField label="Courier name" name={`couriers.${i}.name`} value={c.name} required />
              <TextField
                label="Base (₹, first 500 g)"
                name={`couriers.${i}.baseRate`}
                type="number"
                step={anyStep}
                value={c.baseRate}
              />
              <TextField
                label="Per extra 500 g (₹)"
                name={`couriers.${i}.perKgRate`}
                type="number"
                step={anyStep}
                value={c.perKgRate}
              />
              <TextField
                label="COD %"
                name={`couriers.${i}.codPercent`}
                type="number"
                step={anyStep}
                value={c.codPercent}
              />
              <TextField
                label="COD floor (₹)"
                name={`couriers.${i}.codMin`}
                type="number"
                step={anyStep}
                value={c.codMin}
              />
              <TextField
                label="Fastest (days)"
                name={`couriers.${i}.etaFast`}
                type="number"
                step={1}
                value={c.etaDays[0]}
              />
              <TextField
                label="Slowest (days)"
                name={`couriers.${i}.etaSlow`}
                type="number"
                step={1}
                value={c.etaDays[1]}
              />
              <Select
                label="Offered"
                name={`couriers.${i}.active`}
                value={c.active ? 'yes' : 'no'}
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
              />
            </fieldset>
          ))}
          <div>
            <TextField
              label="Different-zone multiplier"
              name="zoneMultiplier"
              type="number"
              step={anyStep}
              value={tariff.zoneMultiplier}
            />
            <TextField
              label="Volumetric divisor (cm³ per kg)"
              name="volumetricDivisor"
              type="number"
              step={anyStep}
              value={tariff.volumetricDivisor}
            />
          </div>
          <div>
            <Button>Save rate card</Button>
          </div>
        </Form>
        {!confirmed && (
          <Form action="/api/confirm" reload>
            <Text tone="subdued" size="small">
              The amounts above are what buyers will be charged. Confirm only after checking them.
            </Text>
            <div>
              <Button>I've checked these rates</Button>
            </div>
          </Form>
        )}
        {confirmed && (
          <Text tone="subdued" size="small">
            Confirmed {tariff.confirmedAt}. Changing any rate clears that and stops quotes until you confirm again.
            Offered: {tariff.couriers.filter((c) => c.active).length} of {tariff.couriers.length} couriers.
          </Text>
        )}
      </Card>

      <Card
        title="Payment mode"
        description="ShopNex quotes before the buyer picks how to pay, so Kitna cannot know whether this order will be cash on delivery."
      >
        <Form action="/api/payment" reload>
          <Select
            label="Cash on delivery"
            name="cod"
            value={tariff.cod}
            options={
              [
                { value: 'off', label: 'Off — no COD fee on any rate' },
                { value: 'separate', label: 'A separate COD rate beside each prepaid one' },
                { value: 'always', label: 'Always — every rate carries the COD fee' },
              ] as { value: CodMode; label: string }[]
            }
          />
          <Text tone="subdued" size="small">
            “A separate COD rate” is the honest choice for a mixed store: the buyer sees the surcharge and can pick
            prepaid to avoid it.
          </Text>
          <div>
            <Button>Save</Button>
          </div>
        </Form>
      </Card>

      <Card
        title="Delivery modes"
        description="Each mode multiplies the card's base and weight, and every one you add is more rates at checkout."
      >
        <Form action="/api/modes" reload>
          <Select
            label="Express"
            name="express"
            value={modes.has('express') ? 'yes' : 'no'}
            options={[
              { value: 'no', label: 'Not offered' },
              { value: 'yes', label: 'Offered, a day faster' },
            ]}
          />
          <Select
            label="Surface"
            name="surface"
            value={modes.has('surface') ? 'yes' : 'no'}
            options={[
              { value: 'no', label: 'Not offered' },
              { value: 'yes', label: 'Offered, two to three days slower' },
            ]}
          />
          <Text tone="subdued" size="small">
            Standard is always offered. These two add a rate per courier per payment mode.
          </Text>
          <div>
            <Button>Save</Button>
          </div>
        </Form>
      </Card>

      <Text tone="subdued" size="small">
        Kitna prices {tariff.couriers.filter((c) => c.active).length} couriers, domestic India only. It does not buy
        labels, track parcels, or arrange pickups.
      </Text>
    </Page>
  )
}
