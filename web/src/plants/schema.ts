/** What a plant data file holds. The garden generator reads these; adding a plant means adding data. */

export type Point = readonly [x: number, y: number, z: number]
/** A spot on the ground, seen from above. */
export type Spot = readonly [x: number, z: number]
export type Range = readonly [min: number, max: number]

/** Where the camera stands when a visitor flies to the plant. Angles are in radians. */
export interface CameraView {
  at: Point
  yaw: number
  pitch: number
  distance: number
}

/** Upright stems with paired leaves and flower spikes. */
export interface HerbModel {
  form: 'herb'
  seed: number
  base: Point
  stems: { count: number; height: Range; color: string }
  leaf: { length: number; width: number; teeth: number; baseColor: string; tipColor: string; veinColor: string }
  spike: { rows: number; color: string; accent: string; glow: string }
}

/** Branching wood with sprays of leaflets at the twig ends. */
export interface TreeModel {
  form: 'tree'
  /** Different skeletons, so the trees do not all look alike. */
  varieties: readonly { seed: number; height: number }[]
  trees: readonly { at: Spot; variety: number; scale: number }[]
  barkColor: string
  /** Leaflet colour ranges: hue in degrees, saturation and lightness in percent. */
  leaflet: { hue: Range; saturation: Range; lightness: Range; stalk: string }
}

/** Broad pleated leaves rising from the ground around a flower cone. */
export interface ClumpModel {
  form: 'clump'
  seed: number
  at: Spot
  /** Each shoot, relative to `at`. */
  shoots: readonly Spot[]
  leaf: { perShoot: number; length: number; width: number; droop: number; color: string }
  flower: { bracts: number; lower: string; middle: string; upper: string }
}

/** Thick leaves in a ground-level rosette. */
export interface RosetteModel {
  form: 'rosette'
  seed: number
  at: Spot
  /** Each rosette, relative to `at`. */
  rosettes: readonly { offset: Spot; scale: number }[]
  leaf: { perRosette: number; color: string; toothColor: string }
}

/** Floating leaves and flowers on the pond. */
export interface AquaticModel {
  form: 'aquatic'
  seed: number
  pads: { count: number; distance: Range; size: Range; color: string }
  /** One large flower for the close view; the others are scattered among the leaves. */
  mainFlower: { at: Spot; scale: number }
  petal: { outer: string; middle: string; inner: string }
}

export type PlantModel = HerbModel | TreeModel | ClumpModel | RosetteModel | AquaticModel
export type Form = PlantModel['form']

export interface Plant {
  id: string
  name: string
  botanicalName: string
  /** The check against Kew's Plants of the World Online. Null until someone has made it. */
  nameCheck: { acceptedName: string; url: string; checkedOn: string } | null
  synonyms: readonly string[]
  /** How to recognise the plant. Statements about medicinal use need a cited source, so they do not go here. */
  description: string
  view: CameraView
  model: PlantModel
}
