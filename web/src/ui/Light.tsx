import type { CSSProperties } from 'react'
import { KEYS } from '../garden/world/skyKeys'
import { useStore } from '../store'

const SKY = `linear-gradient(90deg, ${KEYS.map(k => `${k.horizon} ${k.t * 100}%`).join(', ')})`

/** The hour, on a strip that shows the sky at that hour, and the rain. */
export function Light() {
  const { garden, time, monsoon } = useStore()
  return (
    <div className="light">
      <output htmlFor="time">{time.label}</output>
      <button aria-pressed={monsoon} onClick={() => garden?.setMonsoon(!monsoon)}>Monsoon</button>
      <input
        id="time" type="range" min="0" max="1" step="0.002" aria-label="Time of day" aria-valuetext={time.label} style={{ '--sky': SKY } as CSSProperties}
        value={time.value} onChange={e => garden?.setTime(Number(e.target.value))}
      />
    </div>
  )
}
