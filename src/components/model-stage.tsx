import { useEffect, useRef, useState, type RefObject } from 'react'
import { ExercisePlayer } from 'talktofit-3d-exercises/web/src/player/index.ts'
import type { Model } from '@/lib/catalog'
import type { Body } from '@/lib/store'
import { cn } from '@/lib/utils'

export interface Look {
  playing: boolean
  speed: number
  /** 1 is the first muscle of the model, 0 all of them. */
  muscle: number
  mistake: Model['mistakes'][number] | null
  /** Show the mistake itself, or the right form at the same place. */
  wrong: boolean
}

interface Props {
  model?: Model
  body: Body
  look: Look
  onMuscle: (muscle: number) => void
  /** Follows the movement without rendering React for every frame. */
  scrub: RefObject<HTMLInputElement | null>
  player: RefObject<ExercisePlayer | null>
  className?: string
}

/** The TalktoFit player as a React component. */
export default function ModelStage({ model, body, look, onMuscle, scrub, player, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const tap = useRef(onMuscle)
  const [state, setState] = useState<'loading' | 'ready' | 'failed' | 'unsupported'>('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => void (tap.current = onMuscle))

  useEffect(() => {
    try {
      player.current = new ExercisePlayer(canvas.current!, {
        data: __MODELS__,
        accent: 0xe0281c,
        onMuscle: (muscle) => tap.current(muscle),
        onFrame: (frame) => {
          if (scrub.current) scrub.current.value = String(frame)
        },
      })
    } catch (error) {
      console.error(error)
      setState('unsupported')
    }
    return () => {
      player.current?.dispose()
      player.current = null
    }
  }, [player, scrub])

  useEffect(() => {
    if (!model || !player.current) return
    let current = true
    setState('loading')
    player.current.load(model.id, body, model.muscles.map((m) => m.share)).then(
      (shown) => current && shown && setState('ready'),
      (error) => {
        if (!current) return
        console.error(error)
        setState('failed')
      },
    )
    return () => void (current = false)
  }, [model, body, attempt, player])

  const { playing, speed, muscle, mistake, wrong } = look
  useEffect(() => {
    if (!player.current) return
    player.current.speed = speed
    if (playing) player.current.play()
    else player.current.pause()
  }, [playing, speed, player])
  useEffect(() => {
    if (state !== 'ready') return
    player.current?.select(muscle)
    player.current?.compare(mistake, wrong)
  }, [state, muscle, mistake, wrong, player])

  return (
    <div className={cn('absolute', className)}>
      <canvas
        ref={canvas}
        aria-label={model && `3D model of ${model.name}. Drag to turn, pinch to zoom.`}
        className={cn('size-full transition-opacity duration-200', (state !== 'ready' || !model) && 'opacity-0')}
      />
      {model && state !== 'ready' && (
        <div role="status" className="absolute inset-0 grid place-content-center justify-items-center gap-3 px-8 text-center text-balance">
          {state === 'loading' && 'Loading 3D model'}
          {state === 'unsupported' && 'This browser has 3D graphics (WebGL) turned off'}
          {state === 'failed' && (
            <>
              The 3D model did not load. Check your connection.
              <button className="h-11 rounded-full bg-glass px-5 font-semibold" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
