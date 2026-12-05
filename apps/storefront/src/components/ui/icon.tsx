import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Menu,
  ShoppingBag,
  User,
  X,
} from 'lucide-react'
import type { ComponentType } from 'react'

// Every icon in the app comes from this registry, so stroke weight and shape stay consistent and lucide-react is the
// single icon dependency. Add names here rather than importing icons in feature files.
const icons = {
  arrowLeft: ArrowLeft,
  arrowRight: ArrowRight,
  check: Check,
  chevronDown: ChevronDown,
  close: X,
  menu: Menu,
  cart: ShoppingBag,
  account: User,
} satisfies Record<string, ComponentType<{ size?: number | string; strokeWidth?: number; className?: string }>>

export type IconName = keyof typeof icons

export function Icon({
  name,
  size = 20,
  strokeWidth = 1.8,
  className,
}: {
  name: IconName
  size?: number | string
  strokeWidth?: number
  className?: string
}) {
  const Component = icons[name]
  return <Component size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />
}
