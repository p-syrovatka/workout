import { z } from 'zod'

export const exerciseSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Id of the TalktoFit model. */
  model: z.string().optional(),
  /** Weight and reps, as typed. */
  target: z.string().default(''),
  note: z.string().default(''),
  /** Address of a page with more about the exercise. */
  link: z.string().optional(),
  sets: z.number().int().min(1).max(20),
  /** Seconds. */
  rest: z.number().int().min(0).max(900),
  warmup: z.boolean().default(false),
  /** The model was guessed from the name and may be wrong. */
  unsure: z.boolean().optional(),
})
export const daySchema = z.object({ id: z.string(), name: z.string(), exercises: z.array(exerciseSchema) })
export const planSchema = z.object({ id: z.string(), name: z.string(), days: z.array(daySchema) })

export type Exercise = z.infer<typeof exerciseSchema>
export type Day = z.infer<typeof daySchema>
export type Plan = z.infer<typeof planSchema>

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('')

export function newExercise(values: Partial<Exercise> & { name: string }): Exercise {
  const warmup = values.warmup ?? false
  return { id: newId(), target: '', note: '', sets: warmup ? 1 : 3, rest: warmup ? 15 : 60, warmup, ...values }
}
export const newDay = (name: string, exercises: Exercise[] = []): Day => ({ id: newId(), name, exercises })
export const newPlan = (name: string, days: Day[]): Plan => ({ id: newId(), name, days })
