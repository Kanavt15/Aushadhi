import { useEffect, useRef } from 'react'
import { canRead, useVoice } from '../ask/voice'
import { STOPS } from '../tour/stops'
import { endTour, goTo, play, useTour } from '../tour/store'
import { plantById } from '../plants'
import { Board } from './Board'
import { Finding } from './Finding'
import { Icon } from './Icon'
import { openSheet } from './view'

/** The guide: where the tour is, what there is to see, and the way to the next stop. */
export function TourCard() {
  const { at, there, playing, notes } = useTour()
  const problem = useVoice(s => s.problem)
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => void body.current?.scrollTo(0, 0), [at])
  if (at === null) return null
  const stop = STOPS[at]!, next = STOPS[at + 1], { name } = plantById(stop.plant)
  return (
    <section className="sheet tour" aria-label="Guided tour">
      <div className="sheet-top">
        {there ? <Board plant={stop.plant} as="h2" /> : <h2>Walking to {name}</h2>}
        <button className="close" aria-label="End the tour" onClick={endTour}><Icon name="close" /></button>
      </div>
      <ol className="stops" aria-label="Stops">
        {STOPS.map((s, i) => (
          <li key={s.plant}><button aria-label={`Stop ${i + 1}, ${plantById(s.plant).name}`} aria-current={i === at ? 'step' : undefined} className={i < at ? 'past' : ''} onClick={() => goTo(i)} /></li>
        ))}
      </ol>
      <div className="sheet-body" ref={body} aria-live="polite">
        {there ? (
          <>
            <h3>{stop.title}</h3>
            <p>{stop.says}</p>
            <ul className="findings">{notes.map(n => <Finding key={n.text} claim={n} plant={stop.plant} />)}</ul>
            {playing && problem && <p className="unmentioned">{problem}</p>}
          </>
        ) : (
          <p>Drag to look around on the way. If you leave the path, choose the stop again to go on.</p>
        )}
      </div>
      <div className="sheet-foot row">
        {at > 0 && <button aria-label="Previous stop" onClick={() => goTo(at - 1)}><Icon name="back" /></button>}
        <button className="primary" onClick={() => (next ? goTo(at + 1) : endTour())}>{next ? `Next: ${plantById(next.plant).name}` : 'End the tour'}</button>
        <button aria-pressed={playing} onClick={() => play(!playing)}><Icon name="sound" />{playing ? 'Pause' : canRead ? 'Read to me' : 'Play'}</button>
        {there && <button onClick={() => (endTour(), openSheet('plant'))}>All about {name}</button>}
      </div>
    </section>
  )
}
