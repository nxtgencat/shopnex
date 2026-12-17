// Srishti's page chrome: the header's hero cover, the hero stage cycler, scroll reveals, the slide-over
// panels (search, menu, wishlist, filters), the wishlist (kept in this browser), the sort menu's
// outside-click close, the footer accordions, back-to-top, the Instagram panel's
// offline fallback, and the contact page's email draft. Everything degrades without JavaScript:
// panels are dialogs, filters and sort are links, accordions are <details> or labelled buttons.
import { t as tr } from '@shopnex/storefront-sdk/i18n'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

// ── scroll restoration (manual, like the prototype) ──
// The browser's automatic restoration lands ~1s after first paint (once late images/iframe settle),
// flashing the hero before jumping to the restored spot. Take over: refresh/navigate starts at the
// top immediately, back/forward returns to the saved position (kept in history.state on scroll).
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
const savedY = (history.state as { y?: number } | null)?.y
const navType = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type
const restoreY = navType === 'back_forward' && typeof savedY === 'number' ? savedY : 0
scrollTo(0, restoreY)
addEventListener('load', () => {
  if (restoreY) scrollTo(0, restoreY)
})
let scrollTicking = false
addEventListener(
  'scroll',
  () => {
    if (scrollTicking) return
    scrollTicking = true
    requestAnimationFrame(() => {
      scrollTicking = false
      history.replaceState({ ...(history.state as object | null), y: Math.round(scrollY) }, '')
    })
  },
  { passive: true },
)

// ── header cover (transparent over the home hero until the visitor scrolls a little) ──
// While covering a dark hero slide the header switches to light items (see .dark in theme.css);
// the hero cycler below keeps this in step as slides change.
let activeSlideDark = false
const header = document.querySelector<HTMLElement>('[data-header]')
if (header && document.body.dataset.pageType === 'index') {
  const scrollHeader = () => {
    header.classList.toggle('cover', scrollY < 32)
    header.classList.toggle('dark', scrollY < 32 && activeSlideDark)
  }
  addEventListener('scroll', scrollHeader, { passive: true })
  scrollHeader()
}

// ── hero stage cycler ──
const hero = document.querySelector<HTMLElement>('[data-hero]')
if (hero) {
  const slides = [...hero.querySelectorAll<HTMLElement>('[data-hero-slide]')]
  // Fit each giant word into its box: moderate words keep the poster stretch (textLength),
  // very long names scale the font-size down instead of squeezing glyphs into threads.
  const fitGiant = (slide: HTMLElement) => {
    const text = slide.querySelector<SVGTextElement>('.giant text')
    if (!text) return
    try {
      // Measure at the base size without textLength, then decide how the word fits the box:
      // moderate words use the stretch (the HTML file's poster look); very long names would
      // squeeze glyphs into threads, so those scale the font-size down instead, undistorted.
      text.setAttribute('font-size', '330')
      text.removeAttribute('textLength')
      const natural = text.getBBox()
      if (!natural.width) return
      if (960 / natural.width >= 0.5) {
        text.setAttribute('textLength', '960')
      } else {
        text.setAttribute('font-size', String(330 * (960 / natural.width)))
      }
    } catch {
      // Hidden slide: fitted by cycle() when it becomes visible
    }
  }
  const dots = [...hero.querySelectorAll<HTMLElement>('[data-hero-dot]')]
  let index = 0
  const cycle = (v: number) => {
    index = (index + v + slides.length) % slides.length
    slides.forEach((s, i) => {
      s.hidden = i !== index
      s.classList.toggle('on', i === index)
    })
    fitGiant(slides[index]!)
    dots.forEach((d, i) => d.classList.toggle('on', i === index))
    applyDark(index)
  }
  const slideIsDark = (i: number) => slides[i]!.classList.contains('stage-dark')
  const applyDark = (i: number) => {
    activeSlideDark = slideIsDark(i)
    hero.classList.toggle('dark', activeSlideDark)
    header?.classList.toggle('dark', activeSlideDark && scrollY < 32)
  }
  applyDark(0)
  fitGiant(slides[0]!)
  // Refit once the giant word's own face is in: measuring with the fallback font first
  // (wide serif metrics) would wrongly trip the fallback for the first slide.
  document.fonts
    ?.load('330px Poster')
    .then(() => slides.forEach(fitGiant))
    .catch(() => {})
  document.fonts?.ready.then(() => slides.forEach(fitGiant))
  hero.querySelector('[data-hero-prev]')?.addEventListener('click', () => cycle(-1))
  hero.querySelector('[data-hero-next]')?.addEventListener('click', () => cycle(1))
  let swipeX: number | undefined
  hero.addEventListener(
    'touchstart',
    (e) => {
      swipeX = e.touches[0]!.clientX
    },
    { passive: true },
  )
  hero.addEventListener(
    'touchend',
    (e) => {
      if (swipeX === undefined) return
      const dx = e.changedTouches[0]!.clientX - swipeX
      if (Math.abs(dx) > 65) cycle(dx < 0 ? 1 : -1)
      swipeX = undefined
    },
    { passive: true },
  )
}

