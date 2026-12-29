import { create } from 'zustand'
import { canRead, read, spokenClaim, stopReading } from '../ask/voice'
import { loadNotes, type NoteClaim } from '../notes'
import { plantById } from '../plants'
import { useStore } from '../store'
import { STOPS, type Stop } from './stops'

interface TourState {
  /** The stop that is shown or walked to. Null when there is no tour. */
  at: number | null
  /** The visitor stands in front of its plant. */
  there: boolean
  /** Reads each stop aloud and walks on by itself. */
  playing: boolean
  notes: NoteClaim[]
}
export const useTour = create<TourState>(() => ({ at: null, there: false, playing: false, notes: [] }))

export async function notesOf({ plant, notes }: Stop): Promise<NoteClaim[]> {
  const { topics } = await loadNotes(plant)
  return notes.flatMap(([topic, words]) => topics[topic].claims.find(c => c.text.includes(words)) ?? [])
}

let timer = 0
function quiet() {
  clearTimeout(timer)
  stopReading()
}

export function goTo(at: number) {
  const { garden } = useStore.getState(), stop = STOPS[at]
  if (!garden || !stop) return
  quiet()
  useTour.setState({ at, there: false, notes: [] })
  garden.walkTo(stop.plant)
  void notesOf(stop).then(notes => {
    if (useTour.getState().at !== at) return
    useTour.setState({ notes })
    if (useTour.getState().there) tell()
  })
}
export function endTour() {
  quiet()
  useTour.setState({ at: null, there: false, playing: false, notes: [] })
}
export function play(on: boolean) {
  useTour.setState({ playing: on })
  if (on) tell()
  else quiet()
}

/** Reads the stop aloud, then walks on. Without a voice it waits as long as reading takes. */
function tell() {
  const { at, there, playing, notes } = useTour.getState(), stop = at !== null && STOPS[at]
  if (!stop || !there || !playing || !notes.length) return
  quiet()
  const next = () => {
    if (at + 1 < STOPS.length) goTo(at + 1)
    else useTour.setState({ playing: false })
  }
  const parts = [stop.title, stop.says].map(text => ({ text: `${text}.`.replace(/\.\.$/, '.'), language: 'en' })).concat(notes.flatMap(n => spokenClaim(n)))
  if (canRead && speechSynthesis.getVoices().length) read([{ text: plantById(stop.plant).name, language: 'en' }, ...parts], () => (timer = window.setTimeout(next, 1200)))
  else timer = window.setTimeout(next, 4000 + parts.reduce((n, p) => n + p.text.length, 0) * 60)
}

// The garden says when the visitor has arrived, or has walked away again.
useStore.subscribe(({ plant, walking }, before) => {
  const { at, there } = useTour.getState()
  if (at === null) return
  if (before.walking && !walking) return endTour() // a flight ends the walk, and the tour with it
  const stop = STOPS[at]!, here = plant === stop.plant
  if (here === there) return
  useTour.setState({ there: here })
  if (!here) return quiet()
  if (stop.part) useStore.getState().garden?.highlightPart(stop.plant, stop.part)
  tell()
})
