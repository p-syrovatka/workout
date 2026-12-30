import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

/** A page with a title bar that stays, over content that scrolls. */
export function Screen({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="fixed inset-0 flex animate-in flex-col duration-300 fade-in slide-in-from-right-7">
      <header className="mx-auto grid w-full max-w-xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pb-2 pt-safe-3">
        <Button asChild variant="glass" size="icon-touch">
          <Link to="/" aria-label="All workouts">
            <ChevronLeft />
          </Link>
        </Button>
        <h1 className="font-semibold">{title}</h1>
        <div className="justify-self-end">{action}</div>
      </header>
      <main className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-xl px-4 pt-2 pb-[calc(var(--safe-bottom)+16px)]">{children}</div>
      </main>
    </div>
  )
}
