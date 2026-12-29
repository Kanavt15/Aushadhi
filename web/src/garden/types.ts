import type { PlantId } from '../plants'
import type { PlantPart, Spot } from '../plants/schema'
import type { Cover } from './camera/split'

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

/** Where the visitor is, for the map. */
export interface Place {
  x: number
  z: number
  /** The direction of view. 0 looks north, and it grows toward the west. */
  yaw: number
}

/** What the garden reports. Nothing here fires on every frame. */
export interface GardenEvents {
  /** The first frame is on screen. */
  ready: undefined
  plant: PlantId | null
  /** The lit part of the chosen plant. */
  part: PlantPart | null
  roots: boolean
  /** On foot, or not. */
  walk: boolean
  /** The plant within reach of a visitor on foot. */
  near: PlantId | null
  /** The plant under the mouse. */
  hover: PlantId | null
  /** The plants shown side by side. Empty when one plant, or the whole garden, is shown. */
  compare: readonly PlantId[]
  monsoon: boolean
  /** How much of the garden has grown, from 0 to 1. */
  growth: number
  time: { value: number; label: string }
  effect: { effect: Effect; on: boolean }
  quality: Quality
  frameRate: FrameRate
  /** Twice a second, and only while something listens. */
  stats: FrameStats
}

/** The whole surface between the 3D engine and the rest of the app. */
export interface Garden {
  /**
   * Flies to a plant, or home when given null. A flight ends a walk, unless the visitor already stands
   * at that plant. On foot, null only turns away from the plant.
   */
  flyTo(plant: PlantId | null): void
  /** Starts a walk through the garden at eye height, in front of the chosen plant if there is one. False flies home. */
  walk(on: boolean): void
  /** Goes on foot, by the paths. At a plant the walk ends in front of it, and the plant is chosen. */
  walkTo(to: PlantId | Spot): void
  /** Walks for as long as the values stay the same, like a stick: forward and to the right, from -1 to 1. */
  steer(forward: number, right: number): void
  /** Where the visitor is now. Ask for it when it is needed; there is no event for it. */
  where(): Place
  /** Lights up one part of a plant and flies there. Ignores parts the plant does not have. */
  highlightPart(plant: PlantId, part: PlantPart | null): void
  /** Opens the ground under the chosen plant. Ignored if that plant has no root model. */
  showRoots(on: boolean): void
  /** Shows two or three plants side by side. Flying anywhere ends it. Ignores repeated and unknown plants. */
  compare(plants: readonly PlantId[]): void
  partsOf(plant: PlantId): readonly PlantPart[]
  /** Tells the camera which part of the picture the panels cover, so that a plant is shown beside them. */
  setCover(cover: Cover): void
  /** 0 is dawn, 1 is night. */
  setTime(value: number): void
  /** Rain, cloud and wet ground. */
  setMonsoon(on: boolean): void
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
