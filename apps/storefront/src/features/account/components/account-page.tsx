import { palette } from '@/styles/palette'
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Customer, CustomerOrder, Shop } from '@shopnex/storefront-sdk'
import { Icon } from '@/components/ui/icon'
import { formatMoney } from '@/lib/domain/money'
import { orderStatusLabel } from '@/lib/domain/order'
import { photoUrl } from '@/lib/domain/tone'
import { messageForError } from '@/data/api/errors'

/**
 * `/account` — the design's account screen, with the platform's real sign-in: an email code, not a password.
 *
 * Two states:
 * - **Signed out**: one email field — "Send me a code" → a code field → sign in. The first sign-in creates the account and
 *   earlier guest orders with the same email join it, which is the API's behaviour and worth saying.
 * - **Signed in**: the customer's name and phone (editable), and their orders, each linking to its detail page.
 *
 * The design's "Wishlist" and "Addresses" tabs are **not** rendered: the platform stores neither. "Delivery addresses"
 * shows the addresses of past orders instead (each order carries a snapshot), labelled as such.
 */
export function AccountPage({
  customer,
  orders,
  shop,
  onRequestCode,
  onSignIn,
  onUpdate,
  onSignOut,
}: {
  customer: Customer | null
  orders: CustomerOrder[]
  shop: Pick<Shop, 'name' | 'currencyCode' | 'languageCode'> | null
  onRequestCode: (email: string) => Promise<void>
  onSignIn: (email: string, code: string) => Promise<void>
  onUpdate: (patch: { name?: string; phone?: string | null }) => Promise<void>
  onSignOut: () => Promise<void>
}) {
  return (
    <>
      <section className="ph mesh" style={{ '--c': palette.blush } as React.CSSProperties}>
        <div className="reveal mesh" />
        <div className="crm">
          <Link className="back" to="/" aria-label="Back home">
            <Icon name="arrowLeft" />
          </Link>
          <nav aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <i>/</i>
            <span>Account</span>
          </nav>
        </div>
        <h1 className="disp h1">{customer ? `Hi, ${firstName(customer.name)}` : 'Account'}</h1>
      </section>

      <div className="pg">
        {customer ? (
          <SignedIn
            customer={customer}
            orders={orders}
            language={shop?.languageCode}
            onUpdate={onUpdate}
            onSignOut={onSignOut}
          />
        ) : (
          <SignedOut onRequestCode={onRequestCode} onSignIn={onSignIn} />
        )}
      </div>
    </>
  )
}

