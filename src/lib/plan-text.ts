import { findModel, getModel } from './catalog'
import { newDay, newExercise, newId, newPlan, type Day, type Exercise, type Plan } from './plan'

/**
 * Workouts are shared and backed up as plain text that people can read and edit:
 *
 *   # Plan
 *   ## Day 1: Back
 *   Warm-up
 *   - Cat-cow | 1 set | rest 15 s | [cat-camel]
 *   Main
 *   - Lat pulldown | 3 sets | rest 60 s | 40 kg × 10 | [lat-pulldown] | note: Slow
 *
 * parsePlans() reads that, and also most lists that people or chatbots write.
 */
export function formatPlans(plans: Plan[]): string {
  const field = (text: string) => text.replace(/[|\n]+/g, ' ').trim()
  const line = (e: Exercise) =>
    '- ' +
    [
      field(e.name),
      `${e.sets} ${e.sets === 1 ? 'set' : 'sets'}`,
      `rest ${e.rest} s`,
      e.target && `target: ${field(e.target)}`,
      `[${e.model ?? 'no model'}]`,
      e.note && `note: ${field(e.note)}`,
      e.link && `link: ${field(e.link)}`,
    ]
      .filter(Boolean)
      .join(' | ')
  return plans
    .map((plan) =>
      [
        `# ${field(plan.name)}`,
        ...plan.days.flatMap((day) => {
          const warm = day.exercises.filter((e) => e.warmup)
          return ['', `## ${field(day.name)}`, ...(warm.length ? ['Warm-up', ...warm.map(line), 'Main'] : []), ...day.exercises.filter((e) => !e.warmup).map(line)]
        }),
      ].join('\n'),
    )
    .join('\n\n')
}

