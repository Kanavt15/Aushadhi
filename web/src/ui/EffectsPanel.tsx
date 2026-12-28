import { useEffect, useState } from 'react'
import { EFFECTS, QUALITIES, type Effect, type FrameStats, type Quality } from '../garden/types'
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

export function EffectsPanel() {
  const [open, setOpen] = useState(false)
  const { garden, effects, quality } = useStore()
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
          <div className="choices" role="group" aria-label="Quality">
            {QUALITIES.map(q => (
              <button key={q} aria-pressed={q === quality} onClick={() => garden?.setQuality(q)}>
                {QUALITY_NAMES[q]}
              </button>
            ))}
          </div>
          <Stats />
        </section>
      )}
    </>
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
