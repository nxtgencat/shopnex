import { lazy, Suspense, useState } from 'react'
import { FilterTriggerContent, type FilterSelectProps } from '@/components/ui/filter-select-trigger'

const loadPopup = () => import('./filter-select-popup')
const Popup = lazy(() => loadPopup().then(({ FilterSelectPopup }) => ({ default: FilterSelectPopup })))

export function FilterSelect(props: FilterSelectProps) {
  const [activated, setActivated] = useState(false)
  const trigger = (
    <div className="dd">
      <button
        type="button"
        className="dd-b"
        aria-haspopup="listbox"
        aria-expanded={false}
        onPointerEnter={() => {
          void loadPopup().catch(() => undefined)
        }}
        onClick={() => setActivated(true)}
      >
        <FilterTriggerContent label={props.label} value={props.value} />
      </button>
    </div>
  )
  if (!activated) return trigger
  return (
    <Suspense fallback={trigger}>
      <Popup {...props} />
    </Suspense>
  )
}
