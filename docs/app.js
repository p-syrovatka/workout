import { ExercisePlayer } from './vendor/player.js'

const $ = (id) => document.getElementById(id)
const json = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} for ${url}`))))
const STEPS = 'https://yupipi93.github.io/open-exercises-3d/docs/#'
const HOME_CLIP = 'lat-pulldown'

// ---- Saved on this device: body, and per exercise its sets, rest and note; today's progress.
const KEY = 'workouts-v1'
let saved = {}
try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {} } catch {}
saved.exercises ??= {}
saved.progress ??= {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch {} }
const today = () => new Date().toDateString()

let plans = []
let catalog = {}
let days = {} // id → { id, label, name, plan, items }
let day = null
let at = 0 // index of the exercise; equal to items.length when finished
let phase = 'ready' // ready, work or rest
let since = 0 // start of the set, or end of the rest, in ms
let timer = 0
let mistake = null
let muscle = 0

const item = () => day?.items[at]
const settings = (e = item()) => ({ sets: e.sets ?? (e.warmup ? 1 : 3), rest: e.warmup ? 15 : 60, note: '', ...saved.exercises[e.name] })
const change = (values) => { saved.exercises[item().name] = { ...saved.exercises[item().name], ...values }; save(); render() }
const progress = () => saved.progress[day.id]
const done = (i = at) => progress().done[i] ?? 0

// ---- 3D
let player = null
let playing = true
try {
  player = new ExercisePlayer($('canvas'), {
    data: 'data',
    accent: 0xd8251c,
    onFrame: (frame) => { $('scrub').value = frame },
    onMuscle: (hit) => pickMuscle(hit === muscle ? 0 : hit),
  })
} catch (error) {
  console.error(error)
}

let wanted = ''
async function show3d(clip) {
  const sex = saved.sex ?? 'male'
  const key = `${clip}/${sex}`
  if (key === wanted) return
  wanted = key
  const info = catalog[clip]
  $('canvas').hidden = $('motion').hidden = $('sex').hidden = !info || !player
  if (!info) return say('No 3D model for this exercise')
  if (!player) return say('This browser has 3D graphics (WebGL) turned off')
  $('canvas').style.opacity = 0
  say('Loading 3D model')
  $('scrub').max = info.frames - 1
  try {
    const shown = await player.load(clip, sex, info.muscles.map((m) => m.share))
    if (!shown || wanted !== key) return
    say('')
    $('canvas').style.opacity = 1
  } catch (error) {
    if (wanted !== key || error.name === 'AbortError') return
    console.error(error)
    wanted = '' // so that opening it again retries
    say('The 3D model did not load. Check your connection and open the exercise again.')
  }
}
const say = (text) => { $('message').textContent = text }

function setPlaying(on) {
  playing = on
  if (on) player?.play()
  else player?.pause()
  $('animate').textContent = on ? 'Pause' : 'Play'
}

function pickMuscle(index) {
  muscle = index
  player?.select(index)
  press()
}
function pickMistake(next, wrong) {
  mistake = next && { ...next, wrong }
  player?.compare(next, wrong)
  press()
}
function press() {
  [...$('muscles').children].forEach((b, i) => b.setAttribute('aria-pressed', muscle === i + 1))
  ;[...$('mistakes').children].forEach((b) => b.setAttribute('aria-pressed', mistake?.id === b.dataset.id))
  $('compare').hidden = !mistake
  for (const b of $('compare').children) b.setAttribute('aria-pressed', Boolean(b.dataset.wrong) === mistake?.wrong)
  for (const b of $('sex').children) b.setAttribute('aria-pressed', b.dataset.sex === (saved.sex ?? 'male'))
}
function chip(text, onclick) {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = onclick
  return b
}

// ---- Timer. It counts from clock times, so a sleeping phone does not slow it down.
let audio = null
function beep() {
  if (!audio) return
  for (const delay of [0, 0.25]) {
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    tone.frequency.value = 880
    volume.gain.value = 0.2
    tone.connect(volume).connect(audio.destination)
    tone.start(audio.currentTime + delay)
    tone.stop(audio.currentTime + delay + 0.15)
  }
}
let lock = null
async function stayAwake(on) {
  try {
    if (!on) { await lock?.release(); lock = null }
    else if (!lock || lock.released) lock = await navigator.wakeLock.request('screen')
  } catch {}
}
function setPhase(next, time = 0) {
  phase = next
  since = time
  clearInterval(timer)
  if (next !== 'ready') timer = setInterval(tick, 200)
}
function tick() {
  if (phase === 'rest' && Date.now() >= since) {
    beep()
    endRest()
  } else renderTime()
}
function endRest() {
  setPhase('ready')
  if (done() >= settings().sets) open(at + 1)
  else render()
}
function press_go() {
  try { audio ??= new AudioContext(); audio.resume() } catch {}
  stayAwake(true)
  if (phase === 'work') {
    progress().done[at] = done() + 1
    save()
    const { rest } = settings()
    if (rest) { setPhase('rest', Date.now() + rest * 1000); render() }
    else endRest()
  } else if (phase === 'rest') endRest()
  else if (done() >= settings().sets) open(at + 1)
  else { setPhase('work', Date.now()); render() }
}

// ---- Pages
function open(index) {
  setPhase('ready')
  at = Math.max(0, Math.min(index, day.items.length))
  progress().at = at
  save()
  mistake = null
  muscle = 0
  const e = item()
  const info = catalog[e?.clip]
  $('current').hidden = !e
  $('finished').hidden = Boolean(e)
  if (e) {
    $('name').textContent = e.name
    $('note').textContent = e.note ?? ''
    $('note').hidden = !e.note
    $('target').value = settings().note
    $('form').hidden = !info || !player
    $('muscles').replaceChildren(...(info?.muscles ?? []).map((m, i) => chip(m.name, () => pickMuscle(muscle === i + 1 ? 0 : i + 1))))
    $('mistakes').replaceChildren(...(info?.mistakes ?? []).map((m) => {
      const b = chip(m.label, () => (mistake?.id === m.id ? pickMistake(null, false) : pickMistake(m, true)))
      b.dataset.id = m.id
      return b
    }))
    $('steps').parentElement.hidden = !e.steps
    if (e.steps) $('steps').href = STEPS + e.steps
    player?.select(0)
    player?.compare(null)
    show3d(e.clip)
  } else stayAwake(false)
  press()
  render()
}

function render() {
  const e = item()
  $('workout').className = phase
  $('previous').disabled = at === 0
  $('next').disabled = $('go').disabled = !e
  $('queue').replaceChildren(...day.items.map((x, i) => {
    const row = document.createElement('li')
    const button = chip('', () => { open(i); $('name').focus(); $('current').scrollIntoView({ block: 'nearest' }) })
    const name = document.createElement('span')
    const count = document.createElement('span')
    name.textContent = x.warmup ? `${x.name} (warm-up)` : x.name
    count.textContent = `${done(i)} of ${settings(x).sets}`
    button.append(name, count)
    if (i === at) button.setAttribute('aria-current', 'step')
    row.append(button)
    return row
  }))
  if (!e) {
    const sets = day.items.reduce((sum, _, i) => sum + done(i), 0)
    $('summary').textContent = `${day.name}: ${sets} ${sets === 1 ? 'set' : 'sets'} logged today.`
    $('go').textContent = 'Finished'
    return
  }
  const { sets, rest } = settings()
  const complete = done() >= sets
  $('place').textContent = `${e.warmup ? 'Warm-up' : day.label}, exercise ${at + 1} of ${day.items.length}`
  $('sets').textContent = sets
  $('rest').textContent = `${rest} s`
  $('sets-less').disabled = sets <= 1
  $('rest-less').disabled = rest <= 0
  $('dots').replaceChildren(...Array.from({ length: Math.max(sets, done()) }, (_, i) => {
    const dot = document.createElement('i')
    dot.className = i < done() ? 'done' : ''
    return dot
  }))
  $('phase').textContent = phase === 'rest' ? 'Rest' : complete ? 'All sets done' : `Set ${done() + 1} of ${sets}`
  $('go').textContent = phase === 'work' ? 'Stop set' : phase === 'rest' ? 'Skip rest' : complete ? 'Next exercise' : 'Start set'
  renderTime()
}
function renderTime() {
  const ms = phase === 'work' ? Date.now() - since : phase === 'rest' ? since - Date.now() : 0
  const s = Math.max(0, phase === 'rest' ? Math.ceil(ms / 1000) : Math.floor(ms / 1000))
  $('time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function route() {
  setPhase('ready')
  day = days[location.hash.slice(1)] ?? null
  $('home').hidden = Boolean(day)
  $('workout').hidden = !day
  document.querySelector('main').scrollTop = 0
  scrollTo(0, 0)
  if (!day) {
    stayAwake(false)
    pickMuscle(0)
    pickMistake(null, false)
    return show3d(catalog[HOME_CLIP] ? HOME_CLIP : Object.keys(catalog)[0])
  }
  $('choose').value = day.id
  if (progress()?.date !== today()) saved.progress[day.id] = { date: today(), at: 0, done: {} }
  open(progress().at)
}

function home() {
  for (const plan of plans) {
    const title = document.createElement('h2')
    const about = document.createElement('p')
    const group = document.createElement('optgroup')
    title.textContent = group.label = plan.name
    about.textContent = plan.about ?? ''
    $('plans').append(title, about)
    for (const d of plan.days) {
      const warmup = d.warmup === false ? [] : (plan.warmup ?? []).map((e) => ({ ...e, warmup: true }))
      days[d.id] = { ...d, items: [...warmup, ...d.exercises] }
      const link = document.createElement('a')
      const name = document.createElement('b')
      const list = document.createElement('small')
      link.className = 'day'
      link.href = `#${d.id}`
      name.textContent = `${d.label}: ${d.name}`
      list.textContent = d.exercises.map((e) => e.name).join(', ')
      link.append(name, list)
      $('plans').append(link)
      group.append(new Option(`${d.label}: ${d.name}`, d.id))
    }
    $('choose').append(group)
  }
}

