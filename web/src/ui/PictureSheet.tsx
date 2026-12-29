import { useEffect, useState } from 'react'
import { EFFECTS, FRAME_RATES, QUALITIES, type Effect, type FrameRate, type FrameStats, type Quality } from '../garden/types'
import { useStore } from '../store'
import { Sheet } from './Sheet'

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

const KEYS: [keys: string, does: string][] = [
  ['Drag', 'look around'],
  ['Scroll or pinch', 'move closer'],
  ['W A S D', 'walk, when you are on foot'],
  ['Arrow keys', 'turn, and on foot also walk'],
  ['Shift', 'walk faster'],
  ['Click the ground', 'walk there, when you are on foot'],
  ['Enter', 'read about the plant in front of you'],
  ['/', 'write a question'],
  ['Esc', 'close what is open'],
]

export function PictureSheet() {
  const { garden, effects, quality, frameRate } = useStore()
  return (
    <Sheet label="Picture and controls" title="Picture and controls">
      <section aria-label="Visual effects" className="effects">
        {EFFECTS.map(effect => (
          <label key={effect}>
            {EFFECT_NAMES[effect]}
            <input type="checkbox" checked={effects[effect]} onChange={e => garden?.setEffect(effect, e.target.checked)} />
          </label>
        ))}
      </section>
      <Choices name="Quality" options={QUALITIES} value={quality} label={q => QUALITY_NAMES[q]} onChoose={q => garden?.setQuality(q)} />
      <Choices name="Frames a second" options={FRAME_RATES} value={frameRate} label={frameRateName} onChoose={r => garden?.setFrameRate(r)} />
      <Stats />
      <h3>Controls</h3>
      <dl className="keys">{KEYS.map(([keys, does]) => <div key={keys}><dt>{keys}</dt><dd>{does}</dd></div>)}</dl>
    </Sheet>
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

/** Listens only while the sheet is open, so the engine does no extra work when it is closed. */
function Stats() {
  const garden = useStore(s => s.garden)
  const [stats, setStats] = useState<FrameStats | null>(null)
  useEffect(() => garden?.on('stats', setStats), [garden])
  if (!stats) return <p className="stats">Measuring…</p>
  const { fps, drawCalls, triangles } = stats
  return (
    <p className="stats">
      {Math.round(fps)} frames a second, {drawCalls} draw calls, {(triangles / 1e6).toFixed(1)} million triangles
    </p>
  )
}
