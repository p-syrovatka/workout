import { toast } from 'sonner'
import { formatPlans } from './plan-text'
import type { Plan } from './plan'

/** Opens the share sheet of the phone. Without one, copies the text. */
export async function sharePlan(plan: Plan) {
  const text = formatPlans([plan])
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: plan.name, text })
    await navigator.clipboard.writeText(text)
    toast.success('Workout copied', { description: 'Send it to someone. They paste it under Import.' })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return
    download(text, plan.name)
  }
}

export function download(text: string, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  link.download = `${name.replace(/[^\w -]+/g, '').trim() || 'workout'}.txt`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

export function backUp(plans: Plan[]) {
  download(formatPlans(plans), `workouts ${new Date().toLocaleDateString('sv')}`)
}
