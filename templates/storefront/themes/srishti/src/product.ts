// The product page (templates/product.liquid): variant pickers keep the price, availability and photo
// in step with the choices (and in the URL as ?variant=id), the quantity stepper feeds Add to bag and
// Buy now (hosted checkout), and the stage opens the lightbox with its zoom toggle.
import type { Product, ProductVariant } from '@shopnex/storefront-sdk'
import { $cart, $cartOpen, addToCart, loadCart, reportCartError } from '@shopnex/storefront-sdk/cart'
import { formatMoney } from '@shopnex/storefront-sdk/money'
import { t as tr } from '@shopnex/storefront-sdk/i18n'

const MAX_QUANTITY = 99

const form = document.querySelector<HTMLElement>('[data-product-form]')
if (form) {
  const product = JSON.parse(form.querySelector('[data-product-json]')!.textContent!) as Product
  const q = <T extends HTMLElement = HTMLElement>(s: string) => form.querySelector<T>(s)
  const mainImage = q<HTMLImageElement>('[data-main-image]')
  const addButton = q<HTMLButtonElement>('[data-add-to-cart]')!
  const buyButton = q<HTMLButtonElement>('[data-buy-now]')
  const optionButtons = [...form.querySelectorAll<HTMLButtonElement>('[data-option]')]
  const selection: Record<string, string> = {}
  for (const b of optionButtons)
    if (b.getAttribute('aria-pressed') === 'true') selection[b.dataset.option!] = b.dataset.value!

  let qty = 1
  const qtyValue = q<HTMLElement>('[data-qty-value]')

  const matches = (v: ProductVariant, s: Record<string, string>) =>
    v.selectedOptions.every((o) => s[o.name] === o.value)

  function showImage(url: string, cut: boolean) {
    if (mainImage) {
      mainImage.src = url
      mainImage.classList.toggle('cut', cut)
    }
    form!.querySelectorAll<HTMLElement>('[data-thumb]').forEach((t) => {
      t.setAttribute('aria-pressed', String(t.dataset.thumb === url))
    })
  }

  function paint(updateUrl = true) {
    const variant = product.variants.find((v) => matches(v, selection))
    for (const b of optionButtons) {
      const name = b.dataset.option!
      b.setAttribute('aria-pressed', String(selection[name] === b.dataset.value))
      const canBuy = product.variants.some(
        (v) => v.availableForSale && matches(v, { ...selection, [name]: b.dataset.value! }),
      )
      b.toggleAttribute('data-unavailable', !canBuy)
    }
    const label = !variant
      ? tr('js.product.unavailable')
      : variant.availableForSale
        ? tr('js.product.add_to_cart')
        : tr('js.product.sold_out')
    q('[data-add-label]')!.textContent = label
    addButton.disabled = !variant?.availableForSale
    if (buyButton) buyButton.disabled = !variant?.availableForSale
    if (!variant) return
    addButton.dataset.addToCart = variant.id
    q('[data-price]')!.textContent = formatMoney(variant.price)
    const compareAt = variant.compareAtPrice
    const onSale = !!compareAt && compareAt.amountMinor > variant.price.amountMinor
    const compareAtEl = q('[data-compare-at]')!
    compareAtEl.textContent = onSale ? formatMoney(compareAt) : ''
    compareAtEl.classList.toggle('hidden', !onSale)
    // A variant's own photo replaces the gallery photo (never the prototype's cut-out disc:
    // that was only for its transparent PNG-style pieces).
    if (variant.image) showImage(new URL(variant.image.url, location.href).href, false)
    if (!updateUrl) return
    const url = new URL(location.href)
    url.searchParams.set('variant', variant.id)
    history.replaceState(null, '', url)
  }

  async function addCurrent(buyNow: boolean, button: HTMLButtonElement) {
    const variant = product.variants.find((v) => matches(v, selection))
    if (!variant?.availableForSale) return
    button.disabled = true
    try {
      await addToCart(variant.id, qty)
      if (buyNow) {
        await loadCart()
        const checkoutUrl = $cart.get()?.checkoutUrl
        if (checkoutUrl) location.href = checkoutUrl
      } else {
        $cartOpen.set(true)
      }
    } catch (error) {
      reportCartError(error)
    } finally {
      button.disabled = false
    }
  }

  form.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    const option = t.closest<HTMLButtonElement>('[data-option]')
    if (option) {
      selection[option.dataset.option!] = option.dataset.value!
      paint()
      return
    }
    const thumb = t.closest<HTMLElement>('[data-thumb]')
    if (thumb) {
      showImage(thumb.dataset.thumb!, false)
      return
    }
    if (t.closest('[data-qty-minus]')) {
      qty = Math.max(1, qty - 1)
      if (qtyValue) qtyValue.textContent = String(qty)
      return
    }
    if (t.closest('[data-qty-plus]')) {
      qty = Math.min(MAX_QUANTITY, qty + 1)
      if (qtyValue) qtyValue.textContent = String(qty)
      return
    }
    const add = t.closest<HTMLButtonElement>('[data-add-to-cart]')
    if (add && !add.disabled) void addCurrent(false, add)
    const buy = t.closest<HTMLButtonElement>('[data-buy-now]')
    if (buy && !buy.disabled) void addCurrent(true, buy)
  })

  // ── lightbox ──
  const stage = q<HTMLElement>('[data-stage]')
  const lightbox = document.querySelector<HTMLDialogElement>('[data-lightbox]')
  const lightboxImg = lightbox?.querySelector<HTMLImageElement>('[data-lightbox-img]')
  const lightboxBox = lightbox?.querySelector<HTMLElement>('[data-lightbox-box]')
  stage?.addEventListener('click', () => {
    if (!lightbox || !lightboxImg || !mainImage) return
    lightboxImg.src = mainImage.src
    lightboxImg.classList.toggle('cut', mainImage.classList.contains('cut'))
    lightboxBox?.classList.remove('closer')
    lightbox.showModal()
  })
  lightbox?.querySelector('[data-lightbox-zoom]')?.addEventListener('click', () => {
    lightboxBox?.classList.toggle('closer')
  })
  lightbox?.querySelector('[data-lightbox-close]')?.addEventListener('click', () => lightbox.close())
  lightbox?.addEventListener('click', (e) => {
    if (e.target === lightbox) lightbox.close()
  })

  paint(false)
}
