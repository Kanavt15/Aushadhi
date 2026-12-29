import { create } from 'zustand'
import type { Effect, FrameRate, Garden, Quality } from './garden/types'
import type { PlantId } from './plants'
import type { PlantPart } from './plants/schema'

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const START_TIME = { value: 0.64, label: 'Golden hour' }

interface State {
  /** The running engine. Null while it loads, or if the browser cannot show it. */
  garden: Garden | null
  status: 'loading' | 'ready' | 'failed'
  plant: PlantId | null
  part: PlantPart | null
  roots: boolean
  /** On foot. */
  walking: boolean
  /** The plant within reach on foot, and the one under the mouse. */
  near: PlantId | null
  hovered: PlantId | null
  /** Plants shown side by side. */
  compared: readonly PlantId[]
  monsoon: boolean
  /** Share of the garden that has grown so far. */
  growth: number
  time: { value: number; label: string }
  effects: Record<Effect, boolean>
  quality: Quality
  frameRate: FrameRate
}

/**
 * What the panels show. The engine is the source of truth: panels call the engine, and its events
 * update this store. So a move asked for by the chat will look the same as a click.
 */
export const useStore = create<State>(() => ({
  garden: null,
  status: 'loading',
  plant: null,
  part: null,
  roots: false,
  walking: false,
  near: null,
  hovered: null,
  compared: [],
  monsoon: false,
  growth: 0,
  time: START_TIME,
  effects: { bloom: true, shafts: true, reflections: true, shadows: true, leafGlow: true, mist: true, wind: !calm },
  quality: 'auto',
  frameRate: 'auto',
}))

export function connect(garden: Garden) {
  const set = useStore.setState
  garden.on('ready', () => set({ status: 'ready' }))
  garden.on('plant', plant => set({ plant }))
  garden.on('part', part => set({ part }))
  garden.on('roots', roots => set({ roots }))
  garden.on('walk', walking => set({ walking }))
  garden.on('near', near => set({ near }))
  garden.on('hover', hovered => set({ hovered }))
  garden.on('compare', compared => set({ compared }))
  garden.on('monsoon', monsoon => set({ monsoon }))
  garden.on('growth', growth => set({ growth }))
  garden.on('time', time => set({ time }))
  garden.on('effect', ({ effect, on }) => set(s => ({ effects: { ...s.effects, [effect]: on } })))
  garden.on('quality', quality => set({ quality }))
  garden.on('frameRate', frameRate => set({ frameRate }))
  set({ garden })
}
