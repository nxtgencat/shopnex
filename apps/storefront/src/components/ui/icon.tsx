import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react'
import type { CSSProperties } from 'react'

/**
 * The app's icons, all from `lucide-react`.
 *
 * One dependency, one stroke grammar: every icon is a 24-unit `viewBox` stroked at 1.75 with round caps, which is the weight the
 * design's own marks were drawn at. A name here is a *role* (`bag`, `less`), not a shape, so the drawing can be replaced in one
 * place and every control follows.
 *
 * Sizes come from the design's CSS where it sets one (`.chip svg`, `.heart svg`, `.fq svg`, `.cx svg`, `.back svg`); a caller
 * passes an explicit `size` only where the reference did so inline.
 *
 * Two roles are deliberately absent. There is no `account`: the account nav item is a word ("Account"), not a glyph, in the bar
 * and in the mobile panel. There is no `mark`: the navbar brand is the shop's own flame, drawn from its logo in `brand-icon.tsx`.
 */
export type IconName =
  | 'arrowLeft'
  | 'arrowRight'
  | 'check'
  | 'chevronDown'
  | 'close'
  | 'bag'
  | 'less'
  | 'more'
  | 'star'

const ICONS = {
  arrowLeft: ArrowLeft,
  arrowRight: ArrowRight,
  check: Check,
  chevronDown: ChevronDown,
  close: X,
  bag: ShoppingBag,
  less: Minus,
  more: Plus,
  star: Star,
} as const

export interface IconProps {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
  style?: CSSProperties
}

export function Icon({ name, size, strokeWidth = 1.75, className, style }: IconProps) {
  const Drawing = ICONS[name]
  return (
    <Drawing
      size={size}
      strokeWidth={strokeWidth}
      absoluteStrokeWidth={false}
      aria-hidden="true"
      focusable="false"
      className={className}
      style={style}
    />
  )
}
