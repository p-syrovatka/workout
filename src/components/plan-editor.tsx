import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ExerciseFields } from '@/components/exercise-fields'
import { ModelPicker } from '@/components/model-picker'
import { ModelThumb } from '@/components/model-thumb'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { getModel } from '@/lib/catalog'
import { newDay, newExercise, type Day, type Exercise, type Plan } from '@/lib/plan'
import { plural } from '@/lib/utils'

const undo = (text: string, restore: () => void) => toast(text, { action: { label: 'Undo', onClick: restore } })

/** Edits a plan in place. Used for saved workouts and to check an import. */
export function PlanEditor({ plan, onChange }: { plan: Plan; onChange: (plan: Plan) => void }) {
  const setDay = (day: Day) => onChange({ ...plan, days: plan.days.map((d) => (d.id === day.id ? day : d)) })
  return (
    <div className="grid gap-6">
      <Input
        value={plan.name}
        onChange={(e) => onChange({ ...plan, name: e.target.value })}
        aria-label="Workout name"
        placeholder="Workout name"
        maxLength={60}
        className="h-14 rounded-2xl border-0 bg-card px-4 text-xl font-bold shadow-none md:text-xl"
      />
      {plan.days.map((day) => (
        <DayEditor
          key={day.id}
          day={day}
          onChange={setDay}
          onDelete={
            plan.days.length > 1
              ? () => {
                  onChange({ ...plan, days: plan.days.filter((d) => d !== day) })
                  undo(`${day.name} deleted`, () => onChange(plan))
                }
              : undefined
          }
        />
      ))}
      <Button variant="secondary" size="pill" onClick={() => onChange({ ...plan, days: [...plan.days, newDay(`Day ${plan.days.length + 1}`)] })}>
        <Plus /> Add day
      </Button>
    </div>
  )
}

function DayEditor({ day, onChange, onDelete }: { day: Day; onChange: (day: Day) => void; onDelete?: () => void }) {
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const set = (exercises: Exercise[]) => onChange({ ...day, exercises })
  const change = (id: string, values: Partial<Exercise>) => set(day.exercises.map((e) => (e.id === id ? { ...e, ...values } : e)))
  const edited = day.exercises.find((e) => e.id === editing)

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const index = (id: unknown) => day.exercises.findIndex((e) => e.id === id)
    set(arrayMove(day.exercises, index(active.id), index(over.id)))
  }

  return (
    <section className="overflow-hidden rounded-3xl bg-card">
      <div className="flex items-center gap-1 p-2 pl-4">
        <input
          value={day.name}
          onChange={(e) => onChange({ ...day, name: e.target.value })}
          aria-label="Day name"
          maxLength={60}
          className="h-11 min-w-0 flex-1 rounded-lg bg-transparent text-lg font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        {onDelete && (
          <Button variant="ghost" size="icon-touch" className="text-muted-foreground" aria-label={`Delete ${day.name}`} onClick={onDelete}>
            <Trash2 className="size-5" />
          </Button>
        )}
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]} onDragEnd={onDragEnd}>
        <SortableContext items={day.exercises} strategy={verticalListSortingStrategy}>
          <ul>
            {day.exercises.map((e) => (
              <Row key={e.id} exercise={e} onOpen={() => setEditing(e.id)} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <Button variant="ghost" className="h-14 w-full justify-start rounded-none px-4 text-[17px] font-semibold text-primary hover:text-primary" onClick={() => setAdding(true)}>
        <Plus className="size-5" /> Add exercise
      </Button>
      <ModelPicker
        open={adding}
        onOpenChange={setAdding}
        title="Add exercise"
        onPick={(model, name) => {
          set([...day.exercises, newExercise({ name: model?.name ?? name, model: model?.id })])
          setAdding(false)
        }}
      />
      <Drawer open={Boolean(edited)} onOpenChange={(open) => !open && setEditing(null)} repositionInputs={false}>
        <DrawerContent>
          {edited && (
            <ExerciseForm
              exercise={edited}
              onChange={(values) => change(edited.id, values)}
              onDelete={() => {
                setEditing(null)
                set(day.exercises.filter((e) => e !== edited))
                undo(`${edited.name} removed`, () => onChange(day))
              }}
              onDone={() => setEditing(null)}
            />
          )}
        </DrawerContent>
      </Drawer>
    </section>
  )
}

function Row({ exercise: e, onOpen }: { exercise: Exercise; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: e.id })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex items-center border-t bg-card ${isDragging ? 'relative z-10 shadow-xl' : ''}`}
    >
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left active:opacity-60">
        <ModelThumb model={e.model} />
        <span className="min-w-0 flex-1">
          <b className="block truncate font-semibold">{e.name}</b>
          <small className="block truncate text-sm text-muted-foreground">
            {[e.warmup && 'Warm-up', plural(e.sets, 'set'), e.target].filter(Boolean).join(', ')}
          </small>
          {e.unsure && <small className="block truncate text-sm font-medium text-primary">Check 3D: {getModel(e.model)?.name}</small>}
          {!e.model && <small className="block text-sm font-medium text-muted-foreground">No 3D model</small>}
        </span>
      </button>
      <button ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Move ${e.name}`} className="grid h-16 w-12 touch-none place-items-center text-muted-foreground">
        <GripVertical className="size-5" />
      </button>
    </li>
  )
}

