import { $cart, addToCart, loadCart, setLineQuantity } from '@shopnex/storefront-sdk/cart'
import { all, one, dialog, panel, openPanel, settings as s, money, icon, escape as esc, note } from './ui'
export function drawBag() {
  const cart = $cart.get()
  one('[data-count]').textContent = String(cart?.totalQuantity ?? 0)
  for (const target of all('[data-cart]')) {
    if (!cart?.lines.length) {
      target.innerHTML =
        '<div class="empty"><h3>' +
        esc(s.empty_cart!) +
        '</h3><a class="btn" href="/products">' +
        esc(s.browse!) +
        icon('arrow-right') +
        '</a></div>'
      continue
    }
    target.innerHTML =
      cart.lines
        .map((line, index) => {
          const item = line.merchandise
          const href =
            '/products/' + encodeURIComponent(item.product.handle) + '?variant=' + encodeURIComponent(item.id)
          const action = (quantity: number, label: string, glyph: string) =>
            '<button data-line="' +
            index +
            '" data-quantity="' +
            quantity +
            '" aria-label="' +
            esc(label) +
            '">' +
            icon(glyph) +
            '</button>'
          return `<div class="item"><a href="${href}">${item.image ? '<img src="' + esc(item.image.url) + '" alt="">' : ''}</a>
 <div><a href="${href}">${esc(item.product.title)}</a><small>${item.selectedOptions.length ? esc(item.title) : ''}</small>
 ${line.availableForSale ? '' : '<small>' + esc(s.sold!) + '</small>'}
 <div class="row"><div class="step">${action(line.quantity - 1, s.decrease!, 'minus')}${line.quantity}${action(line.quantity + 1, s.increase!, 'plus')}</div>${action(0, s.remove!, 'trash')}</div></div><b>${money(line.cost.totalAmount.amountMinor)}</b></div>`
        })
        .join('') +
      cart.discountAllocations
        .map(
          (d) => '<div class="spread">' + esc(d.code) + '<b>' + money(-d.discountedAmount.amountMinor) + '</b></div>',
        )
        .join('') +
      `<div class="spread shipping">${esc(s.delivery_note!)}</div><div class="spread total">${esc(s.total!)}<b>${money(cart.cost.totalAmount.amountMinor)}</b></div><a class="btn full" data-checkout href="${esc(cart.checkoutUrl)}">${esc(s.checkout!)}${icon('arrow-right')}</a>`
  }
}
export function bag() {
  openPanel('bag')
  panel.innerHTML = '<div data-cart></div>'
  drawBag()
}
$cart.subscribe(drawBag)
const ready = loadCart()
let busy = false
document.addEventListener('click', async (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-line],[data-add],[data-buy]')
  if (!button || busy) return
  busy = true
  button.disabled = true
  try {
    await ready
    if (button.hasAttribute('data-line')) {
      const line = $cart.get()?.lines[Number(button.dataset.line)]
      if (line) await setLineQuantity(line.id, Number(button.dataset.quantity))
    } else {
      const options = one('[data-options]', button.closest('dialog,.desc')!)
      await addToCart(options.dataset.id!, Number(one('[data-qty]', options).textContent))
      if (button.hasAttribute('data-buy')) location.assign($cart.get()!.checkoutUrl)
      else bag()
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : s.error!
    if (dialog.open) {
      let error = one('[role=alert]', panel)
      if (!error) {
        error = document.createElement('p')
        error.setAttribute('role', 'alert')
        panel.prepend(error)
      }
      error.textContent = message
    } else note(message)
  } finally {
    busy = false
    button.disabled = false
  }
})
