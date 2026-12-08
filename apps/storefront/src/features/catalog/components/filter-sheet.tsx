import { usePageScrollLock } from '@/motion/smooth-scroll'
import type { FilterSheetProps } from './mobile-filter-dialog'
import { lazy, Suspense, useEffect, useRef, useSyncExternalStore } from 'react'

const MobileFilterDialog = lazy(() =>
  import('./mobile-filter-dialog').then(({ MobileFilterDialog }) => ({
    default: MobileFilterDialog,
  })),
)

const mobileQuery = '(max-width: 819px)'

function listen(listener: () => void) {
  const media = window.matchMedia(mobileQuery)
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}

export function FilterSheet({ open, onClose, container, trigger, children }: FilterSheetProps) {
  const mobile = useSyncExternalStore(
    listen,
    () => window.matchMedia(mobileQuery).matches,
    () => false,
  )
  const wasOpen = useRef(false)
  usePageScrollLock(mobile && open)

  useEffect(() => {
    if (!open) {
      wasOpen.current = false
      return
    }
    if (!mobile) {
      if (wasOpen.current) onClose()
      return
    }
    wasOpen.current = true
  }, [open, mobile, onClose])

  if (!mobile || !open) return <div className="ftool flw">{children}</div>
  return (
    <Suspense fallback={null}>
      <MobileFilterDialog open={open} onClose={onClose} container={container} trigger={trigger}>
        {children}
      </MobileFilterDialog>
    </Suspense>
  )
}
