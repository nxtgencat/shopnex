import { currencyDigits } from '@shopnex/storefront-sdk/money'
import { all, one, dialog, panel, openPanel, settings as s, prices, money, major, note, icon } from './ui'
import { reveal } from './motion'
import { bag } from './bag'
prices()
for (const link of document.querySelectorAll<HTMLAnchorElement>('nav a'))
  link.classList.toggle('active', link.pathname === location.pathname)
const login = one('.login .sx-account')
if (login) {
  login.classList.add('panel')
  login.prepend(one<HTMLTemplateElement>('#account-mark').content.cloneNode(true))
}
const orderHeading = one('.sx-account h2')
if (orderHeading) orderHeading.id = 'orders'
one('[data-top]').onclick = () => scrollTo(0, 0)
one('[data-close]').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (e.target !== dialog) return
  const r = dialog.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close()
}
function picture(url: string) {
  const photo = one<HTMLImageElement>('.enlarge img')
  if (!photo) return
  photo.src = url
  for (const thumb of all('.thumbs [data-thumb]'))
    thumb.classList.toggle('selected', one<HTMLImageElement>('img', thumb).src === photo.src)
}
function change(button: HTMLElement) {
  const options = button.closest<HTMLElement>('[data-options]')!
  const qty = one('[data-qty]', options)
  if (button.dataset.variant) {
    options.dataset.id = button.dataset.variant
    options.dataset.price = button.dataset.price!
    for (const el of all('[data-variant]', options)) {
      el.classList.toggle('active', button === el)
      el.setAttribute('aria-pressed', String(button === el))
    }
    one<HTMLButtonElement>('[data-add]', options).disabled = false
    if (!dialog.open) {
      one<HTMLButtonElement>('[data-buy]').disabled = false
      if (button.dataset.image) picture(button.dataset.image)
      const url = new URL(location.href)
      url.searchParams.set('variant', button.dataset.variant)
      history.replaceState(history.state, '', url)
    }
  } else qty.textContent = String(Math.max(1, Math.min(99, Number(qty.textContent) + Number(button.dataset.step))))
  one('[data-money]', options).textContent = money(Number(options.dataset.price) * Number(qty.textContent))
}
function quick(card: HTMLElement) {
  openPanel('quick', s.quick, 'compact')
  const row = document.createElement('div')
  row.className = 'item'
  for (const sel of ['.shot', '.spread a', '.spread strong']) {
    const copy = one(sel, card).cloneNode(true) as HTMLElement
    copy.className = ''
    row.append(copy)
  }
  panel.append(row, one<HTMLTemplateElement>('template', card).content.cloneNode(true))
  prices(panel)
}
document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('button')
  if (!button) return
  const d = button.dataset
  if (d.open) openTools(d.open)
  if ('quick' in d) quick(button.closest('article')!)
  if ('variant' in d || 'step' in d) change(button)
  if ('thumb' in d) picture(one<HTMLImageElement>('img', button).src)
  if ('zoom' in d) {
    const image = one<HTMLImageElement>('.enlarge img')
    openPanel('viewer', image.alt, 'viewer')
    const zoom = document.createElement('button')
    zoom.className = 'zoomed' + (d.zoom ? ' magnified' : '')
    zoom.onclick = () => zoom.classList.toggle('magnified')
    zoom.append(image.cloneNode(true))
    panel.append(zoom)
  }
  if (d.save) toggle(d.save)
})
function openTools(name: string) {
  if (name === 'bag') return bag()
  openPanel(name, s[name], name === 'sort' ? 'compact sorting' : '')
  if (name === 'menu')
    for (const link of all('a', panel)) {
      link.className = 'line'
      link.insertAdjacentHTML('beforeend', icon('arrow-up-right'))
    }
  if (name === 'filters') {
    const form = one<HTMLFormElement>('form', panel)
    const slider = one<HTMLInputElement>('[type=range]', form)
    if (slider) {
      const update = () => {
        one('[data-cost]', panel).textContent = major(Number(slider.value))
        slider.style.setProperty('--pct', (Number(slider.value) / Number(slider.max)) * 100 + '%')
      }
      slider.oninput = update
      update()
    }
    form.onsubmit = (e) => {
      e.preventDefault()
      const url = new URL(location.href)
      url.pathname = String(new FormData(form).get('category') || location.pathname)
      if (url.pathname === '/products' && url.searchParams.has('q')) url.pathname = '/search'
      url.searchParams.delete('after')
      if (slider && Number(slider.value) < Number(slider.max)) url.searchParams.set('price_max', slider.value)
      else url.searchParams.delete('price_max')
      location.assign(url)
    }
  }
  if (name === 'search') search()
}
function search() {
  const input = one<HTMLInputElement>('input', panel)
  const results = one('[data-results]', panel)
  let timer: number
  let request: AbortController | undefined
  function refresh() {
    clearTimeout(timer)
    request?.abort()
    timer = window.setTimeout(async () => {
      request = new AbortController()
      const url = '/search?q=' + encodeURIComponent(input.value.trim())
      try {
        const response = await fetch(url, { signal: request.signal })
        if (!response.ok) throw Error()
        const page = new DOMParser().parseFromString(await response.text(), 'text/html')
        const cards = all('[data-card]', page)
        results.replaceChildren()
        if (!cards.length) {
          results.textContent = s.empty!
          return
        }
        const more = document.createElement('a')
        more.className = 'btn light full'
        more.href = url
        more.textContent = s.show_results!
        more.insertAdjacentHTML('beforeend', icon('arrow-right'))
        results.append(more)
        for (const card of cards) {
          const row = document.createElement('div')
          row.className = 'item'
          const image = one('.shot', card)
          image.className = ''
          row.append(image, one('.spread a', card), one('.spread strong', card))
          results.append(row)
        }
        prices(results)
      } catch (error) {
        if ((error as Error).name !== 'AbortError') results.textContent = s.error!
      }
    }, 160)
  }
  input.oninput = refresh
  input.form!.onreset = () => {
    input.focus()
    refresh()
  }
  input.focus()
  refresh()
}
const contact = one<HTMLFormElement>('[data-contact]')
if (contact)
  contact.onsubmit = (e) => {
    e.preventDefault()
    const values = new FormData(contact)
    location.href =
      'mailto:' +
      s.contact +
      '?subject=' +
      encodeURIComponent(s.subject!) +
      '&body=' +
      encodeURIComponent(['message', 'person', 'email'].map((key) => values.get(key)).join('\n'))
  }
