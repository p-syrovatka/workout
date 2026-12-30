import { Check, ChevronLeft, ChevronRight, List, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import { useRef, useState, type PointerEvent, type RefObject } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import type { ExercisePlayer } from 'talktofit-3d-exercises/web/src/player/index.ts'
import { ExerciseFields } from '@/components/exercise-fields'
import ModelStage, { type Look } from '@/components/model-stage'
import { ModelThumb } from '@/components/model-thumb'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useSession } from '@/hooks/use-session'
import { getModel, type Model } from '@/lib/catalog'
import type { Day, Exercise } from '@/lib/plan'
import { useStore, type Body, type Session } from '@/lib/store'
import { cn, plural, splitName } from '@/lib/utils'

const SPEEDS = [1, 0.5, 0.25]
const LOOK: Look = { playing: true, speed: 1, muscle: 0, mistake: null, wrong: false }
/** Below the model on a phone, beside it on a wide or sideways screen. */
const DOCK =
  'relative z-10 -mt-5 animate-in rounded-t-[22px] bg-card px-4 pt-4 pb-safe duration-300 fade-in slide-in-from-bottom-10 ' +
  'wide:mt-0 wide:-ml-5 wide:h-full wide:w-96 wide:shrink-0 wide:rounded-l-[22px] wide:rounded-tr-none'

export default function WorkoutPage() {
  const { id } = useParams()
  const day = useStore((s) => s.plans.flatMap((p) => p.days).find((d) => d.id === id))
  if (!day?.exercises.length) return <Navigate to="/" replace />
  return <Workout key={day.id} day={day} />
}