// ── scroll reveal: sections rise .8s into place the first time they enter (prototype .reveal) ──
const revealObserver = new IntersectionObserver((list) =>
  list.forEach((e) => {
    if (e.isIntersecting) {
      e.target.classList.add('reveal')
      revealObserver.unobserve(e.target)
    }
  }),
)
document.querySelectorAll('main section:not(.hero)').forEach((s) => revealObserver.observe(s))

// ── panels (search / menu / wishlist / filters): one <dialog> each ──
const dialogs = new Map(
  [...document.querySelectorAll<HTMLDialogElement>('[data-panel-dialog]')].map((d) => [d.dataset.panelDialog!, d]),
)
function openPanel(name: string) {
  for (const d of dialogs.values()) if (d.open) d.close()
  dialogs.get(name)?.showModal()
  if (name === 'wishlist') renderWishlist()
}
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement
  const opener = t.closest<HTMLElement>('[data-panel]')
  if (opener) {
    openPanel(opener.dataset.panel!)
    return
  }
  const closer = t.closest<HTMLElement>('[data-panel-close]')
  if (closer) closer.closest('dialog')?.close()
})
for (const dialog of dialogs.values()) {
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close()
  })
}

// ── wishlist: hearts on cards and the product page, kept in localStorage like the prototype ──
type SavedPiece = { id: string; url: string; title: string; price: string; image: string }
const WISHLIST_KEY = 'srishti-wishlist-v1'
function loadWishlist(): SavedPiece[] {
  try {
    const raw = JSON.parse(localStorage.getItem(WISHLIST_KEY) ?? '[]')
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}
function saveWishlist(items: SavedPiece[]) {
  try {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(items))
  } catch {
    // Private mode: the wishlist lasts for this page only
  }
}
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

function syncWishlistButtons() {
  const savedIds = new Set(loadWishlist().map((i) => i.id))
  document.querySelectorAll<HTMLElement>('[data-wishlist]').forEach((b) => {
    const saved = savedIds.has(b.dataset.wishlist!)
    b.classList.toggle('saved', saved)
    b.setAttribute('aria-pressed', String(saved))
  })
}
function renderWishlist() {
  const box = document.querySelector<HTMLElement>('[data-wishlist-lines]')
  if (!box) return
  const items = loadWishlist()
  box.innerHTML = items.length
    ? items
        .map(
          (i) => `
        <div class="line">
          <a href="${esc(new URL(i.url, location.href).href)}">${i.image ? `<img src="${esc(sized(i.image, 200))}" alt="" loading="lazy" />` : ''}</a>
          <div class="grow">
            <div class="between">
              <a href="${esc(new URL(i.url, location.href).href)}" class="font-semibold">${esc(i.title)}</a>
              <span>${esc(i.price)}</span>
            </div>
            <button type="button" class="text-xs underline" data-wishlist-remove="${esc(i.id)}">${esc(tr('js.cart.remove'))}</button>
          </div>
        </div>`,
        )
        .join('')
    : `<p class="muted" style="padding:28px 0">${esc(tr('js.wishlist_empty'))}</p>
       <a href="/products" class="pill">${esc(tr('js.shop'))}${svgArrow()}</a>`
}
const svgArrow = () =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l14 0" /><path d="M15 6l6 6" /><path d="M15 18l6-6" /></svg>'
function toast(message: string) {
  const el = document.querySelector<HTMLElement>('[data-toast]')
  if (!el) return
  el.textContent = message
  el.style.opacity = '1'
  setTimeout(() => {
    el.style.opacity = '0'
  }, 2200)
}
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement
  const remove = t.closest<HTMLElement>('[data-wishlist-remove]')
  if (remove) {
    saveWishlist(loadWishlist().filter((i) => i.id !== remove.dataset.wishlistRemove))
    syncWishlistButtons()
    renderWishlist()
    toast(tr('js.removed_from_wishlist'))
    return
  }
  const heart = t.closest<HTMLElement>('[data-wishlist]')
  if (!heart) return
  const id = heart.dataset.wishlist!
  const items = loadWishlist()
  const at = items.findIndex((i) => i.id === id)
  if (at >= 0) {
    items.splice(at, 1)
    toast(tr('js.removed_from_wishlist'))
  } else {
    items.push({
      id,
      url: heart.dataset.url ?? '#',
      title: heart.dataset.title ?? '',
      price: heart.dataset.wishlistPrice ?? '',
      image: heart.dataset.image ?? '',
    })
    toast(tr('js.saved_to_wishlist'))
  }
  saveWishlist(items)
  syncWishlistButtons()
})
syncWishlistButtons()

