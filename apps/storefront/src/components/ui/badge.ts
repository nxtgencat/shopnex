/**
 * The badge's state, as the reference's `save()` drives it (temp/index.html 692, 872).
 *
 * The reference starts the badge at `scale(0)` and animates it to `scale(1)` with `back.out(2.4)` when the count becomes
 * non-zero. That is a two-state thing, not a number: a badge showing "0" would be wrong, and a `0` that pops in on an empty
 * cart is the opposite of what a shopper should see.
 *
 * This module only computes the state; the CSS transition in `app.css` performs it, so the badge animates the same way on
 * the server's first paint and after a client-side add.
 */
export function badgeState(count: number): 'full' | 'empty' {
  return count > 0 ? 'full' : 'empty'
}
