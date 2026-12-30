import { ExercisePlayer } from './vendor/player.js'

const $ = (id) => document.getElementById(id)
const json = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} for ${url}`))))
const STEPS = 'https://yupipi93.github.io/open-exercises-3d/docs/#'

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
    accent: 0xe0281c,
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
  $('canvas').hidden = $('tools').hidden = !info || !player
  if (!info) return say(item().note ?? 'No 3D model for this exercise')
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
  $('animate').querySelector('use').setAttribute('href', on ? '#i-pause' : '#i-play')
  $('animate').setAttribute('aria-label', on ? 'Pause animation' : 'Play animation')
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
  for (const b of $('compare').children) b.setAttribute('aria-pressed', Boolean(b.dataset.wrong) === Boolean(mistake?.wrong))
  for (const b of $('sex').children) b.setAttribute('aria-pressed', b.dataset.sex === (saved.sex ?? 'male'))
}
function make(tag, text = '', className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = className
  return node
}
function chip(text, onclick, className = '') {
  const b = make('button', text, className)
  b.onclick = onclick
  return b
}
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use')
  use.setAttribute('href', `#i-${name}`)
  svg.append(use)
  return svg
}
function thumb(clip) {
  if (!clip) return make('i', '', 'blank')
  const img = make('img')
  img.alt = ''
  img.src = `thumbs/${clip}-${saved.sex ?? 'male'}.webp`
  img.onerror = () => img.replaceWith(make('i', '', 'blank'))
  return img
}
const buzz = (ms) => { try { navigator.vibrate?.(ms) } catch {} }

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
    buzz([120, 80, 120])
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
  buzz(15)
  progress().start ??= Date.now()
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
  mistake = null
  muscle = 0
  const e = item()
  const info = catalog[e?.clip]
  $('stage').hidden = $('panel').hidden = !e
  $('finished').hidden = Boolean(e)
  $('form').hidden = true
  $('open-form').style.visibility = ''
  if (e) {
    delete progress().end
    $('name').textContent = $('setup-title').textContent = e.name
    $('about').textContent = info ? (e.note ?? '') : ''
    $('target').value = settings().note
    $('muscles').replaceChildren(...(info?.muscles ?? []).map((m, i) => chip(m.name, () => pickMuscle(muscle === i + 1 ? 0 : i + 1))))
    $('mistakes').replaceChildren(...(info?.mistakes ?? []).map((m) => {
      const b = chip('', () => (mistake?.id === m.id ? pickMistake(null, false) : pickMistake(m, true)), 'row')
      b.append(make('span', m.label), icon('check'))
      b.dataset.id = m.id
      return b
    }))
    $('steps').hidden = !e.steps
    if (e.steps) $('steps').href = STEPS + e.steps
    player?.select(0)
    player?.compare(null)
    setPlaying(true)
    show3d(e.clip)
  } else {
    progress().end ??= Date.now()
    stayAwake(false)
  }
  save()
  press()
  render()
}

function render() {
  const e = item()
  $('workout').className = `screen ${phase}`
  if (!e) {
    const count = day.items.reduce((sum, _, i) => sum + done(i), 0)
    const { start, end } = progress()
    const minutes = start ? Math.max(1, Math.round((end - start) / 60000)) : 0
    $('summary').textContent = `${day.name}\n${count} ${count === 1 ? 'set' : 'sets'}${minutes ? ` in ${minutes} min` : ''}`
    return
  }
  const { sets, rest, note } = settings()
  const complete = done() >= sets
  $('previous').disabled = at === 0
  $('day-name').textContent = e.warmup ? 'Warm-up' : day.name
  $('place').textContent = `${at + 1} of ${day.items.length}`
  $('bar').firstElementChild.style.width = `${(100 * (at + 1)) / day.items.length}%`
  $('setup-line').textContent = [`${sets} ${sets === 1 ? 'set' : 'sets'}`, `${rest} s rest`, note].filter(Boolean).join(', ')
  $('sets').textContent = sets
  $('rest').textContent = `${rest} s`
  $('sets-less').disabled = sets <= 1
  $('rest-less').disabled = rest <= 0
  $('segments').replaceChildren(...Array.from({ length: Math.max(sets, done()) }, (_, i) =>
    make('i', '', i < done() ? 'done' : i === done() && phase === 'work' ? 'now' : '')))
  $('extend').hidden = phase !== 'rest'
  $('phase').textContent = phase === 'rest' ? 'Rest' : complete ? 'All sets done' : `Set ${done() + 1} of ${sets}`
  $('go').textContent = phase === 'work' ? 'Stop set' : phase === 'rest' ? 'Skip rest' : complete ? (at + 1 < day.items.length ? 'Next exercise' : 'Finish') : 'Start set'
  renderTime()
}

