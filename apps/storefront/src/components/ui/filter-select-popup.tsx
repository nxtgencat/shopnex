import { Select } from '@base-ui/react/select'
import { useLayoutEffect, useRef, useState } from 'react'
import { Icon } from '@/components/ui/icon'
import { FilterTriggerContent, type FilterSelectProps } from '@/components/ui/filter-select-trigger'

export function FilterSelectPopup({ label, value, options, selected, onSelect }: FilterSelectProps) {
  const button = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(true)
  const [up, setUp] = useState(false)

  useLayoutEffect(() => {
    if (!open || !button.current || !popup.current) return
    const trigger = button.current.getBoundingClientRect()
    const mobile = window.innerWidth < 820
    const below = window.innerHeight - trigger.bottom - (mobile ? 96 : 24)
    const above = trigger.top - (mobile ? 76 : 104)
    setUp(below < Math.min(popup.current.scrollHeight, 320) && above > below)
  }, [open])

  return (
    <div className={`dd${open ? ' open' : ''}${up ? ' up' : ''}`}>
      <Select.Root
        value={selected}
        open={open}
        modal={false}
        onOpenChange={setOpen}
        onValueChange={(next) => {
          if (next !== null) onSelect(next)
        }}
      >
        <Select.Trigger className="dd-b" ref={button}>
          <FilterTriggerContent label={label} value={value} />
        </Select.Trigger>
        <Select.Positioner alignItemWithTrigger={false} className="filter-select-positioner">
          <Select.Popup className="dd-l" ref={popup} aria-label={label}>
            <p className="dd-h mono">{label}</p>
            {options.map((option) => (
              <Select.Item
                key={option.value}
                value={option.value}
                className={`dd-o${selected === option.value ? ' on' : ''}`}
              >
                <Select.ItemText>{option.label}</Select.ItemText>
                <Icon name="check" className="tk" />
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    </div>
  )
}
