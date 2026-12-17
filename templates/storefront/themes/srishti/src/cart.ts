// The bag dialog, its discount code box and the toast for cart errors (snippets/cart-drawer.liquid).
// The cart itself is @shopnex/storefront-sdk/cart (Storefront API); checkout is ShopNex's hosted page.
// Anything with data-add-to-cart="{variant id}" outside the product form adds that variant (quantity 1);
// the product form's own Add button (with its quantity stepper) is handled in product.ts.
import {
  $cart,
  $cartError,
  $cartOpen,
  addToCart,
  loadCart,
  reportCartError,
  setDiscountCode,
  setLineQuantity,
  type Cart,
} from '@shopnex/storefront-sdk/cart'
import { formatMoney } from '@shopnex/storefront-sdk/money'
import { t as tr } from '@shopnex/storefront-sdk/i18n'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Server-stored files serve a resized WebP copy for ?width= (cached, snapped to steps); other URLs pass through
const sized = (url: string, width: number) => {
  try {
    const u = new URL(url, location.href)
    if (u.pathname.startsWith('/api/files/')) u.searchParams.set('width', String(width))
    return u.href
  } catch {
    return url
  }
}

const svg = (path: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
const icons = {
  minus: svg('<path d="M5 12h14" />'),
  plus: svg('<path d="M12 5v14M5 12h14" />'),
  arrow: svg('<path d="M5 12l14 0" /><path d="M15 6l6 6" /><path d="M15 18l6-6" />'),
}

const dialog = $<HTMLDialogElement>('[data-cart-dialog]')
const pending = new Set<string>()

function renderCart(cart: Cart | null) {
  const lines = cart?.lines ?? []
  document.querySelectorAll<HTMLElement>('[data-cart-count]').forEach((el) => {
    el.textContent = String(cart?.totalQuantity ?? 0)
  })
  $('[data-cart-lines]').innerHTML = lines.length
    ? lines
        .map((line) => {
          const m = line.merchandise
          const href = `/products/${encodeURIComponent(m.product.handle)}?variant=${encodeURIComponent(m.id)}`
          const image = m.image
            ? `<a href="${esc(href)}"><img src="${esc(sized(m.image.url, 200))}" alt="${esc(m.image.altText ?? m.product.title)}" loading="lazy" /></a>`
            : '<span></span>'
          const options = m.selectedOptions
            .filter((o) => o.value !== 'Default Title')
            .map((o) => `${esc(o.value)}`)
            .join(' · ')
          return `
          <div class="line" ${pending.has(line.id) ? 'style="opacity:.5"' : ''}>
            ${image}
            <div class="grow">
              <div class="between">
                <a href="${esc(href)}" class="font-semibold">${esc(m.product.title)}</a>
                <span>${formatMoney(line.cost.totalAmount)}</span>
              </div>
              ${options ? `<div class="muted mb-2">${options}</div>` : ''}
              ${line.availableForSale ? '' : `<div class="muted">${esc(tr('js.cart.not_enough_stock'))}</div>`}
              <div class="between" style="margin-top:6px">
                <span class="step">
                  <button type="button" data-line-qty="${line.id}" data-qty="${line.quantity - 1}" aria-label="${esc(line.quantity === 1 ? tr('js.cart.remove') : tr('js.cart.one_fewer'))}">${icons.minus}</button>
                  <span>${line.quantity}</span>
                  <button type="button" data-line-qty="${line.id}" data-qty="${line.quantity + 1}" aria-label="${esc(tr('js.cart.one_more'))}">${icons.plus}</button>
                </span>
                <button type="button" data-line-qty="${line.id}" data-qty="0" class="text-xs underline">${esc(tr('js.cart.remove'))}</button>
              </div>
            </div>
          </div>`
        })
        .join('')
    : `<div class="py-14">
         <h3 style="margin-bottom:28px">${esc(tr('js.cart.empty'))}</h3>
         <a href="/products" class="pill">${esc(tr('js.cart.continue_shopping'))}${icons.arrow}</a>
       </div>`

  const summary = $('[data-cart-summary]')
  summary.hidden = lines.length === 0
  if (!cart || !lines.length) return
  $('[data-cart-subtotal]').textContent = formatMoney(cart.cost.subtotalAmount)
  $('[data-cart-discounts]').innerHTML = cart.discountAllocations
    .map(
      (d) => `
        <div class="between muted" style="margin-top:10px">
          <span>${esc(tr('js.cart.discount', { code: d.code }))}
            <button type="button" data-discount-remove class="text-xs underline">${esc(tr('js.cart.remove'))}</button>
          </span>
          <span>−${formatMoney(d.discountedAmount)}</span>
        </div>`,
    )
    .join('')
  const checkout = $<HTMLAnchorElement>('[data-cart-checkout]')
  checkout.href = cart.checkoutUrl

  const notApplicable = cart.discountCodes.find((c) => !c.applicable)
  const note = $('[data-discount-note]')
  note.hidden = !notApplicable
  note.textContent = notApplicable ? tr('js.cart.code_not_applicable', { code: notApplicable.code }) : ''
}

// ── open / close ──
$cartOpen.subscribe((open) => {
  if (open && !dialog.open) dialog.showModal()
  if (!open && dialog.open) dialog.close()
})
dialog.addEventListener('click', (e) => {
  if (e.target === dialog || (e.target as HTMLElement).closest('[data-cart-close]')) $cartOpen.set(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $cartOpen.set(false)
})

// ── toast ──
let toastTimer: number
$cartError.subscribe((message) => {
  const toast = $('[data-toast]')
  toast.textContent = message ?? ''
  toast.style.opacity = message ? '1' : '0'
  clearTimeout(toastTimer)
  if (message) toastTimer = window.setTimeout(() => $cartError.set(null), 2600)
})

// ── actions ──
document.addEventListener('click', async (e) => {
  const t = e.target as HTMLElement
  if (t.closest('[data-cart-open]')) return $cartOpen.set(true)

  const add = t.closest<HTMLButtonElement>('[data-add-to-cart]')
  // The product form's Add button carries the quantity stepper's value; product.ts handles it.
  if (add && !add.disabled && !add.closest('[data-product-form]')) {
    const label = add.innerHTML
    add.disabled = true
    // Icon-only quick-add buttons (product cards) are a small circle: the word would wrap inside it, so they just disable while adding
    if (add.textContent?.trim()) add.textContent = tr('js.cart.adding')
    try {
      await addToCart(add.dataset.addToCart!, 1)
      $cartOpen.set(true)
    } catch (error) {
      reportCartError(error)
    } finally {
      add.disabled = false
      add.innerHTML = label
    }
    return
  }

  if (t.closest('[data-discount-remove]')) {
    try {
      await setDiscountCode('')
    } catch (error) {
      reportCartError(error)
    }
    return
  }

  const qty = t.closest<HTMLElement>('[data-line-qty]')
  if (qty) {
    const id = qty.dataset.lineQty!
    if (pending.has(id)) return
    pending.add(id)
    renderCart($cart.get())
    try {
      await setLineQuantity(id, Number(qty.dataset.qty))
    } catch (error) {
      reportCartError(error)
    } finally {
      pending.delete(id)
      renderCart($cart.get())
    }
  }
})

$<HTMLFormElement>('[data-discount-form]').addEventListener('submit', async (e) => {
  e.preventDefault()
  const form = e.currentTarget as HTMLFormElement
  const input = form.elements.namedItem('code') as HTMLInputElement
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!
  if (!input.value.trim()) return
  button.disabled = true
  try {
    await setDiscountCode(input.value)
    input.value = ''
  } catch (error) {
    reportCartError(error)
  } finally {
    button.disabled = false
  }
})

$cart.subscribe(renderCart)
loadCart()
