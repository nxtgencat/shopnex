import { currencyDigits } from '@shopnex/storefront-sdk/money'
export const settings: Record<string, string> = JSON.parse(document.getElementById('forma-settings')!.textContent!)
export const one = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)!
export const all = (selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector))
for (const label of all('[data-label]', one<HTMLTemplateElement>('#control-labels').content))
  settings[label.dataset.label!] ||= label.textContent!
export const dialog = one<HTMLDialogElement>('dialog')
export const panel = one('[data-panel-body]', dialog)
const currency = document.body.dataset.currency || ''
const digits = currencyDigits(currency)
const formatter = /^[A-Z]{3}$/.test(currency)
  ? new Intl.NumberFormat(document.documentElement.lang, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: digits,
    })
  : null
export const money = (minor: number) => formatter?.format(minor / 10 ** digits) ?? ''
export const major = (value: number) => money(value * 10 ** digits)
export const icon = (name: string) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#icon-' + name + '"></use></svg>'
export function escape(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
}
let timer: number
export function note(message: string) {
  const output = one('output')
  output.textContent = message
  output.classList.add('on')
  clearTimeout(timer)
  timer = window.setTimeout(() => output.classList.remove('on'), 2100)
}
export function openPanel(name: string, title = settings[name], style = '') {
  dialog.dataset.panel = name.charAt(0).toUpperCase() + name.slice(1)
  dialog.className = style
  one('h3', dialog).textContent = title
  panel.replaceChildren()
  const template = one<HTMLTemplateElement>('#' + name)
  if (template) panel.append(template.content.cloneNode(true))
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  one('[data-close]').focus({ preventScroll: true })
}
export function prices(root: ParentNode = document) {
  for (const el of all('[data-money]', root)) el.textContent = money(Number(el.dataset.money))
}
