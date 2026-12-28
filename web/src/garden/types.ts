import type { PlantId } from '../plants'

export const EFFECTS = ['bloom', 'shafts', 'reflections', 'shadows', 'leafGlow', 'mist', 'wind'] as const
export type Effect = (typeof EFFECTS)[number]

export const QUALITIES = ['auto', 'high', 'light'] as const
export type Quality = (typeof QUALITIES)[number]

/** Frames a second to aim for. `auto` adapts to the machine; `max` follows the display. */
export const FRAME_RATES = ['auto', 30, 60, 'max'] as const
export type FrameRate = (typeof FRAME_RATES)[number]

export interface FrameStats {
  fps: number
  drawCalls: number
  triangles: number
}

/** What the garden reports. Nothing here fires on every frame. */
export interface GardenEvents {
  /** The first frame is on screen. */
  ready: undefined
  plant: PlantId | null
  time: { value: number; label: string }
  effect: { effect: Effect; on: boolean }
  quality: Quality
  frameRate: FrameRate
  /** Twice a second, and only while something listens. */
  stats: FrameStats
}

/** The whole surface between the 3D engine and the rest of the app. */
export interface Garden {
  /** Flies to a plant, or home when given null. */
  flyTo(plant: PlantId | null): void
  /** 0 is dawn, 1 is night. */
  setTime(value: number): void
  setEffect(effect: Effect, on: boolean): void
  setQuality(quality: Quality): void
  setFrameRate(rate: FrameRate): void
  /** Listens for an event. Returns a function that stops listening. */
  on<K extends keyof GardenEvents>(event: K, listener: (value: GardenEvents[K]) => void): () => void
  /** Stops the loop, removes the canvas and every listener, and frees GPU memory. */
  dispose(): void
  /** GPU objects still alive. Tests use this to prove that dispose() leaves nothing behind. */
  memory(): { geometries: number; textures: number }
}
