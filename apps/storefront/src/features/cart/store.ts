import { create } from 'zustand'

interface CartDrawerState {
  open: boolean
  mounted: boolean
}

export const useCartDrawer = create<CartDrawerState>(() => ({ open: false, mounted: false }))

export function openCartDrawer() {
  useCartDrawer.setState({ open: true, mounted: true })
}

export function closeCartDrawer() {
  useCartDrawer.setState({ open: false })
}
