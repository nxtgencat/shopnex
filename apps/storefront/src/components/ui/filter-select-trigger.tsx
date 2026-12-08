import { Icon } from '@/components/ui/icon'

export interface FilterSelectProps {
  label: string
  value: string
  options: readonly { value: string; label: string }[]
  selected: string
  onSelect: (value: string) => void
}

export function FilterTriggerContent({ label, value }: Pick<FilterSelectProps, 'label' | 'value'>) {
  return (
    <>
      <small className="mono">{label}</small>
      <span>{value}</span>
      <Icon name="chevronDown" />
    </>
  )
}
