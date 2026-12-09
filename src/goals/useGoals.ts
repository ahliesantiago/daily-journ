import { useQuery } from '@tanstack/react-query'
import { checklist, goals, type GoalFields, type GoalStatus } from '@/data/goals'
import { useChange } from '@/templates/helpers'

/** Every item under Goals & Projects with its checklist, and the ways to change them */
export function useGoals() {
  const list = useQuery({ queryKey: ['goals'], queryFn: goals.list })
  const items = useQuery({ queryKey: ['goal_checklist_items'], queryFn: checklist.list })

  return {
    list,
    goals: list.data ?? [],
    checklist: items.data ?? [],
    create: useChange('goals', goals.create),
    update: useChange('goals', (id: string, fields: Partial<GoalFields>) =>
      goals.update(id, fields),
    ),
    setStatus: useChange('goals', (id: string, status: GoalStatus) => goals.update(id, { status })),
    remove: useChange('goals', goals.remove),
    addStep: useChange('goal_checklist_items', checklist.add),
    updateStep: useChange('goal_checklist_items', checklist.update),
    removeStep: useChange('goal_checklist_items', checklist.remove),
  }
}
