import type { CSSProperties } from 'react'
import { KEYS } from '../garden/world/skyKeys'
import { useStore } from '../store'

const SKY = `linear-gradient(90deg, ${KEYS.map(k => `${k.horizon} ${k.t * 100}%`).join(', ')})`

export function TimeSlider() {
  const { garden, time, monsoon } = useStore()
  return (
    <div className="time">
      <output htmlFor="time">{time.label}</output>
      <button aria-pressed={monsoon} onClick={() => garden?.setMonsoon(!monsoon)}>Monsoon</button>
      <label style={{ '--sky': SKY } as CSSProperties}>
        <input
          id="time" type="range" min="0" max="1" step="0.002" aria-label="Time of day" aria-valuetext={time.label}
          value={time.value} onChange={e => garden?.setTime(Number(e.target.value))}
        />
      </label>
    </div>
  )
}