// ---- Controls
$('go').onclick = press_go
$('previous').onclick = () => open(at - 1)
$('next').onclick = () => open(at + 1)
$('again').onclick = () => { progress().done = {}; open(0) }
$('back').onclick = (e) => { e.preventDefault(); location.hash = '' }
$('choose').onchange = () => { location.hash = $('choose').value }
$('sets-less').onclick = () => change({ sets: settings().sets - 1 })
$('sets-more').onclick = () => change({ sets: Math.min(12, settings().sets + 1) })
$('rest-less').onclick = () => change({ rest: Math.max(0, settings().rest - 15) })
$('rest-more').onclick = () => change({ rest: Math.min(600, settings().rest + 15) })
$('target').oninput = () => change({ note: $('target').value })
$('animate').onclick = () => setPlaying(!playing)
$('scrub').oninput = () => { setPlaying(false); player?.seek(Number($('scrub').value)) }
$('speed').onchange = () => { if (player) player.speed = Number($('speed').value) }
for (const b of $('compare').children) b.onclick = () => pickMistake(mistake, Boolean(b.dataset.wrong))
for (const b of $('sex').children) {
  b.onclick = () => {
    saved.sex = b.dataset.sex
    save()
    const clip = wanted.split('/')[0]
    muscle = 0
    mistake = null
    if (catalog[clip]) show3d(clip)
    press()
  }
}
addEventListener('hashchange', route)
addEventListener('keydown', (e) => {
  if (!day || e.target.closest('input, select, button, a')) return
  if (e.key === ' ' && item()) { e.preventDefault(); press_go() }
  else if (e.key === 'ArrowLeft') open(at - 1)
  else if (e.key === 'ArrowRight') open(at + 1)
})
document.addEventListener('visibilitychange', () => { if (!document.hidden && phase !== 'ready') stayAwake(true) })

try {
  const [list, info] = await Promise.all([json('workouts.json'), json('data/catalog.json')])
  plans = list
  catalog = Object.fromEntries(info.map((e) => [e.id, e]))
  home()
  route()
} catch (error) {
  console.error(error)
  say('The workouts did not load. Check your connection and reload.')
}
