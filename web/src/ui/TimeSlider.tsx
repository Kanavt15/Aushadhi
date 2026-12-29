import { useStore } from '../store'

export function TimeSlider() {
  const { garden, time, monsoon } = useStore()
  return (
    <div className="time">
      <button aria-pressed={monsoon} onClick={() => garden?.setMonsoon(!monsoon)}>Monsoon</button>
      <label>
        <output htmlFor="time">{time.label}</output>
        <input
          id="time" type="range" min="0" max="1" step="0.002" aria-label="Time of day" aria-valuetext={time.label}
          value={time.value} onChange={e => garden?.setTime(Number(e.target.value))}
        />
      </label>
    </div>
  )
}
