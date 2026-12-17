import { all, one } from './ui'
const quiet = matchMedia('(prefers-reduced-motion:reduce)')
const observer = new IntersectionObserver((entries) =>
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('seen')
      observer.unobserve(entry.target)
    }
  }),
)
export function reveal(root: ParentNode = document) {
  for (const el of all('main section,article', root)) observer.observe(el)
}
reveal()
function scrollPage() {
  document.body.classList.toggle('scrolled', scrollY > 35)
  if (!quiet.matches)
    for (const hero of heroes) hero.style.setProperty('--rise', Math.min(scrollY, innerHeight) * 0.19 + 'px')
}
const heroes = all('.horizon')
for (const hero of heroes) {
  const slides = all('.feature', hero)
  hero.classList.toggle('solo', slides.length <= 1)
  function cycle(delta: number) {
    if (slides.length < 2) return
    const next = (Number(hero.dataset.slide) + delta + slides.length) % slides.length
    const focused = document.activeElement?.closest('.pilot .round')
    slides.forEach((el, i) => (el.hidden = i !== next))
    hero.dataset.slide = String(next)
    if (focused) one('[data-cycle="' + delta + '"]', slides[next]).focus({ preventScroll: true })
  }
  for (const button of all('[data-cycle]', hero)) button.onclick = () => cycle(Number(button.dataset.cycle))
  let start = 0
  hero.addEventListener('touchstart', (e) => (start = e.touches[0]!.clientX), { passive: true })
  hero.addEventListener(
    'touchend',
    (e) => {
      const dx = e.changedTouches[0]!.clientX - start
      if (Math.abs(dx) > 65) cycle(dx < 0 ? 1 : -1)
    },
    { passive: true },
  )
  hero.onpointermove = (e) => {
    if (!quiet.matches && e.pointerType === 'mouse')
      hero.style.setProperty('--shift', (e.clientX / innerWidth - 0.5) * 24 + 'px')
  }
  hero.onpointerleave = () => hero.style.setProperty('--shift', '0px')
}
scrollPage()
addEventListener('scroll', scrollPage, { passive: true })
for (const box of all('[data-until]')) {
  const end = Date.parse(box.dataset.until!)
  if (!Number.isFinite(end)) continue
  const tick = () => {
    const seconds = Math.ceil((end - Date.now()) / 1000)
    if (seconds <= 0) {
      box.textContent = box.dataset.ended ?? ''
      box.hidden = !box.textContent
      return
    }
    box.hidden = false
    one('time', box).textContent = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
    setTimeout(tick, 1000)
  }
  tick()
}