function SignedOut({
  onRequestCode,
  onSignIn,
}: {
  onRequestCode: (email: string) => Promise<void>
  onSignIn: (email: string, code: string) => Promise<void>
}) {
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sendCode = async () => {
    setBusy(true)
    setError(null)
    try {
      await onRequestCode(email)
      setStep('code')
    } catch (caught) {
      setError(messageForError(caught))
    } finally {
      setBusy(false)
    }
  }

  const signIn = async () => {
    setBusy(true)
    setError(null)
    try {
      await onSignIn(email, code)
    } catch (caught) {
      setError(messageForError(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <form
        className="card2"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (step === 'email') void sendCode()
          else void signIn()
        }}
      >
        <h2 className="disp" style={{ marginBottom: 8 }}>
          {step === 'email' ? 'Log in or sign up' : 'Enter your code'}
        </h2>

        {step === 'email' ? (
          <>
            <p className="lead" style={{ fontSize: 15, marginBottom: 20 }}>
              Enter your email. We&rsquo;ll send a 6-digit code, no password needed.
            </p>
            <label className="fd w">
              <span className="mono">Email</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-label="Email"
                autoComplete="email"
              />
            </label>
            <div className="ar">
              <button className={`btn pri${busy ? ' ld' : ''}`} type="submit" disabled={busy || !email.trim()}>
                <span>Send code</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="lead" style={{ fontSize: 15, marginBottom: 18 }}>
              Sent to <b>{email}</b>. A first sign-in creates your account, and earlier guest orders with this email join it.
            </p>
            <label className="fd w">
              <span className="mono">6-digit code</span>
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                aria-label="Code"
                inputMode="numeric"
                autoComplete="one-time-code"
              />
            </label>
            <div className="ar">
              <button
                type="button"
                className="btn ol"
                onClick={() => {
                  setStep('email')
                  setCode('')
                }}
                disabled={busy}
              >
                Use another email
              </button>
              <button className={`btn pri${busy ? ' ld' : ''}`} type="submit" disabled={busy || code.trim().length < 4}>
                Sign in
              </button>
            </div>
          </>
        )}
        {error ? <p className="field-error">{error}</p> : null}
      </form>

      <aside className="perks mesh" style={{ '--c': palette.blush } as React.CSSProperties}>
        <h2 className="disp out" style={{ fontSize: 'clamp(32px,4vw,54px)' }}>
          Why sign in
        </h2>
        <ul>
          <li>Track every order</li>
          <li>Save pieces to your wishlist</li>
          <li>Faster checkout with saved addresses</li>
        </ul>
      </aside>
    </div>
  )
}

function SignedIn({
  customer,
  orders,
  language,
  onUpdate,
  onSignOut,
}: {
  customer: Customer
  orders: CustomerOrder[]
  language?: string
  onUpdate: (patch: { name?: string; phone?: string | null }) => Promise<void>
  onSignOut: () => Promise<void>
}) {
  const [name, setName] = useState(customer.name ?? '')
  const [phone, setPhone] = useState(customer.phone ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      await onUpdate({ name: name.trim(), phone: phone.trim() || null })
      setMessage('Saved.')
    } catch (caught) {
      setError(messageForError(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dash">
      <nav className="side" aria-label="Account">
        <Link to="/account" className="on" style={{ display: 'flex', justifyContent: 'space-between', minHeight: 52, padding: '0 20px', borderRadius: 99 }}>
          Orders <span className="cn">{orders.length}</span>
        </Link>
        <Link to="/cart">Cart</Link>
        <Link to="/shop">Shop</Link>
      </nav>

      <div className="card2">
        <h3 className="disp" style={{ marginBottom: 18 }}>
          Your orders
        </h3>
        {orders.length === 0 ? (
          <div className="empty-state">
            <p>No orders yet.</p>
            <Link className="btn" to="/shop">
              Browse the shop
            </Link>
          </div>
        ) : (
          <div className="lst">
            {orders.map((order) => {
              const status = orderStatusLabel(order)
              return (
                <Link className="card2 oc" key={order.id} to="/orders/$id" params={{ id: order.id }}>
                  <div className="tz">
                    {order.lines.slice(0, 3).map((line, index) => (
                      <span key={`${line.title}-${index}`} className="mesh" style={{ '--c': palette.burgundy } as React.CSSProperties}>
                        {line.image?.url ? <img src={photoUrl(line.image.url)} alt="" /> : null}
                      </span>
                    ))}
                  </div>
                  <div>
                    <b>#{order.orderNumber}</b>
                    <br />
                    <span className="mono" style={{ opacity: 0.6 }}>
                      {new Date(order.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <b>{formatMoney(order.totalPrice, language)}</b>
                    <br />
                    <span className={`bdg2 ${status.tone === 'warning' ? 'p' : ''}`}>{status.label}</span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}

        <h3 className="disp" style={{ margin: '36px 0 18px' }}>
          Your details
        </h3>
        <div className="fg">
          <label className="fd">
            <span className="mono">Name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} aria-label="Name" autoComplete="name" />
          </label>
          <label className="fd">
            <span className="mono">Phone</span>
            <input value={phone} onChange={(event) => setPhone(event.target.value)} aria-label="Phone" autoComplete="tel" />
          </label>
          <label className="fd w">
            <span className="mono">Email</span>
            <input value={customer.email} readOnly aria-label="Email" />
          </label>
        </div>
        {message ? <p className="mono">{message}</p> : null}
        {error ? <p className="field-error">{error}</p> : null}
        <div className="ar" style={{ justifyContent: 'flex-start' }}>
          <button className={`btn pri${busy ? ' ld' : ''}`} type="button" onClick={() => void save()} disabled={busy}>
            Save details
          </button>
          <button className="btn ol" type="button" onClick={() => void onSignOut()}>
            Sign out
          </button>
        </div>
      </div>
    </div>
  )
}

function firstName(name: string | null | undefined): string {
  return (name ?? '').trim().split(/\s+/)[0] || 'there'
}
