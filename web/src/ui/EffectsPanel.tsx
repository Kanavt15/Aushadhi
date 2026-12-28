import { useEffect, useState } from 'react'
import { EFFECTS, FRAME_RATES, QUALITIES, type Effect, type FrameRate, type FrameStats, type Quality } from '../garden/types'
import { useStore } from '../store'

const EFFECT_NAMES: Record<Effect, string> = {
  bloom: 'Bloom',
  shafts: 'Sun shafts',
  reflections: 'Water reflections',
  shadows: 'Shadows',
  leafGlow: 'Glowing leaves',
  mist: 'Mist',
  wind: 'Wind',
}
const QUALITY_NAMES: Record<Quality, string> = { auto: 'Auto', high: 'High', light: 'Light' }
const frameRateName = (rate: FrameRate) => (rate === 'auto' ? 'Auto' : rate === 'max' ? 'Max' : String(rate))

export function EffectsPanel() {
  const [open, setOpen] = useState(false)
  const { garden, effects, quality, frameRate } = useStore()
  return (
    <>
      <button className="effects-button" aria-expanded={open} aria-controls="effects" onClick={() => setOpen(!open)}>
        Effects
      </button>
      {open && (
        <section id="effects" className="effects" aria-label="Visual effects">
          {EFFECTS.map(effect => (
            <label key={effect}>
              {EFFECT_NAMES[effect]}
              <input type="checkbox" checked={effects[effect]} onChange={e => garden?.setEffect(effect, e.target.checked)} />
            </label>
          ))}
          <Choices name="Quality" options={QUALITIES} value={quality} label={q => QUALITY_NAMES[q]} onChoose={q => garden?.setQuality(q)} />
          <Choices name="Frames a second" options={FRAME_RATES} value={frameRate} label={frameRateName} onChoose={r => garden?.setFrameRate(r)} />
          <Stats />
        </section>
      )}
    </>
  )
}

interface ChoicesProps<T> {
  name: string
  options: readonly T[]
  value: T
  label: (option: T) => string
  onChoose: (option: T) => void
}

function Choices<T extends string | number>({ name, options, value, label, onChoose }: ChoicesProps<T>) {
  return (
    <div role="group" aria-label={name}>
      <span className="choices-name">{name}</span>
      <div className="choices">
        {options.map(option => (
          <button key={option} aria-pressed={option === value} onClick={() => onChoose(option)}>
            {label(option)}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Listens only while the panel is open, so the engine does no extra work when it is closed. */
function Stats() {
  const garden = useStore(s => s.garden)
  const [stats, setStats] = useState<FrameStats | null>(null)
  useEffect(() => garden?.on('stats', setStats), [garden])
  if (!stats) return <p className="stats">Measuring…</p>
  const { fps, drawCalls, triangles } = stats
  return (
    <p className="stats">
      {Math.round(fps)} frames a second · {drawCalls} draw calls · {(triangles / 1e6).toFixed(1)}M triangles
    </p>
  )
}
