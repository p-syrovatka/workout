import { Download, Ellipsis, FileInput, Pencil, Plus, Share, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ModelThumb } from '@/components/model-thumb'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { newDay, newPlan, type Day, type Plan } from '@/lib/plan'
import { parsePlans } from '@/lib/plan-text'
import sample from '@/lib/sample.md?raw'
import { backUp, sharePlan } from '@/lib/share'
import { useStore } from '@/lib/store'
import { isToday, plural, splitName } from '@/lib/utils'

const ITEM = 'h-12 gap-3 rounded-lg px-3 text-base [&_svg]:size-5!'

export default function Home() {
  const { plans, addPlans, deletePlan } = useStore()
  const [deleting, setDeleting] = useState<Plan | null>(null)
  const navigate = useNavigate()

  function create() {
    const plan = newPlan('My workout', [newDay('Day 1')])
    addPlans([plan])
    void navigate(`/edit/${plan.id}`)
  }

  return (
    <div className="fixed inset-0 animate-in overflow-y-auto overscroll-contain duration-300 fade-in slide-in-from-left-7">
      <div className="mx-auto flex min-h-full max-w-xl flex-col px-4 pt-safe-6 pb-[calc(var(--safe-bottom)+8px)]">
        <header className="flex items-center justify-between">
          <h1 className="text-[34px] leading-tight font-bold tracking-tight">Workouts</h1>
          {plans.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="glass" size="icon-touch" aria-label="Add or back up workouts">
                  <Plus />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-56 rounded-xl">
                <DropdownMenuItem className={ITEM} onSelect={() => navigate('/import')}>
                  <FileInput /> Import workout
                </DropdownMenuItem>
                <DropdownMenuItem className={ITEM} onSelect={create}>
                  <Plus /> New workout
                </DropdownMenuItem>
                <DropdownMenuItem className={ITEM} onSelect={() => backUp(plans)}>
                  <Download /> Save a backup
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </header>

        {plans.length === 0 && (
          <main className="my-auto grid justify-items-center gap-3 py-8 text-center">
            <ModelThumb model="lat-pulldown" className="mb-3 size-52 rounded-[2rem] p-5" />
            <h2 className="text-2xl font-bold tracking-tight">Add your first workout</h2>
            <p className="mb-3 max-w-72 text-muted-foreground">Paste a plan from your notes or a chat, and each exercise gets a 3D model.</p>
            <Button asChild size="touch" className="w-full max-w-sm">
              <Link to="/import">Import workout</Link>
            </Button>
            <Button variant="secondary" size="touch" className="w-full max-w-sm" onClick={create}>
              Build my own
            </Button>
            <Button variant="ghost" size="pill" className="text-muted-foreground" onClick={() => addPlans(parsePlans(sample).plans)}>
              Try the example
            </Button>
          </main>
        )}

        {plans.map((plan) => (
          <section key={plan.id} className="mt-3 grid gap-3">
            <div className="flex items-center justify-between">
              <h2 className="min-w-0 truncate text-muted-foreground">{plan.name}</h2>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-touch" className="text-muted-foreground" aria-label={`More for ${plan.name}`}>
                    <Ellipsis />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-48 rounded-xl">
                  <DropdownMenuItem className={ITEM} onSelect={() => navigate(`/edit/${plan.id}`)}>
                    <Pencil /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem className={ITEM} onSelect={() => void sharePlan(plan)}>
                    <Share /> Share
                  </DropdownMenuItem>
                  <DropdownMenuItem className={ITEM} variant="destructive" onSelect={() => setDeleting(plan)}>
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {plan.days.map((day) => (
              <DayCard key={day.id} day={day} planId={plan.id} />
            ))}
          </section>
        ))}

        <footer className="mt-auto pt-6 text-center text-[13px] text-muted-foreground">
          3D models by{' '}
          <a className="underline" href="https://github.com/cihataykas/talktofit-3d-exercises" target="_blank" rel="noopener">
            TalktoFit
          </a>{' '}
          and{' '}
          <a className="underline" href="https://github.com/devteamdrew/gym3d" target="_blank" rel="noopener">
            gym3d
          </a>
          , MIT licence
        </footer>
      </div>

      <AlertDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent className="rounded-3xl bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">Its {deleting && plural(deleting.days.length, 'day')} and your saved weights are removed from this device.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel size="pill">Cancel</AlertDialogCancel>
            <AlertDialogAction size="pill" onClick={() => deleting && deletePlan(deleting.id)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function DayCard({ day, planId }: { day: Day; planId: string }) {
  const session = useStore((s) => s.sessions[day.id])
  const [label, title] = splitName(day.name)
  const main = day.exercises.filter((e) => !e.warmup)
  const warmup = main.length < day.exercises.length
  const count = day.exercises.length
  const live = session && isToday(session.date) && (session.at > 0 || session.start) && count > 0
  const status = !count
    ? 'Add exercises'
    : !live
      ? main.length ? `${plural(main.length, 'exercise')}${warmup ? ' + warm-up' : ''}` : 'Warm-up only'
      : session.at >= count ? 'Done today' : `Resume at ${session.at + 1} of ${count}`
  return (
    <Link
      to={count ? `/day/${day.id}` : `/edit/${planId}`}
      className="flex h-32 items-center overflow-hidden rounded-[22px] bg-card pl-4 transition active:scale-[.97] active:opacity-80"
    >
      <span className="min-w-0 flex-1 pr-2">
        {label && <span className="block text-[15px] text-muted-foreground">{label}</span>}
        <b className="line-clamp-2 text-[22px] leading-tight font-bold tracking-tight">{title}</b>
        <span className={`mt-1 block text-[15px] ${live ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>{status}</span>
      </span>
      <ModelThumb model={(main.find((e) => e.model) ?? day.exercises.find((e) => e.model))?.model} className="size-32 rounded-none p-2.5" />
    </Link>
  )
}
