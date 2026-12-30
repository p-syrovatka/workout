import { Check } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ModelThumb } from '@/components/model-thumb'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { searchModels, type Model } from '@/lib/catalog'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** Text to search for at first. */
  start?: string
  selected?: string
  /** Without a model, `name` is what was typed. */
  onPick: (model: Model | undefined, name: string) => void
}

export function ModelPicker({ open, onOpenChange, ...props }: Props) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent className="h-[88dvh]">
        <Search {...props} />
      </DrawerContent>
    </Drawer>
  )
}

function Search({ title, start = '', selected, onPick }: Omit<Props, 'open' | 'onOpenChange'>) {
  const [text, setText] = useState(start)
  const [limit, setLimit] = useState(40)
  const found = useMemo(() => searchModels(text), [text])
  const name = text.trim()
  return (
    <>
      <div className="grid gap-3 p-4">
        <DrawerTitle className="text-xl">{title}</DrawerTitle>
        <DrawerDescription className="sr-only">Search the exercises that have a 3D model</DrawerDescription>
        <Input
          type="search"
          value={text}
          onChange={(e) => (setText(e.target.value), setLimit(40))}
          placeholder="Search by name or muscle"
          aria-label="Search exercises"
          autoComplete="off"
          className="h-12 rounded-xl border-0 bg-secondary px-4 text-[17px] shadow-none md:text-[17px]"
        />
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-safe">
        <ul>
          {found.slice(0, limit).map((model) => (
            <li key={model.id}>
              <button onClick={() => onPick(model, name)} className="flex w-full items-center gap-3 py-1.5 text-left active:opacity-60">
                <ModelThumb model={model.id} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate font-semibold">{model.name}</b>
                  <small className="block truncate text-sm text-muted-foreground">{model.muscles.slice(0, 3).map((m) => m.name).join(', ')}</small>
                </span>
                {model.id === selected && <Check className="text-primary" aria-label="Chosen" />}
              </button>
            </li>
          ))}
        </ul>
        {found.length > limit && (
          <Button variant="secondary" size="pill" className="my-3 w-full" onClick={() => setLimit(limit + 80)}>
            Show more of {found.length}
          </Button>
        )}
        {!found.length && <p className="py-4 text-muted-foreground">No 3D model with that name. Try fewer words.</p>}
        {name && (
          <Button variant="secondary" size="pill" className="my-3 w-full" onClick={() => onPick(undefined, name)}>
            <span className="truncate">Use “{name}” without 3D</span>
          </Button>
        )}
      </div>
    </>
  )
}
