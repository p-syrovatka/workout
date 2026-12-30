import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

/** Small picture of a model, or an empty tile. Made by `npm run thumbs`. */
export function ModelThumb({ model, className }: { model?: string; className?: string }) {
  const body = useStore((s) => s.body)
  return (
    <span className={cn('stage grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl p-1', className)}>
      {model && <img key={`${body}/${model}`} onError={(e) => (e.currentTarget.hidden = true)} src={`thumbs/${body}/${model}.webp`} alt="" loading="lazy" className="size-full object-contain [&[hidden]]:hidden" />}
    </span>
  )
}
