/**
 * The reveal opt-in (temp/index.html 817).
 *
 * The reference sets its reveal on `.tile,.cat,.tst,.stats div,.card2,.perks,.specs div,.empty` with `gsap.set(y:60, opacity:0)`
 * *after* each render. A server-rendered app cannot ship that hidden state in its HTML — a visitor without JavaScript would
 * get invisible products — and `useReveal` therefore animates `from` values instead of a pre-set state.
 *
 * This attribute is a marker, not a state: it lets `useReveal` find the elements that want the entrance without re-deriving
 * the reference's class list at runtime, and it has no CSS of its own.
 */
export const entrance = { 'data-entrance': '' } as const
