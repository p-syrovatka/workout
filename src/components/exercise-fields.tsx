import { Stepper } from '@/components/stepper'
import type { Exercise } from '@/lib/plan'

/** Sets, rest and weight: the part of an exercise that changes from week to week. */
export function ExerciseFields({ exercise, onChange }: { exercise: Exercise; onChange: (values: Partial<Exercise>) => void }) {
  return (
    <div className="divide-y overflow-hidden rounded-2xl bg-muted">
      <Stepper label="Sets" value={exercise.sets} min={1} max={20} onChange={(sets) => onChange({ sets })} />
      <Stepper label="Rest" value={exercise.rest} min={0} max={900} step={15} unit=" s" onChange={(rest) => onChange({ rest })} />
      <label className="flex min-h-14 items-center gap-3 px-4">
        <span className="shrink-0">Weight, reps</span>
        <input
          value={exercise.target}
          onChange={(e) => onChange({ target: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          maxLength={60}
          enterKeyHint="done"
          autoComplete="off"
          placeholder="20 kg × 10"
          className="h-11 min-w-0 flex-1 bg-transparent text-right outline-none placeholder:text-muted-foreground"
        />
      </label>
    </div>
  )
}
