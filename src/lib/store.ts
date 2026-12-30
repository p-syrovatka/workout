import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Exercise, Plan } from './plan'
import { isToday } from './utils'

export type Body = 'male' | 'female'

/** A day in training. Kept while the app is closed, so a set or a rest goes on where it was. */
export interface Session {
  date: string
  /** Index of the open exercise. The number of exercises when all are done. */
  at: number
  /** Finished sets by exercise id. */
  done: Record<string, number>
  phase: 'ready' | 'work' | 'rest'
  /** Start of the set or end of the rest, in ms. */
  since: number
  start?: number
  end?: number
}
export const newSession = (): Session => ({ date: new Date().toDateString(), at: 0, done: {}, phase: 'ready', since: 0 })

interface State {
  plans: Plan[]
  sessions: Record<string, Session>
  body: Body
  addPlans: (plans: Plan[]) => void
  savePlan: (plan: Plan) => void
  deletePlan: (id: string) => void
  changeExercise: (id: string, values: Partial<Exercise>) => void
  setSession: (dayId: string, change: (session: Session) => Session) => void
  setBody: (body: Body) => void
}

export const useStore = create<State>()(
  persist(
    (set) => ({
      plans: [],
      sessions: {},
      body: 'male',
      addPlans: (plans) => {
        // Ask the browser not to clear the data when space is short.
        void navigator.storage?.persist?.().catch(() => {})
        set((s) => ({ plans: [...s.plans, ...plans] }))
      },
      savePlan: (plan) => set((s) => ({ plans: s.plans.map((p) => (p.id === plan.id ? plan : p)) })),
      deletePlan: (id) => set((s) => ({ plans: s.plans.filter((p) => p.id !== id) })),
      changeExercise: (id, values) =>
        set((s) => ({
          plans: s.plans.map((p) => ({
            ...p,
            days: p.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === id ? { ...e, ...values } : e)) })),
          })),
        })),
      setSession: (dayId, change) =>
        set((s) => {
          const old = s.sessions[dayId]
          const sessions = Object.fromEntries(Object.entries(s.sessions).filter(([, x]) => isToday(x.date)))
          return { sessions: { ...sessions, [dayId]: change(old && isToday(old.date) ? old : newSession()) } }
        }),
      setBody: (body) => set({ body }),
    }),
    { name: 'workouts', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
)
