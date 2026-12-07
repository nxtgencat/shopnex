/**
 * The reference's atmosphere (temp/index.html 604, styled at 213-215, 275-276, 282, 492, 533): four enormous soft radial
 * gradients behind everything, drifting on a 22-second cycle.
 *
 * It is fixed and `z-index:-1`, so it sits behind the page's own background; `body { background: transparent }` is what lets
 * it show (line 212). Exactly four `<i>` elements: the CSS addresses them by `:nth-child` and each has its own colour, size
 * and animation delay. On a phone the animation is off (line 282) - the gradients stay, the drift does not.
 */
export function Atmosphere() {
  return (
    <div className="atm" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </div>
  )
}
