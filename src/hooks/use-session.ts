import { useCallback, useEffect, useState } from 'react'
import type { Day } from '@/lib/plan'
import { newSession, useStore, type Session } from '@/lib/store'
import { isToday } from '@/lib/utils'

const buzz = (pattern: number | number[]) => void navigator.vibrate?.(pattern)

let audio: AudioContext | null = null
/** Phones only allow sound after a tap, so this runs on every press of the big button. */
function unlockSound() {
  try {
    audio ??= new AudioContext()
    void audio.resume()
  } catch {
    // No sound then.
  }
}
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

/** Training one day: which exercise, which set, and the clock for sets and rests. */
export function useSession(day: Day) {
  const saved = useStore((s) => s.sessions[day.id])
  const setSession = useStore((s) => s.setSession)
  const [fresh] = useState(newSession)
  const session = saved && isToday(saved.date) ? saved : fresh
  const [now, setNow] = useState(Date.now)

  const { phase, since } = session
  const count = day.exercises.length
  const at = Math.min(session.at, count)
  const exercise = day.exercises[at]
  const done = exercise ? (session.done[exercise.id] ?? 0) : 0

  const change = useCallback((f: (s: Session) => Session) => (setNow(Date.now()), setSession(day.id, f)), [day.id, setSession])
  const open = useCallback(
    (index: number) =>
      change((s) => {
        const next = Math.max(0, Math.min(index, count))
        return { ...s, at: next, phase: 'ready', end: next === count ? (s.end ?? Date.now()) : undefined }
      }),
    [change, count],
  )
  const endRest = useCallback(() => {
    if (exercise && done >= exercise.sets) open(at + 1)
    else change((s) => ({ ...s, phase: 'ready' }))
  }, [exercise, done, open, at, change])

  function press() {
    if (!exercise) return
    unlockSound()
    buzz(15)
    if (phase === 'rest') endRest()
    else if (phase === 'work') {
      const sets = done + 1
      const last = sets >= exercise.sets
      const next: Partial<Session> = exercise.rest
        ? { phase: 'rest', since: Date.now() + exercise.rest * 1000 }
        : { phase: 'ready', at: last ? at + 1 : at, end: last && at + 1 === count ? Date.now() : undefined }
      change((s) => ({ ...s, ...next, done: { ...s.done, [exercise.id]: sets } }))
    } else if (done >= exercise.sets) open(at + 1)
    else change((s) => ({ ...s, start: s.start ?? Date.now(), phase: 'work', since: Date.now() }))
  }

  useEffect(() => {
    if (phase === 'ready') return
    const timer = setInterval(() => {
      const time = Date.now()
      setNow(time)
      if (phase !== 'rest' || time < since) return
      // Silent if the rest ended long ago, while the app was closed.
      if (time - since < 5000) {
        beep()
        buzz([120, 80, 120])
      }
      endRest()
    }, 200)
    return () => clearInterval(timer)
  }, [phase, since, endRest])

  // The screen stays on from the first set to the end.
  const active = Boolean(session.start && exercise)
  useEffect(() => {
    if (!active || !navigator.wakeLock) return
    let lock: WakeLockSentinel | undefined
    let over = false
    const hold = () => {
      if (document.hidden) return
      navigator.wakeLock.request('screen').then(
        (l) => (over ? void l.release() : (lock = l)),
        () => {},
      )
    }
    hold()
    document.addEventListener('visibilitychange', hold)
    return () => {
      over = true
      document.removeEventListener('visibilitychange', hold)
      void lock?.release()
    }
  }, [active])

  const ms = phase === 'work' ? now - since : phase === 'rest' ? since - now : 0
  const seconds = Math.max(0, phase === 'rest' ? Math.ceil(ms / 1000) : Math.floor(ms / 1000))
  return {
    session,
    at,
    exercise,
    done,
    phase,
    clock: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
    open,
    press,
    addRest: () => change((s) => ({ ...s, since: s.since + 15_000 })),
    restart: () => change(newSession),
  }
}