function Workout({ day }: { day: Day }) {
  const training = useSession(day)
  const { exercise, at, open } = training
  const { body, setBody, changeExercise } = useStore()
  const [look, setLook] = useState(LOOK)
  const [sheet, setSheet] = useState<'list' | 'setup' | null>(null)
  const [checking, setChecking] = useState(false)
  const player = useRef<ExercisePlayer>(null)
  const scrub = useRef<HTMLInputElement>(null)
  const change = (values: Partial<Look>) => setLook((l) => ({ ...l, ...values }))

  // Another exercise starts with a clean view of its model.
  const [shown, setShown] = useState(exercise?.id)
  if (shown !== exercise?.id) {
    setShown(exercise?.id)
    setLook({ ...LOOK, speed: look.speed })
    setChecking(false)
  }

  if (!exercise) return <Finished day={day} session={training.session} onRestart={training.restart} />

  const model = getModel(exercise.model)
  const [, title] = splitName(day.name)
  return (
    <div className="fixed inset-0 flex animate-in flex-col bg-card duration-300 fade-in slide-in-from-right-7 wide:flex-row">
      <section className="stage relative min-h-0 flex-1" aria-label="3D exercise">
        <ModelStage
          model={model}
          body={body}
          look={look}
          player={player}
          scrub={scrub}
          onMuscle={(m) => change({ muscle: m === look.muscle ? 0 : m })}
          className={cn('inset-x-0 bottom-20', exercise.note && model ? 'top-[calc(var(--safe-top)+104px)]' : 'top-[calc(var(--safe-top)+72px)]')}
        />
        <header className="absolute inset-x-0 top-0 grid grid-cols-[44px_1fr_44px] items-center gap-x-2.5 px-3.5 pt-safe-3 wide:pr-8">
          <Button asChild variant="glass" size="icon-touch">
            <Link to="/" aria-label="All workouts">
              <ChevronLeft />
            </Link>
          </Button>
          <div className="min-w-0 text-center leading-tight">
            <b className="block truncate text-base font-semibold">{exercise.warmup ? 'Warm-up' : title}</b>
            <span className="text-[13px] opacity-70">
              {at + 1} of {day.exercises.length}
            </span>
          </div>
          <Button variant="glass" size="icon-touch" aria-label="All exercises in this workout" onClick={() => setSheet('list')}>
            <List />
          </Button>
          <div className="col-span-3 mt-2.5 h-1 overflow-hidden rounded-full bg-foreground/10">
            <div className="h-full rounded-full bg-foreground transition-[width] duration-300" style={{ width: `${(100 * (at + 1)) / day.exercises.length}%` }} />
          </div>
          {exercise.note && model && <p className="pointer-events-none col-span-3 mt-2.5 px-3 text-center text-sm text-balance opacity-70">{exercise.note}</p>}
        </header>
        {!model && <p className="absolute inset-x-8 top-1/2 -translate-y-1/2 text-center text-balance">{exercise.note || 'No 3D model for this exercise'}</p>}
        {model && (
          <div className="pointer-events-none absolute inset-x-3.5 bottom-8 flex gap-2 *:pointer-events-auto wide:bottom-4 wide:right-8">
            {!checking && (
              <Button variant="glass" size="pill" onClick={() => setChecking(true)}>
                Check form
              </Button>
            )}
            <Button
              variant="glass"
              size="pill"
              className="ml-auto min-w-13"
              aria-label={`Speed ${look.speed}×`}
              onClick={() => change({ speed: SPEEDS[(SPEEDS.indexOf(look.speed) + 1) % SPEEDS.length] })}
            >
              {look.speed}×
            </Button>
            <Button variant="glass" size="icon-touch" aria-label={look.playing ? 'Pause animation' : 'Play animation'} onClick={() => change({ playing: !look.playing })}>
              {look.playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}
            </Button>
          </div>
        )}
      </section>

      {checking && model ? (
        <CheckForm
          model={model}
          exercise={exercise}
          look={look}
          onLook={change}
          body={body}
          onBody={setBody}
          scrub={scrub}
          player={player}
          onClose={() => {
            setChecking(false)
            setLook({ ...LOOK, speed: look.speed })
          }}
        />
      ) : (
        <Controls training={training} count={day.exercises.length} onSetup={() => setSheet('setup')} />
      )}

      <Drawer open={sheet === 'list'} onOpenChange={(o) => !o && setSheet(null)}>
        <DrawerContent>
          <DrawerTitle className="px-5 pt-3 pb-2 text-xl">{title}</DrawerTitle>
          <DrawerDescription className="sr-only">Tap an exercise to go to it</DrawerDescription>
          <Queue
            day={day}
            at={at}
            done={training.session.done}
            onPick={(i) => {
              setSheet(null)
              open(i)
            }}
          />
        </DrawerContent>
      </Drawer>
      <Drawer open={sheet === 'setup'} onOpenChange={(o) => !o && setSheet(null)} repositionInputs={false}>
        <DrawerContent>
          <div className="grid gap-4 overflow-y-auto p-4 pb-safe">
            <DrawerTitle className="px-1 text-xl">{exercise.name}</DrawerTitle>
            <DrawerDescription className="sr-only">Sets, rest and weight. Saved on this device.</DrawerDescription>
            <ExerciseFields exercise={exercise} onChange={(values) => changeExercise(exercise.id, values)} />
            <Button size="touch" onClick={() => setSheet(null)}>
              Done
            </Button>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
}

function Controls({ training, count, onSetup }: { training: ReturnType<typeof useSession>; count: number; onSetup: () => void }) {
  const { exercise, at, done, phase, clock, open, press, addRest } = training
  const swipe = useRef<[number, number] | null>(null)
  if (!exercise) return null
  const { sets, rest, target } = exercise
  const complete = done >= sets

  function onPointerUp(e: PointerEvent) {
    if (!swipe.current) return
    const [x, y] = [e.clientX - swipe.current[0], e.clientY - swipe.current[1]]
    swipe.current = null
    // Only between sets: a sweaty thumb should not lose one.
    if (phase === 'ready' && Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) open(at + (x < 0 ? 1 : -1))
  }

  return (
    <section
      aria-label="Set"
      className={cn(DOCK, 'touch-none wide:flex wide:flex-col wide:justify-center')}
      onPointerDown={(e) => (swipe.current = [e.clientX, e.clientY])}
      onPointerCancel={() => (swipe.current = null)}
      onPointerUp={onPointerUp}
    >
      <h1 className="truncate text-[26px] leading-tight font-bold tracking-tight">{exercise.name}</h1>
      <button onClick={onSetup} className="flex min-h-9 max-w-full items-center gap-0.5 text-[15px] text-muted-foreground active:opacity-60">
        <span className="truncate">{[plural(sets, 'set'), `${rest} s rest`, target].filter(Boolean).join(', ')}</span>
        <ChevronRight className="size-4 shrink-0" />
      </button>
      <div className="flex h-19 items-center justify-between short:h-14">
        <strong
          role="timer"
          className={cn('text-[68px] leading-none font-semibold tracking-tighter tabular-nums [font-family:ui-rounded,-apple-system,system-ui,sans-serif] short:text-5xl', phase === 'work' && 'text-primary')}
        >
          {clock}
        </strong>
        <div className="flex items-center gap-3 font-semibold">
          <span role="status">{phase === 'rest' ? 'Rest' : complete ? 'All sets done' : `Set ${done + 1} of ${sets}`}</span>
          {phase === 'rest' && (
            <Button variant="secondary" size="pill" onClick={addRest}>
              +15 s
            </Button>
          )}
        </div>
      </div>
      <div aria-hidden className="mt-1 mb-4 flex gap-1.5">
        {Array.from({ length: Math.max(sets, done) }, (_, i) => (
          <i key={i} className={cn('h-1.5 flex-1 rounded-full bg-secondary', i < done && 'bg-foreground', i === done && phase === 'work' && 'animate-pulse bg-primary')} />
        ))}
      </div>
      <div className="grid grid-cols-[60px_1fr_60px] gap-2.5">
        <Button variant="secondary" size="touch" className="h-15 px-0" aria-label="Previous exercise" disabled={at === 0} onClick={() => open(at - 1)}>
          <SkipBack className="fill-current" />
        </Button>
        <Button
          size="touch"
          variant={phase === 'rest' ? 'secondary' : 'default'}
          className={cn('h-15', phase === 'work' && 'bg-foreground text-card hover:bg-foreground')}
          onClick={press}
        >
          {phase === 'work' ? 'Stop set' : phase === 'rest' ? 'Skip rest' : !complete ? 'Start set' : at + 1 < count ? 'Next exercise' : 'Finish'}
        </Button>
        <Button variant="secondary" size="touch" className="h-15 px-0" aria-label="Next exercise" onClick={() => open(at + 1)}>
          <SkipForward className="fill-current" />
        </Button>
      </div>
    </section>
  )
}

interface CheckFormProps {
  model: Model
  exercise: Exercise
  look: Look
  onLook: (values: Partial<Look>) => void
  body: Body
  onBody: (body: Body) => void
  scrub: RefObject<HTMLInputElement | null>
  player: RefObject<ExercisePlayer | null>
  onClose: () => void
}
function CheckForm({ model, exercise, look, onLook, body, onBody, scrub, player, onClose }: CheckFormProps) {
  const heading = 'mt-5 mb-2 text-[15px] font-semibold text-muted-foreground'
  return (
    <section aria-label="Check form" className={cn(DOCK, 'flex h-[47%] flex-col pb-0!')}>
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">Check form</h2>
        <Button variant="secondary" size="icon-touch" aria-label="Close" onClick={onClose}>
          <X />
        </Button>
      </div>
      <div className="overflow-y-auto overscroll-contain pb-[calc(var(--safe-bottom)+8px)]">
        <input
          ref={scrub}
          type="range"
          min={0}
          max={model.frames - 1}
          defaultValue={player.current?.frame ?? 0}
          aria-label="Position in the movement"
          className="mb-1 h-11 w-full accent-foreground"
          onChange={(e) => {
            onLook({ playing: false })
            player.current?.seek(Number(e.target.value))
          }}
        />
        {model.mistakes.length > 0 && (
          <>
            <ToggleGroup
              type="single"
              spacing={1}
              className="segmented"
              aria-label="Form shown"
              value={look.wrong ? 'wrong' : 'right'}
              onValueChange={(v) => v && onLook({ wrong: v === 'wrong', mistake: look.mistake ?? (v === 'wrong' ? model.mistakes[0] : null) })}
            >
              <ToggleGroupItem value="right">Correct</ToggleGroupItem>
              <ToggleGroupItem value="wrong">Mistake</ToggleGroupItem>
            </ToggleGroup>
            <h3 className={heading}>Common mistakes</h3>
            <div className="divide-y overflow-hidden rounded-2xl bg-muted">
              {model.mistakes.map((m) => {
                const on = look.mistake?.id === m.id
                return (
                  <button
                    key={m.id}
                    aria-pressed={on}
                    onClick={() => onLook(on ? { mistake: null, wrong: false } : { mistake: m, wrong: true })}
                    className={cn('flex min-h-13 w-full items-center justify-between px-4 text-left active:opacity-60', on && 'font-semibold')}
                  >
                    {m.label}
                    {on && <Check className="size-5 text-primary" />}
                  </button>
                )
              })}
            </div>
          </>
        )}
        <h3 className={heading}>Muscles worked</h3>
        <div className="flex flex-wrap gap-2">
          {model.muscles.map((m, i) => (
            <Button
              key={i}
              size="pill"
              variant={look.muscle === i + 1 ? 'default' : 'secondary'}
              aria-pressed={look.muscle === i + 1}
              onClick={() => onLook({ muscle: look.muscle === i + 1 ? 0 : i + 1, mistake: null, wrong: false })}
            >
              {m.name}
            </Button>
          ))}
        </div>
        <h3 className={heading}>Body</h3>
        <ToggleGroup type="single" spacing={1} className="segmented" aria-label="Body" value={body} onValueChange={(v) => v && onBody(v as Body)}>
          <ToggleGroupItem value="male">Male</ToggleGroupItem>
          <ToggleGroupItem value="female">Female</ToggleGroupItem>
        </ToggleGroup>
        {exercise.link && (
          <a href={exercise.link} target="_blank" rel="noopener noreferrer" className="mt-5 flex min-h-13 items-center justify-between rounded-2xl bg-muted px-4">
            Written steps <ChevronRight className="size-5 text-muted-foreground" />
          </a>
        )}
      </div>
    </section>
  )
}

function Queue({ day, at, done, onPick }: { day: Day; at: number; done: Record<string, number>; onPick: (index: number) => void }) {
  const items = day.exercises.map((exercise, index) => ({ exercise, index }))
  const groups = [
    { name: 'Warm-up', items: items.filter((x) => x.exercise.warmup) },
    { name: 'Main', items: items.filter((x) => !x.exercise.warmup) },
  ].filter((g) => g.items.length)
  return (
    <div className="overflow-y-auto overscroll-contain px-4 pb-safe">
      {groups.map((group) => (
        <section key={group.name} className="mb-4">
          {groups.length > 1 && <h3 className="px-1 pb-2 text-[15px] font-semibold text-muted-foreground">{group.name}</h3>}
          <ul className="divide-y overflow-hidden rounded-2xl bg-muted">
            {group.items.map(({ exercise: e, index }) => {
              const count = done[e.id] ?? 0
              return (
                <li key={e.id}>
                  <button onClick={() => onPick(index)} aria-current={index === at ? 'step' : undefined} className="flex w-full items-center gap-3 p-1.5 pr-4 text-left active:opacity-60">
                    <ModelThumb model={e.model} />
                    <span className="min-w-0 flex-1">
                      <b className={cn('block truncate font-semibold', index === at && 'text-primary')}>{e.name}</b>
                      <small className="text-sm text-muted-foreground">
                        {count} of {plural(e.sets, 'set')}
                      </small>
                    </span>
                    {count >= e.sets && <Check aria-label="Done" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Finished({ day, session, onRestart }: { day: Day; session: Session; onRestart: () => void }) {
  const sets = day.exercises.reduce((sum, e) => sum + (session.done[e.id] ?? 0), 0)
  const minutes = session.start && session.end ? Math.max(1, Math.round((session.end - session.start) / 60_000)) : 0
  return (
    <main className="fixed inset-0 flex animate-in flex-col items-center justify-center bg-card px-6 text-center duration-300 fade-in">
      <span className="mb-6 grid size-24 animate-in place-items-center rounded-full bg-primary text-white duration-500 zoom-in-50">
        <Check className="size-12" strokeWidth={2.5} />
      </span>
      <h1 className="text-3xl font-bold tracking-tight">Workout done</h1>
      <p className="mt-2 mb-9 text-muted-foreground">
        {day.name}
        <br />
        {plural(sets, 'set')}
        {minutes > 0 && ` in ${minutes} min`}
      </p>
      <Button asChild size="touch" className="w-full max-w-sm">
        <Link to="/">Done</Link>
      </Button>
      <Button variant="ghost" size="touch" className="mt-1 w-full max-w-sm text-base text-muted-foreground" onClick={onRestart}>
        Start over
      </Button>
    </main>
  )
}