for (const label of all('[data-major]')) label.textContent = major(Number(label.dataset.major))
for (const grid of all('[data-under]')) {
  let count = 0
  for (const card of all('article', grid)) {
    if (
      Number(one('[data-money]', card).dataset.money) >=
        Number(grid.dataset.under) * 10 ** currencyDigits(document.body.dataset.currency!) ||
      count++ >= 4
    )
      card.remove()
  }
  grid.classList.add('ready')
}
const storageKey = 'forma:saved:' + location.host
const saved = new Set<string>()
try {
  for (const value of JSON.parse(localStorage.getItem(storageKey) || '[]'))
    if (typeof value === 'string') saved.add(value)
} catch {
  // Private browsing can disable storage. Keep saved items in memory.
}
const wishlist = one('[data-wishlist]')
function sync() {
  for (const el of all('[data-save]')) {
    const liked = saved.has(el.dataset.save!)
    el.classList.toggle('liked', liked)
    el.setAttribute('aria-pressed', String(liked))
    if (wishlist && wishlist.contains(el) && !liked) el.closest('article')?.remove()
  }
  if (wishlist) one('.empty', wishlist).hidden = !!wishlist.querySelector('.grid article')
}
function toggle(handle: string) {
  if (saved.has(handle)) saved.delete(handle)
  else saved.add(handle)
  try {
    localStorage.setItem(storageKey, JSON.stringify([...saved]))
  } catch {
    // Private browsing can disable storage. Keep saved items in memory.
  }
  sync()
  note(saved.has(handle) ? s.added! : s.removed!)
}
sync()
if (wishlist) {
  const grid = one('.grid', wishlist)
  async function populate() {
    for (const handle of saved) {
      try {
        const res = await fetch('/products/' + encodeURIComponent(handle))
        if (!res.ok) continue
        const doc = new DOMParser().parseFromString(await res.text(), 'text/html')
        const card = one<HTMLTemplateElement>('#saved-card', doc)
        if (card && saved.has(handle)) {
          grid.append(card.content.cloneNode(true))
          sync()
          prices(grid)
          reveal(grid)
        }
      } catch {
        note(s.error!)
      }
    }
  }
  void populate()
}
