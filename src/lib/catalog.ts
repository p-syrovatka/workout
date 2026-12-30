import list from 'talktofit-3d-exercises/data/catalog.json'

export interface Model {
  id: string
  name: string
  frames: number
  muscles: { name: string; share: number }[]
  mistakes: { id: string; label: string; region: string }[]
}

export const catalog = list as Model[]
const byId = new Map(catalog.map((m) => [m.id, m]))
export const getModel = (id?: string) => (id ? byId.get(id) : undefined)

// ---- Finding a model by name

const WORDS: Record<string, string> = {
  db: 'dumbbell', dumbell: 'dumbbell', bb: 'barbell', kb: 'kettlebell', bw: 'bodyweight', single: 'one',
  ohp: 'overhead press', rdl: 'romanian deadlift', sldl: 'stiff leg deadlift', ext: 'extension', tricep: 'triceps', bicep: 'biceps',
  carries: 'carry', flies: 'fly', flye: 'fly', flys: 'fly', walk: 'carry', calves: 'calf', delts: 'delt', legged: 'leg', armed: 'arm',
}
const JOINED = /\b(pull|push|chin|sit|step|kick|cross|skull|wood) (up|down|over|back|crusher|chopper)s?\b/g
/** They say little about the movement, so a different one still is a good match. */
const GEAR = new Set(['dumbbell', 'barbell', 'cable', 'machine', 'bodyweight', 'rope', 'standing', 'seated', 'the', 'with', 'on', 'to', 'a', 'and'])
export function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(JOINED, '$1$2')
    .split(' ')
    .map((w) => (/(ch|sh|ss|x)es$/.test(w) ? w.slice(0, -2) : w))
    .map((w) => WORDS[w] ?? (/[^s]s$/.test(w) && w !== 'triceps' && w !== 'biceps' ? (WORDS[w.slice(0, -1)] ?? w.slice(0, -1)) : w))
    .flatMap((w) => w.split(' '))
    .filter(Boolean)
}

/** What people mean by names that fit many models, or share no words with the right one. */
const USUAL: Record<string, string> = {
  'cat cow': 'cat-camel',
  'chin tuck': 'seated-chin-tuck-neck-retraction',
  'hip flexor stretch': 'half-kneeling-hip-flexor-rock',
  'hard plank': 'rkc-plank',
  plank: 'front-plank-on-elbows',
  'side plank': 'elbow-side-plank',
  crunch: 'crunches',
  'leg raise': 'lying-straight-leg-raise',
  squat: 'barbell-squat',
  'back squat': 'barbell-squat',
  deadlift: 'barbell-deadlift',
  lunge: 'forward-lunge',
  'reverse lunge': 'bodyweight-reverse-lunge',
  'leg curl': 'lying-leg-curl',
  'hamstring curl': 'lying-leg-curl',
  'calf raise': 'standing-calf-raise-machine',
  bench: 'barbell-bench-press',
  'bench press': 'barbell-bench-press',
  'chest press': 'machine-chest-press',
  'cable fly': 'cable-pec-fly',
  'cable crossover': 'cable-pec-fly',
  'pec deck': 'machine-pec-fly',
  dip: 'parallel-bar-dips',
  'overhead press': 'barbell-overhead-press',
  'military press': 'barbell-overhead-press',
  'shoulder press': 'dumbbell-seated-overhead-press',
  'dumbbell shoulder press': 'dumbbell-seated-overhead-press',
  'machine shoulder press': 'selectorized-overhead-press-machine',
  row: 'barbell-bent-over-row',
  'barbell row': 'barbell-bent-over-row',
  'dumbbell row': 'dumbbell-single-arm-row',
  'biceps curl': 'dumbbell-curl',
  curl: 'dumbbell-curl',
  'triceps pushdown': 'cable-rope-pushdown',
  pushdown: 'cable-rope-pushdown',
  hyperextension: 'back-extension',
  treadmill: 'treadmill-run',
  running: 'treadmill-run',
  'rowing machine': 'steady-state-rowing-machine',
}

export const usualIds = Object.values(USUAL)
const usual = new Map(Object.entries(USUAL).map(([name, id]) => [words(name).join(' '), id]))
const index = catalog.map((model) => ({ model, words: new Set(words(model.name)) }))
const counts = new Map<string, number>()
for (const entry of index) for (const w of entry.words) counts.set(w, (counts.get(w) ?? 0) + 1)
const weight = (w: string) => Math.log(1 + catalog.length / (counts.get(w) ?? 1)) * (GEAR.has(w) ? 0.25 : 1)
const total = (set: Iterable<string>) => [...set].reduce((sum, w) => sum + weight(w), 0)

/** The model that fits a name best, with a score up to 1. Below about 0.75 a person should look. */
export function findModel(name: string): { model: Model; score: number } | null {
  const query = new Set(words(name))
  if (!query.size) return null
  const alias = getModel(usual.get([...query].join(' ')))
  if (alias) return { model: alias, score: 1 }
  let best: { model: Model; score: number } | null = null
  for (const entry of index) {
    const common = total([...query].filter((w) => entry.words.has(w)))
    if (!common) continue
    const score = (2 * common) / (total(query) + total(entry.words))
    if (!best || score > best.score + 1e-9) best = { model: entry.model, score }
  }
  return best && best.score >= 0.6 ? best : null
}

/** For the search field: every word must be the start of a word in the name or in a muscle. */
export function searchModels(text: string): Model[] {
  const query = words(text)
  if (!query.length) return catalog
  const hits = index.flatMap(({ model, words: name }) => {
    const muscles = model.muscles.flatMap((m) => words(m.name))
    const inName = query.filter((q) => [...name].some((w) => w.startsWith(q))).length
    if (!query.every((q) => [...name, ...muscles].some((w) => w.startsWith(q)))) return []
    return [{ model, rank: inName * 100 - name.size }]
  })
  return hits.sort((a, b) => b.rank - a.rank).map((h) => h.model)
}
