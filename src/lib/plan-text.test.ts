import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { findModel, getModel, searchModels, usualIds } from './catalog'
import { formatPlans, parsePlans } from './plan-text'

const strip = (value: unknown) => JSON.parse(JSON.stringify(value, (key, v) => (key === 'id' ? undefined : v)))
const names = (text: string) => parsePlans(text).plans.flatMap((p) => p.days.map((d) => [d.name, d.exercises.map((e) => e.name)]))

describe('findModel', () => {
  it.each([
    ['Lat pulldowns', 'lat-pulldown'],
    ['lat pull-down', 'lat-pulldown'],
    ['DB hammer curls', 'dumbbell-hammer-curl'],
    ['RDL', 'romanian-deadlift'],
    ['Bench press', 'barbell-bench-press'],
    ['One-arm dumbbell row', 'dumbbell-single-arm-row'],
    ["Farmer's walk", 'farmer'],
    ['Hip thrusts', 'hip-thrust'],
    ['Push ups', 'push-up'],
    ['Pull-ups', 'pull-up'],
    ['Leg press', 'leg-press'],
    ['Cat-cow', 'cat-camel'],
    ['Shoulder press', 'dumbbell-seated-overhead-press'],
    ['Tricep pushdowns', 'cable-rope-pushdown'],
    ['Bicycle crunches', 'bicycle-crunches'],
    ['Calf raises', 'calf-raise'],
    ['Lunges', 'forward-lunge'],
    ['Skull crushers', 'skullcrusher'],
    ['Squats', 'squat'],
  ])('%s', (name, id) => expect(findModel(name)?.model.id).toContain(id))
  it('only names models that exist', () => expect(usualIds.filter((id) => !getModel(id))).toEqual([]))
  it('finds nothing for nonsense', () => expect(findModel('Walk the dog')).toBeNull())
  it('searches by muscle and start of a word', () => {
    expect(searchModels('hamm cu')[0].id).toContain('hammer-curl')
    expect(searchModels('glutes').length).toBeGreaterThan(20)
  })
})

describe('parsePlans', () => {
  it('reads what formatPlans writes', () => {
    const { plans, skipped } = parsePlans(readFileSync(new URL('./sample.md', import.meta.url), 'utf8'))
    expect(skipped).toEqual([])
    expect(plans).toHaveLength(1)
    expect(plans[0].days.map((d) => d.exercises.length)).toEqual([9, 9, 10, 1])
    plans[0].days[0].exercises[4].target = '20 kg × 10, slow'
    const again = parsePlans(formatPlans([...plans, ...plans]))
    expect(strip(again.plans)).toEqual(strip([...plans, ...plans]))
    const ids = again.plans.flatMap((p) => p.days.flatMap((d) => d.exercises.map((e) => e.id)))
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('reads a chatbot list', () => {
    const { plans } = parsePlans('**Day 1: Legs**\n1. Goblet squat – 3x10-12, rest 90s\n2. **Leg press**: 4 sets of 8 @ 80 kg\n3. Plank 3 x 30 sec (rest 1 min)\n\n**Day 2: Push**\n- Bench press 5×5 60kg')
    expect(plans[0].days.map((d) => d.name)).toEqual(['Day 1: Legs', 'Day 2: Push'])
    const [squat, press, plank] = plans[0].days[0].exercises
    expect(squat).toMatchObject({ name: 'Goblet squat', sets: 3, rest: 90, target: '10-12 reps' })
    expect(press).toMatchObject({ name: 'Leg press', sets: 4, target: '8 reps, 80 kg' })
    expect(plank).toMatchObject({ name: 'Plank', sets: 3, rest: 60, target: '30 sec' })
    expect(plans[0].days[1].exercises[0]).toMatchObject({ name: 'Bench press', sets: 5, target: '5 reps, 60kg', model: 'barbell-bench-press' })
  })

  it('reads a table', () => {
    const { plans } = parsePlans('## Legs\n| Exercise | Sets | Reps | Rest |\n|---|---|---|---|\n| Leg curl | 3 | 12 | 60 s |\n| Lunges | 2 | 10 each | 2 min |')
    expect(plans[0].days[0].exercises).toMatchObject([
      { name: 'Leg curl', sets: 3, target: '12 reps', rest: 60 },
      { name: 'Lunges', sets: 2, target: '10 each', rest: 120 },
    ])
  })

  it('reads tab-separated rows with TalktoFit links, and skips prose', () => {
    const { plans, skipped } = parsePlans('Here is your plan, matched against the list of models.\n\nWarm-up\nExercise\tRotatable 3D\tYour repo\nCat-cow\t[Cat camel](https://cihataykas.github.io/talktofit-3d-exercises/#cat-camel/male)\t–\nDay 1: Back\nExercise\tRotatable 3D\nHip thrust\t[Barbell](https://cihataykas.github.io/talktofit-3d-exercises/#barbell-hip-thrust/male)\t[Machine](https://example.com)')
    expect(skipped).toHaveLength(1)
    expect(plans[0].days).toHaveLength(1)
    expect(plans[0].days[0].exercises).toMatchObject([
      { name: 'Cat-cow', model: 'cat-camel', warmup: true, target: '' },
      { name: 'Hip thrust', model: 'barbell-hip-thrust', warmup: false, target: '' },
    ])
  })

  it('reads bare lists', () => {
    expect(names('Squats\nLunges\nCalf raises')).toEqual([['Day 1', ['Squats', 'Lunges', 'Calf raises']]])
    expect(names('Leg day\n- Squats 3x10\n- Lunges')).toEqual([['Leg day', ['Squats', 'Lunges']]])
    expect(parsePlans('  \n').plans).toEqual([])
  })
})
