// The settings page, embedded in the ShopNex admin. It has one job beyond editing: telling the truth about what
// these numbers are. They come from the merchant's own rate card, so the page says so, says when the card has not
// been checked, and refuses to look ready until it has.
import { Badge, Banner, Button, Card, Disclosure, Form, Page, Select, Text, TextField } from '@shopnex/app/ui'
import type { Config } from './config'
import { isReady } from './config'
import type { CodMode, Courier } from './tariff'
import { billableWeight, chargeableWeight, MAX_RATES } from './pricing'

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

/**
 * The rate card as a table, not a stack of boxes: a merchant compares couriers side by side (one base rate
 * against another) and corrects the odd figure, so every row stays visible and the page below it is short.
 */
const th = 'text-align:left;font-weight:500;padding:.45rem .4rem;white-space:nowrap'
const td = 'padding:.35rem .4rem;vertical-align:middle'
const numInput = 'sx-input'
const numStyle = 'text-align:right;padding:0 .45rem'

/** One numeric cell: the header names the column, the aria-label names the courier for screen readers. */
function NumCell({
  name,
  label,
  value,
  step,
  placeholder,
}: {
  name: string
  label: string
  value?: number | null
  step: string | number
  placeholder?: string
}) {
  return (
    <td style={td}>
      <input
        type="number"
        class={numInput}
        style={numStyle}
        name={name}
        aria-label={label}
        step={step}
        value={value ?? undefined}
        placeholder={placeholder}
      />
    </td>
  )
}