const BULLET = /^\s*(?:[-*•–‣]|\d+[.)])\s+(?:\[[ x]?\]\s*)?/i
const WARMUP = /^(?:general\s+)?warm[\s-]?up\b[^|\t]{0,25}$/i
const MAIN = /^(?:main(?: (?:exercises|lifts|workout|part))?|exercises|workout|cool[\s-]?down)$/i
const DAY = /^(?:day\s*\d+|off[\s-]?day|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:workout|session)\s+[a-z0-9]\b)/i
const TIME = String.raw`(?:s|secs?|seconds?|m|mins?|minutes?)\b`
const COUNT = String.raw`\d+(?:\s*(?:-|–|to)\s*\d+)?`
const REST = [new RegExp(String.raw`rest(?:\s*(?:for|time))?\s*:?\s*(\d+)(?:\s*(?:-|–|to)\s*\d+)?\s*(${TIME})?`, 'i'), new RegExp(String.raw`(\d+)(?:\s*(?:-|–|to)\s*\d+)?\s*(${TIME})\s*rest`, 'i')]
const SETS = new RegExp(String.raw`\b(\d{1,2})\s*(?:sets?\b\s*(?:of|x|×)?|[x×]|\*(?=\s*\d))\s*(${COUNT}(?:\s*(?:${TIME}|reps?\b))?(?:\s*(?:\/|per|each)\s*(?:side|leg|arm)?)?)?`, 'i')
const WEIGHT = /@?\s*\b\d+(?:[.,]\d+)?\s*(?:kg|kgs|lbs?)\b(?:\s*[x×]\s*\d+)?/i
const REPS = new RegExp(String.raw`\b${COUNT}\s*(?:reps?\b|${TIME})(?:\s*(?:\/|per|each)\s*(?:side|leg|arm)?)?`, 'i')
const TIDY = /^[\s,:;@()|–-]+|[\s,:;@(|–-]+$/g

const seconds = (n: string, unit = 's') => Math.min(900, Number(n) * (/^m/i.test(unit) ? 60 : 1))
const clampSets = (n: number) => Math.max(1, Math.min(20, n))

interface Found {
  sets?: number
  rest?: number
  target: string[]
  left: string
}
/** Takes sets, rest, reps and weight out of a text. What remains is in `left`. */
function readNumbers(text: string): Found {
  const found: Found = { target: [], left: text }
  const take = (pattern: RegExp) => {
    const match = found.left.match(pattern)
    if (match) found.left = found.left.replace(match[0], ' ')
    return match
  }
  const rest = take(REST[0]) ?? take(REST[1])
  if (rest) found.rest = seconds(rest[1], rest[2])
  const sets = take(SETS)
  if (sets) {
    found.sets = clampSets(Number(sets[1]))
    if (sets[2]) found.target.push(sets[2].trim())
  }
  for (const pattern of [WEIGHT, REPS]) {
    const match = take(pattern)
    if (match) found.target.push(match[0].replace('@', '').trim())
  }
  // "10" from "3x10" means reps.
  found.target = found.target.map((t) => (new RegExp(`^${COUNT}$`).test(t) ? `${t} reps` : t))
  found.left = found.left.replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').replace(TIDY, '')
  return found
}

type Column = 'sets' | 'reps' | 'rest' | 'weight' | null

function readExercise(line: string, warmup: boolean, columns: Column[]): Exercise | null {
  let model: string | undefined
  let bare = false
  let text = line.replace(/\[([^\]]*)\]\((\S*?)\)/g, (_, label: string, url: string) => {
    const id = /talktofit[^#]*#([a-z0-9-]+)/.exec(url)?.[1]
    if (id && getModel(id)) model ??= id
    return `\u0001${label}\u0001`
  })
  text = text.replace(/\[([a-z0-9-]+|no model)\]/g, (all, id: string) => {
    if (id === 'no model') bare = true
    else if (getModel(id)) model = id
    else return all
    return ''
  })
  const cells = text.split(/\||\t/).map((c) => c.trim())
  while (cells.length && !cells[0]) cells.shift()
  if (!cells.length) return null
  const first = readNumbers(cells[0].replaceAll('\u0001', '').replace(/[*_`]{1,3}/g, ''))
  if (!/[a-z]{2}/i.test(first.left)) return null
  const e: Partial<Exercise> = { sets: first.sets, rest: first.rest }
  const target = first.target
  cells.slice(1).forEach((cell, i) => {
    const tagged = /^(note|link|target):\s*(.+)$/i.exec(cell)
    const column = columns[i + 1]
    if (tagged) {
      const value = tagged[2].trim()
      if (/note/i.test(tagged[1])) e.note = value
      else if (/target/i.test(tagged[1])) target.push(value)
      else if (/^https:\/\//.test(value)) e.link = value
    } else if (cell.includes('\u0001') || !/[a-z0-9]/i.test(cell)) {
      return
    } else if (column === 'sets' && /^\d+/.test(cell)) {
      const both = readNumbers(cell)
      e.sets = both.sets ?? clampSets(parseInt(cell))
      target.push(...both.target)
    } else if (column === 'rest' && /^\d+/.test(cell)) {
      const [, n, unit] = /^(\d+)[^a-z]*([a-z]*)/i.exec(cell)!
      e.rest = seconds(n, unit || 's')
    } else if (column === 'reps') target.push(/^[\d\s–-]+$/.test(cell) ? `${cell} reps` : cell)
    else if (column === 'weight') target.push(cell)
    else {
      const found = readNumbers(cell)
      e.sets ??= found.sets
      e.rest ??= found.rest
      target.push(...found.target)
      if (found.left) target.push(found.left)
    }
  })
  const name = first.left
  const guess = model || bare ? null : findModel(name)
  const defaults = newExercise({ name, warmup })
  return {
    ...defaults,
    ...e,
    sets: e.sets ?? defaults.sets,
    rest: e.rest ?? defaults.rest,
    target: target.join(', ').slice(0, 60),
    note: e.note ?? '',
    model: model ?? guess?.model.id,
    ...(guess && guess.score < 0.8 ? { unsure: true } : {}),
  }
}

export interface Parsed {
  plans: Plan[]
  /** Lines that did not look like an exercise. */
  skipped: string[]
}

export function parsePlans(text: string): Parsed {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^[-=_*|:\s]+$/.test(l) && !l.startsWith('```'))
  const nested = lines.some((l) => /^##\s/.test(l)) && lines.some((l) => /^#\s/.test(l))
  const plans: Plan[] = []
  const skipped: string[] = []
  let shared: Exercise[] = [] // a warm-up before the first day belongs to every training day
  let days: Day[] = []
  let day: Day | null = null
  let title = ''
  let warmup = false
  let columns: Column[] = []

  const finish = () => {
    const filled = days.filter((d) => d.exercises.length)
    for (const d of filled) if (!/^(off|rest)\b/i.test(d.name)) d.exercises.unshift(...shared.map((e) => ({ ...e, id: newId() })))
    if (!filled.length && shared.length) filled.push(newDay('Day 1', shared))
    if (filled.length) plans.push(newPlan(title || 'Imported workout', filled))
    shared = []
    days = []
    day = null
    title = ''
    warmup = false
  }
  const plain = (l: string) => l.replace(/^#+\s*/, '').replace(/\*\*|__/g, '').replace(/:$/, '').trim()

  lines.forEach((line, i) => {
    const next = lines[i + 1]
    const bullet = BULLET.test(line) && !/^\*\*/.test(line)
    const name = plain(line)
    if (nested && /^#\s/.test(line)) {
      finish()
      title = name
      return
    }
    if (!bullet && WARMUP.test(name)) return void (warmup = true)
    if (!bullet && MAIN.test(name)) return void (warmup = false)
    const cells = line.split(/\||\t/).map((c) => plain(c)).filter(Boolean)
    if (cells.length > 1 && /^(exercise|movement|name)s?$/i.test(cells[0])) {
      columns = cells.map((c) => (/set/i.test(c) ? 'sets' : /rep/i.test(c) ? 'reps' : /rest/i.test(c) ? 'rest' : /weight|load/i.test(c) ? 'weight' : null))
      return
    }
    const numbers = readNumbers(name)
    const marked = /^#+\s/.test(line) || /^(\*\*|__).+(\*\*|__):?$/.test(line)
    const isDay = !bullet && cells.length < 2 && !numbers.sets && (marked || DAY.test(name) || /:$/.test(line) || (!!next && BULLET.test(next) && name.length < 50))
    if (isDay) {
      day = newDay(name)
      days.push(day)
      warmup = false
      columns = []
      return
    }
    const prose = !numbers.sets && cells.length < 2 && (name.length > 60 || /[.?!]$/.test(name))
    // A first line right above a heading is the title.
    if (i === 0 && !prose && !bullet && cells.length < 2 && !numbers.sets && next && (DAY.test(plain(next)) || WARMUP.test(plain(next)) || /^#/.test(next))) {
      title = name.slice(0, 60)
      return
    }
    const exercise = prose ? null : readExercise(line.replace(BULLET, ''), warmup, columns)
    if (!exercise) return void skipped.push(line)
    if (day) day.exercises.push(exercise)
    else if (warmup) shared.push(exercise)
    else {
      day = newDay('Day 1', [exercise])
      days.push(day)
    }
  })
  finish()
  return { plans, skipped }
}
