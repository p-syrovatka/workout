import { Navigate, useNavigate, useParams } from 'react-router'
import { PlanEditor } from '@/components/plan-editor'
import { Screen } from '@/components/screen'
import { Button } from '@/components/ui/button'
import { useStore } from '@/lib/store'

export default function Edit() {
  const { id } = useParams()
  const plan = useStore((s) => s.plans.find((p) => p.id === id))
  const savePlan = useStore((s) => s.savePlan)
  const navigate = useNavigate()
  if (!plan) return <Navigate to="/" replace />
  return (
    <Screen
      title="Edit workout"
      action={
        <Button variant="ghost" size="pill" className="px-2 text-primary hover:text-primary" onClick={() => navigate('/')}>
          Done
        </Button>
      }
    >
      <PlanEditor plan={plan} onChange={savePlan} />
    </Screen>
  )
}