export function SettingsPage({ config, currency, carrierError, carrierOff, offered }: SettingsView) {
  const { tariff, parcel } = config
  const ready = isReady(config, currency)
  const confirmed = Boolean(tariff.confirmedAt)
  const rupees = currency === 'INR'
  const modes = new Set(tariff.modes)
  const overCap = Boolean(offered && offered.rates > MAX_RATES)
  // What one typical item would cost with each courier at the same zone, so two rows can be compared at a glance
  // instead of doing the base-plus-weight arithmetic in your head. Standard mode, prepaid, before any COD fee.
  const billable = billableWeight(chargeableWeight([{ quantity: 1 }], parcel, tariff))
  const preview = (c: Courier) => Math.round(c.baseRate + Math.max(0, billable - 0.5) * 2 * c.perKgRate)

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
        <Banner tone="warning" title="One save to go live">
          The rates below are indicative retail estimates, not live courier quotes and not your contract rates. Correct
          any of them if needed, then press “Save changes” — saving puts them live at checkout. Until you do, checkout
          will not offer Kitna.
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

      {/* One form for the whole page and one Save button: separate saves per card meant a merchant could change the
          PIN, forget the rates, and never know which half was actually stored. */}
      <Form action="/api/settings" reload success="Settings saved">
        <Card
          title="Ship-from and parcel"
          description="ShopNex stores no product weights or dimensions, so every item counts at the weight below and the whole cart is one box."
        >
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr));gap:.75rem">
            <TextField
              label="Ship-from PIN"
              name="shipFromPin"
              value={config.shipFromPin ?? ''}
              placeholder="110001"
              help="Six digits. The first digit sets the zone, compared with the buyer's PIN."
            />
            <TextField
              label="Weight of one item (g)"
              name="itemWeightGrams"
              type="number"
              step={anyStep}
              value={parcel.itemWeightGrams}
              help="Anything lighter than 1 kg is billed as 1 kg, as couriers do."
            />
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(8rem,1fr));gap:.75rem;margin-top:.75rem">
            <TextField label="Box length (cm)" name="lengthCm" type="number" step={anyStep} value={parcel.lengthCm} />
            <TextField label="Box width (cm)" name="widthCm" type="number" step={anyStep} value={parcel.widthCm} />
            <TextField label="Box height (cm)" name="heightCm" type="number" step={anyStep} value={parcel.heightCm} />
          </div>
          <Text tone="subdued" size="small">
            Volumetric weight is (L × W × H) ÷ {tariff.volumetricDivisor}. The heavier of that and the items' weight is
            billed.
          </Text>
        </Card>

        <Card
          title="Rate card"
          description={`Rupees for the first 500 g at the same zone; ×${tariff.zoneMultiplier} between zones. A field left empty keeps the amount it had.`}
        >
          <div style="overflow-x:auto">
            <table style="border-collapse:collapse;width:100%;font-size:.875rem">
              <thead>
                <tr style="border-bottom:1px solid var(--border)">
                  <th style={th} class="sx-subdued sx-small">
                    Courier
                  </th>
                  <th style={th} class="sx-subdued sx-small">
                    Base ₹<br />
                    first 500 g
                  </th>
                  <th style={th} class="sx-subdued sx-small">
                    +500 g ₹<br />
                    each extra
                  </th>
                  <th style={th} class="sx-subdued sx-small">
                    COD %
                  </th>
                  <th style={th} class="sx-subdued sx-small">
                    COD floor ₹
                  </th>
                  <th style={th} class="sx-subdued sx-small">
                    Days
                    <br />
                    fast–slow
                  </th>
                  <th style={th} class="sx-subdued sx-small">
                    1 item
                    <br />
                    same zone
                  </th>
                  <th style={th} class="sx-subdued sx-small">
                    On card
                  </th>
                </tr>
              </thead>
              <tbody>
                {tariff.couriers.map((c, i) => (
                  <tr style={`border-bottom:1px solid var(--border);${c.active ? '' : 'opacity:.55'}`}>
                    <td style={td}>
                      <input type="hidden" name={`couriers.${i}.code`} value={c.code} />
                      <input
                        type="text"
                        class="sx-input"
                        style="min-width:8.5rem;padding:0 .5rem"
                        name={`couriers.${i}.name`}
                        aria-label="Courier name"
                        value={c.name}
                        required
                      />
                    </td>
                    <NumCell
                      name={`couriers.${i}.baseRate`}
                      label={`${c.name} base, rupees for the first 500 g`}
                      value={c.baseRate}
                      step={anyStep}
                    />
                    <NumCell
                      name={`couriers.${i}.perKgRate`}
                      label={`${c.name} rupees per extra 500 g`}
                      value={c.perKgRate}
                      step={anyStep}
                    />
                    <NumCell
                      name={`couriers.${i}.codPercent`}
                      label={`${c.name} COD percentage`}
                      value={c.codPercent}
                      step={anyStep}
                    />
                    <NumCell
                      name={`couriers.${i}.codMin`}
                      label={`${c.name} COD floor, rupees`}
                      value={c.codMin}
                      step={anyStep}
                    />
                    <td style={td}>
                      <div style="display:flex;align-items:center;gap:.3rem">
                        <input
                          type="number"
                          class="sx-input"
                          style="width:3.4rem;padding:0 .35rem;text-align:right"
                          name={`couriers.${i}.etaFast`}
                          aria-label={`${c.name} fastest delivery, days`}
                          step={1}
                          value={c.etaDays[0]}
                        />
                        <span class="sx-subdued">–</span>
                        <input
                          type="number"
                          class="sx-input"
                          style="width:3.4rem;padding:0 .35rem;text-align:right"
                          name={`couriers.${i}.etaSlow`}
                          aria-label={`${c.name} slowest delivery, days`}
                          step={1}
                          value={c.etaDays[1]}
                        />
                      </div>
                    </td>
                    <td style={`${td};white-space:nowrap`} class={c.active ? 'sx-strong' : 'sx-subdued'}>
                      ₹{preview(c)}
                    </td>
                    <td style={td}>
                      <input
                        type="checkbox"
                        name={`couriers.${i}.active`}
                        aria-label={`${c.name} on card — untick and save to remove it`}
                        checked={c.active}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Text tone="subdued" size="small">
            “1 item, same zone” is the standard prepaid price for one of your items with no COD fee, so rows can be
            compared without doing the sum. Every ticked row is offered at checkout; untick a courier and save to remove
            it from the card.
          </Text>
          {/* Adding a courier is a deliberate, collapsed panel — not a phantom row with a tick already on it. A
              filled name is the whole signal: no name, nothing added; a name, and the courier joins the card. */}
          <Disclosure title="Add a courier" summary="optional">
            <input type="hidden" name={`couriers.${tariff.couriers.length}.code`} value="" />
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:.75rem">
              <TextField
                label="Courier name"
                name={`couriers.${tariff.couriers.length}.name`}
                placeholder="e.g. Prairie Post"
              />
              <TextField
                label="Base (₹, first 500 g)"
                name={`couriers.${tariff.couriers.length}.baseRate`}
                type="number"
                step={anyStep}
                placeholder="40"
              />
              <TextField
                label="Per extra 500 g (₹)"
                name={`couriers.${tariff.couriers.length}.perKgRate`}
                type="number"
                step={anyStep}
                placeholder="14"
              />
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:.75rem;margin-top:.75rem">
              <TextField
                label="COD %"
                name={`couriers.${tariff.couriers.length}.codPercent`}
                type="number"
                step={anyStep}
                placeholder="1.5"
              />
              <TextField
                label="COD floor (₹)"
                name={`couriers.${tariff.couriers.length}.codMin`}
                type="number"
                step={anyStep}
                placeholder="20"
              />
              <TextField
                label="Fastest (days)"
                name={`couriers.${tariff.couriers.length}.etaFast`}
                type="number"
                step={1}
                placeholder="3"
              />
              <TextField
                label="Slowest (days)"
                name={`couriers.${tariff.couriers.length}.etaSlow`}
                type="number"
                step={1}
                placeholder="5"
              />
            </div>
            <Text tone="subdued" size="small">
              Fill these in and press Save changes to add the courier. Leave the name blank to add nothing.
            </Text>
          </Disclosure>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:.75rem;margin-top:.75rem">
            <TextField
              label="Different-zone multiplier"
              name="zoneMultiplier"
              type="number"
              step={anyStep}
              value={tariff.zoneMultiplier}
              help="Every row scales by this between PIN regions."
            />
            <TextField
              label="Volumetric divisor (cm³ per kg)"
              name="volumetricDivisor"
              type="number"
              step={anyStep}
              value={tariff.volumetricDivisor}
            />
          </div>
        </Card>

        <Card
          title="At checkout"
          description="How the card's rates are offered once the buyer has entered an address. ShopNex quotes before they pick how to pay, so Kitna cannot know whether an order will be cash on delivery."
        >
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(16rem,1fr));gap:1.25rem">
            <div>
              <p class="sx-text sx-strong" style="margin:0 0 .5rem">
                Payment mode
              </p>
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
            </div>
            <div>
              <p class="sx-text sx-strong" style="margin:0 0 .5rem">
                Delivery modes
              </p>
              <Text tone="subdued" size="small">
                Each mode multiplies the card's base and weight, and every one you add is more rates at checkout.
              </Text>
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
            </div>
          </div>
        </Card>

        {/* The one Save for the whole page, stuck to the bottom of the screen so it is reachable from any card. */}
        <div style="position:sticky;bottom:0;z-index:2;display:flex;flex-wrap:wrap;align-items:center;gap:.75rem;background:var(--card);border:1px solid var(--border);border-radius:calc(var(--radius) + 4px);padding:.65rem .8rem;box-shadow:0 -2px 10px oklch(0 0 0/7%)">
          <Button>Save changes</Button>
          <Text tone="subdued" size="small">
            Saves the PIN, parcel, rate card and checkout options together, and puts them live at checkout.
          </Text>
        </div>
      </Form>

      <Card title="Reset" description="Go back to the shipped default couriers and rates.">
        <Text tone="subdued" size="small">
          {confirmed
            ? `Live since ${tariff.confirmedAt}. Saving any change updates checkout prices immediately. ${tariff.couriers.length} couriers on the card.`
            : 'Not live yet — press Save changes above and these rates go on sale at checkout.'}
        </Text>
        <Form
          action="/api/reset-tariff"
          reload
          success="Rate card reset to defaults"
          confirm={{
            title: 'Reset the rate card?',
            message:
              'Every courier returns to the shipped defaults and goes live at checkout straight away. Your PIN, parcel and checkout options stay as they are.',
            label: 'Reset rate card',
          }}
        >
          <div>
            <Button variant="secondary">Reset rate card to defaults</Button>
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