// ── filters price slider: fill bar + output label follow the thumb (the prototype's #refine range) ──
document.querySelectorAll<HTMLInputElement>('[data-price-range]').forEach((input) => {
  const output = input.closest('form')?.querySelector<HTMLElement>('[data-price-output]')
  const paint = () => {
    const min = Number(input.min)
    const max = Number(input.max)
    const value = Number(input.value)
    const pct = max > min ? ((value - min) / (max - min)) * 100 : 100
    input.style.setProperty('--fill', `${pct}%`)
    if (output)
      output.textContent =
        value >= max
          ? (input.dataset.anyLabel ?? '')
          : (input.dataset.template ?? '{{ amount }}').replace(
              '{{ amount }}',
              value.toLocaleString(undefined, { maximumFractionDigits: 2 }),
            )
  }
  input.addEventListener('input', paint)
  paint()
})

// ── sort menu: close on outside click or Escape (the prototype's details sorter) ──
const sorter = document.querySelector<HTMLDetailsElement>('[data-sorter]')
if (sorter) {
  document.addEventListener('click', (e) => {
    if (sorter.open && !sorter.contains(e.target as Node)) sorter.open = false
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sorter.open) {
      sorter.open = false
      sorter.querySelector('summary')?.focus()
    }
  })
}

// ── footer accordions (mobile), back to top ──
document.querySelectorAll<HTMLElement>('[data-foot-toggle]').forEach((button) => {
  button.addEventListener('click', () => {
    button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'))
  })
})
document.querySelector<HTMLElement>('[data-to-top]')?.addEventListener('click', () => {
  scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
})

// ── Instagram panel: size the embed to Instagram's reported height; fall back to the photo offline ──
const igFrame = document.querySelector<HTMLIFrameElement>('[data-ig-frame]')
if (igFrame) {
  const fallback = () => igFrame.parentElement?.classList.add('offline')
  if (!navigator.onLine) fallback()
  igFrame.addEventListener('error', fallback)
  const igObserver = new IntersectionObserver((entries) => {
    if (entries.some((en) => en.isIntersecting)) {
      igObserver.disconnect()
      setTimeout(() => {
        if (igFrame.isConnected && !igFrame.style.getPropertyValue('--igh')) fallback()
      }, 8000)
    }
  }, {})
  igObserver.observe(igFrame)
  addEventListener('message', (e) => {
    if (e.origin !== 'https://www.instagram.com' || e.source !== igFrame.contentWindow) return
    let data: unknown = e.data
    if (typeof data === 'string')
      try {
        data = JSON.parse(data)
      } catch {
        return
      }
    const height = (data as { details?: { height?: number } })?.details?.height
    if (typeof height === 'number' && height > 100) {
      igFrame.style.setProperty('--igh', `${Math.min(900, Math.ceil(height) + 2)}px`)
      igFrame.parentElement?.classList.remove('offline')
    }
  })
  addEventListener('offline', fallback)
  addEventListener('online', () => {
    igFrame.parentElement?.classList.remove('offline')
    // eslint-disable-next-line no-self-assign -- reassigning reloads the embed (the prototype's trick)
    igFrame.src = igFrame.src
  })
}

// ── contact page: draft the email in the visitor's mail app (the prototype's behaviour) ──
document.querySelector<HTMLFormElement>('[data-contact-form]')?.addEventListener('submit', (e) => {
  e.preventDefault()
  const form = e.currentTarget as HTMLFormElement
  const data = new FormData(form)
  const body = `${data.get('msg') ?? ''} — ${data.get('person') ?? ''} · ${data.get('email') ?? ''}`
  location.href = `mailto:hello@srishtiartlier.com?subject=${encodeURIComponent('Studio enquiry')}&body=${encodeURIComponent(String(body))}`
})
