import { Dialog } from '@base-ui/react/dialog'
import type { ReactNode, RefObject } from 'react'

export interface FilterSheetProps {
  open: boolean
  onClose: () => void
  container: RefObject<HTMLElement | null>
  trigger: RefObject<HTMLButtonElement | null>
  children: ReactNode
}

export function MobileFilterDialog({ open, onClose, container, trigger, children }: FilterSheetProps) {
  return (
    <Dialog.Root
      open={open}
      modal="trap-focus"
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <Dialog.Portal keepMounted container={container}>
        <Dialog.Popup aria-label="Filters" className="ftool flw open" data-lenis-prevent finalFocus={trigger}>
          <div className="filter-sheet-scroll" data-lenis-prevent>{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