function renderQueue() {
  $('list-title').textContent = day.name
  const rows = (warmup) => {
    const group = make('div', '', 'group')
    day.items.forEach((x, i) => {
      if (Boolean(x.warmup) !== warmup) return
      const { sets } = settings(x)
      const row = chip('', () => { close($('list')); open(i); $('name').focus() }, 'row')
      const text = make('span')
      text.append(make('b', x.name), make('small', `${done(i)} of ${sets} ${sets === 1 ? 'set' : 'sets'}`))
      row.append(thumb(x.clip), text)
      if (done(i) >= sets) row.append(icon('check'))
      if (i === at) row.setAttribute('aria-current', 'step')
      group.append(row)
    })
    return group
  }
  const warm = day.items.some((x) => x.warmup)
  $('queue').replaceChildren(...(warm ? [make('h4', 'Warm-up'), rows(true), make('h4', 'Main exercises')] : []), rows(false))
}
function renderTime() {
  const ms = phase === 'work' ? Date.now() - since : phase === 'rest' ? since - Date.now() : 0
  const s = Math.max(0, phase === 'rest' ? Math.ceil(ms / 1000) : Math.floor(ms / 1000))
  $('time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function route() {
  setPhase('ready')
  for (const sheet of document.querySelectorAll('dialog[open]')) sheet.close()
  day = days[location.hash.slice(1)] ?? null
  $('home').hidden = Boolean(day)
  $('workout').hidden = !day
  if (!day) {
    stayAwake(false)
    player?.pause()
    return home()
  }
  if (progress()?.date !== today()) saved.progress[day.id] = { date: today(), at: 0, done: {} }
  open(progress().at)
}

function home() {
  $('plans').replaceChildren(...plans.flatMap((plan) => [
    make('h2', plan.name, 'plan'),
    ...plan.days.map((d) => {
      const { items } = days[d.id]
      const p = saved.progress[d.id]
      const started = p?.date === today() && (p.at > 0 || p.start)
      const warm = items.length - d.exercises.length
      const n = d.exercises.length
      const status = !started ? `${n} ${n === 1 ? 'exercise' : 'exercises'}${warm ? ' + warm-up' : ''}`
        : p.at >= items.length ? 'Done today' : `Resume at ${p.at + 1} of ${items.length}`
      const card = make('a', '', 'card')
      const text = make('div')
      card.href = `#${d.id}`
      text.append(make('span', d.label), make('b', d.name), make('span', status, started ? 'live' : ''))
      card.append(text, thumb((d.exercises.find((e) => e.clip === d.cover) ?? d.exercises[0]).clip))
      return card
    }),
  ]))
}

// ---- Sheets: tap outside, press Escape or drag the top down to close.
function close(sheet) {
  if (!sheet.open || sheet.classList.contains('closing')) return
  sheet.classList.add('closing')
  setTimeout(() => { sheet.close(); sheet.classList.remove('closing'); sheet.style.transform = '' }, 200)
}
for (const sheet of document.querySelectorAll('dialog')) {
  sheet.addEventListener('click', (e) => { if (e.target === sheet) close(sheet) })
  sheet.addEventListener('cancel', (e) => { e.preventDefault(); close(sheet) })
  const grab = sheet.querySelector('.grab')
  let from = null
  grab.onpointerdown = (e) => { from = e.clientY; grab.setPointerCapture(e.pointerId) }
  grab.onpointermove = (e) => { if (from !== null) sheet.style.transform = `translateY(${Math.max(0, e.clientY - from)}px)` }
  grab.onpointerup = grab.onpointercancel = (e) => {
    const far = from !== null && e.clientY - from > 70
    from = null
    sheet.style.transform = ''
    if (far) close(sheet)
  }
}
// Swipe the panel sideways to change exercise.
let swipe = null
$('panel').addEventListener('pointerdown', (e) => { swipe = [e.clientX, e.clientY] })
$('panel').addEventListener('pointercancel', () => { swipe = null })
$('panel').addEventListener('pointerup', (e) => {
  if (!swipe) return
  const [x, y] = [e.clientX - swipe[0], e.clientY - swipe[1]]
  swipe = null
  // Not in the middle of a set: a sweaty thumb should not lose it.
  if (phase === 'ready' && Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) open(at + (x < 0 ? 1 : -1))
})
function showForm(on) {
  $('form').hidden = !on
  $('panel').hidden = on
  $('open-form').style.visibility = on ? 'hidden' : ''
  if (on) return
  pickMuscle(0)
  pickMistake(null, false)
  setPlaying(true)
}

// ---- Controls
const SPEEDS = [1, 0.5, 0.25]
$('go').onclick = press_go
$('previous').onclick = () => open(at - 1)
$('next').onclick = () => open(at + 1)
$('extend').onclick = () => { since += 15000; renderTime() }
$('again').onclick = () => { saved.progress[day.id] = { date: today(), at: 0, done: {} }; open(0) }
$('back').onclick = $('home-again').onclick = () => { location.hash = '' }
$('open-list').onclick = () => { renderQueue(); $('list').showModal(); $('queue').querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }) }
$('open-setup').onclick = () => $('setup').showModal()
$('setup-done').onclick = () => close($('setup'))
$('open-form').onclick = () => showForm(true)
$('close-form').onclick = () => showForm(false)
$('sets-less').onclick = () => change({ sets: settings().sets - 1 })
$('sets-more').onclick = () => change({ sets: Math.min(12, settings().sets + 1) })
$('rest-less').onclick = () => change({ rest: Math.max(0, settings().rest - 15) })
$('rest-more').onclick = () => change({ rest: Math.min(600, settings().rest + 15) })
$('target').oninput = () => change({ note: $('target').value })
$('target').onkeydown = (e) => { if (e.key === 'Enter') $('target').blur() }
$('animate').onclick = () => setPlaying(!playing)
$('scrub').oninput = () => { setPlaying(false); player?.seek(Number($('scrub').value)) }
$('speed').onclick = () => {
  if (!player) return
  player.speed = SPEEDS[(SPEEDS.indexOf(player.speed) + 1) % SPEEDS.length]
  $('speed').textContent = `${player.speed}×`
}
for (const b of $('compare').children) {
  b.onclick = () => {
    const wrong = Boolean(b.dataset.wrong)
    const target = mistake ?? (wrong ? catalog[item().clip].mistakes[0] : null)
    if (target) pickMistake(target, wrong)
  }
}
for (const b of $('sex').children) {
  b.onclick = () => {
    saved.sex = b.dataset.sex
    save()
    muscle = 0
    mistake = null
    show3d(item().clip)
    press()
  }
}
addEventListener('hashchange', route)
addEventListener('keydown', (e) => {
  if (!item() || e.target.closest('input, button, a, dialog')) return
  if (e.key === ' ') { e.preventDefault(); press_go() }
  else if (e.key === 'ArrowLeft') open(at - 1)
  else if (e.key === 'ArrowRight') open(at + 1)
})
document.addEventListener('visibilitychange', () => { if (!document.hidden && phase !== 'ready') stayAwake(true) })

try {
  const [list, info] = await Promise.all([json('workouts.json'), json('data/catalog.json')])
  plans = list
  catalog = Object.fromEntries(info.map((e) => [e.id, e]))
  for (const plan of plans) {
    for (const d of plan.days) {
      const warmup = d.warmup === false ? [] : (plan.warmup ?? []).map((e) => ({ ...e, warmup: true }))
      days[d.id] = { ...d, items: [...warmup, ...d.exercises] }
    }
  }
  route()
} catch (error) {
  console.error(error)
  $('plans').replaceChildren(make('p', 'The workouts did not load. Check your connection and reload.'))
}
