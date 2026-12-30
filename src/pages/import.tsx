import { FolderOpen } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { PlanEditor } from '@/components/plan-editor'
import { Screen } from '@/components/screen'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { parsePlans, type Parsed } from '@/lib/plan-text'
import { useStore } from '@/lib/store'
import { plural } from '@/lib/utils'

const EXAMPLE = `Day 1: Legs
- Goblet squat 3x10, rest 90s
- Leg press 4x8 80 kg

Day 2: Upper body
- Lat pulldown 3x12
- Shoulder press 3x10`

export default function Import() {
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<Parsed | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const addPlans = useStore((s) => s.addPlans)
  const navigate = useNavigate()

  function read(value: string) {
    const parsed = parsePlans(value)
    if (!parsed.plans.length) return void toast.error('No exercises found', { description: 'Put each exercise on its own line.' })
    setDraft(parsed)
  }

  if (draft) {
    const exercises = draft.plans.flatMap((p) => p.days.flatMap((d) => d.exercises))
    const check = exercises.filter((e) => e.unsure || !e.model).length
    return (
      <Screen
        title="Check import"
        action={
          <Button variant="ghost" size="pill" className="px-2" onClick={() => setDraft(null)}>
            Text
          </Button>
        }
      >
        <p className="mb-4 px-1 text-muted-foreground">
          {plural(exercises.length, 'exercise')} found. {check ? `${check} to check: tap one to change its 3D model.` : 'All have a 3D model.'}
        </p>
        <div className="grid gap-10">
          {draft.plans.map((plan) => (
            <PlanEditor key={plan.id} plan={plan} onChange={(p) => setDraft({ ...draft, plans: draft.plans.map((x) => (x.id === p.id ? p : x)) })} />
          ))}
        </div>
        {draft.skipped.length > 0 && (
          <details className="mt-6 px-1 text-[15px] text-muted-foreground">
            <summary className="flex min-h-11 items-center">{plural(draft.skipped.length, 'line')} left out</summary>
            {draft.skipped.map((line, i) => (
              <p key={i} className="mb-2 break-words">
                {line}
              </p>
            ))}
          </details>
        )}
        <div className="sticky bottom-(--safe-bottom) mt-6 rounded-2xl shadow-lg">
          <Button
            size="touch"
            className="w-full"
            onClick={() => {
              addPlans(draft.plans)
              void navigate('/')
            }}
          >
            Add {draft.plans.length > 1 ? `${draft.plans.length} workouts` : 'workout'}
          </Button>
        </div>
      </Screen>
    )
  }

  return (
    <Screen title="Import workout">
      <p className="mb-4 px-1 text-muted-foreground">Paste a plan from your notes, a chat or a shared workout. One exercise per line works best.</p>
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Workout text"
        placeholder={EXAMPLE}
        autoCapitalize="sentences"
        className="field-sizing-fixed h-72 resize-none rounded-2xl border-0 bg-card p-4 text-[17px] leading-relaxed shadow-none md:text-[17px]"
      />
      <Button size="touch" className="mt-4 w-full" disabled={!text.trim()} onClick={() => read(text)}>
        Continue
      </Button>
      <Button variant="ghost" size="pill" className="mt-2 w-full" onClick={() => file.current?.click()}>
        <FolderOpen className="size-5" /> Open a backup file
      </Button>
      <input
        ref={file}
        type="file"
        accept=".txt,.md,text/plain,text/markdown"
        hidden
        onChange={async (e) => {
          const chosen = e.target.files?.[0]
          e.target.value = ''
          if (chosen) read(await chosen.text())
        }}
      />
    </Screen>
  )
}
