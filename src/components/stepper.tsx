import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  unit?: string
}

export function Stepper({ label, value, onChange, min, max, step = 1, unit = '' }: Props) {
  const set = (n: number) => onChange(Math.max(min, Math.min(max, n)))
  return (
    <div className="flex min-h-14 items-center justify-between px-4">
      <span>{label}</span>
      <div className="flex items-center gap-1">
        <Button variant="secondary" className="size-11 rounded-xl" aria-label={`Less: ${label}`} disabled={value <= min} onClick={() => set(value - step)}>
          <Minus />
        </Button>
        <output className="w-16 text-center font-semibold tabular-nums">
          {value}
          {unit}
        </output>
        <Button variant="secondary" className="size-11 rounded-xl" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => set(value + step)}>
          <Plus />
        </Button>
      </div>
    </div>
  )
}