interface FormProps {
  exercise: Exercise
  onChange: (values: Partial<Exercise>) => void
  onDelete: () => void
  onDone: () => void
}
function ExerciseForm({ exercise, onChange, onDelete, onDone }: FormProps) {
  const [picking, setPicking] = useState(false)
  const model = getModel(exercise.model)
  return (
    <div className="grid gap-4 overflow-y-auto overscroll-contain p-4 pb-safe">
      <DrawerTitle className="sr-only">Edit exercise</DrawerTitle>
      <DrawerDescription className="sr-only">Name, 3D model, sets, rest and weight</DrawerDescription>
      <Input
        value={exercise.name}
        onChange={(e) => onChange({ name: e.target.value })}
        aria-label="Exercise name"
        maxLength={60}
        className="h-12 rounded-xl border-0 bg-muted px-4 text-lg font-semibold shadow-none md:text-lg"
      />
      <button onClick={() => setPicking(true)} className="flex items-center gap-3 rounded-2xl bg-muted p-2 pr-4 text-left active:opacity-60">
        <ModelThumb model={exercise.model} />
        <span className="min-w-0 flex-1">
          <small className="block text-sm text-muted-foreground">3D model</small>
          <span className="block truncate">{model?.name ?? 'None'}</span>
        </span>
        <span className="font-semibold text-primary">Change</span>
      </button>
      {exercise.unsure && (
        <div className="flex items-center justify-between gap-3 pl-1">
          <p className="text-[15px] text-muted-foreground">Is this the right movement?</p>
          <Button variant="secondary" size="pill" onClick={() => onChange({ unsure: undefined })}>
            Yes, keep it
          </Button>
        </div>
      )}
      <ToggleGroup
        type="single"
        spacing={1}
        value={exercise.warmup ? 'warmup' : 'main'}
        onValueChange={(v) => v && onChange({ warmup: v === 'warmup' })}
        aria-label="Part of the workout"
        className="segmented"
      >
        <ToggleGroupItem value="warmup">Warm-up</ToggleGroupItem>
        <ToggleGroupItem value="main">Main</ToggleGroupItem>
      </ToggleGroup>
      <ExerciseFields exercise={exercise} onChange={onChange} />
      <Input
        value={exercise.note}
        onChange={(e) => onChange({ note: e.target.value })}
        aria-label="Note"
        placeholder="Note, shown above the model"
        maxLength={200}
        className="h-12 rounded-xl border-0 bg-muted px-4 text-[17px] shadow-none md:text-[17px]"
      />
      <Button size="touch" onClick={onDone}>
        Done
      </Button>
      <Button variant="ghost" size="pill" className="text-primary hover:text-primary" onClick={onDelete}>
        Remove exercise
      </Button>
      <ModelPicker
        open={picking}
        onOpenChange={setPicking}
        title="Choose 3D model"
        selected={exercise.model}
        onPick={(m, name) => {
          onChange({ model: m?.id, unsure: undefined, ...(m ? {} : { name }) })
          setPicking(false)
        }}
      />
    </div>
  )
}
