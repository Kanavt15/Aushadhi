/** What a plant data file holds. The garden generator reads these; adding a plant means adding data. */

/** A spot on the ground, seen from above. */
export type Spot = readonly [x: number, z: number]
export type Range = readonly [min: number, max: number]

export const AREAS = ['water', 'shade', 'dry', 'kitchen', 'pergola', 'grove'] as const
export type Area = (typeof AREAS)[number]

export const PARTS = ['leaf', 'flower', 'fruit', 'stem', 'bark', 'resin', 'root'] as const
export type PlantPart = (typeof PARTS)[number]

/* ---------- Leaves: painted once on a small canvas, then drawn on many cards ---------- */

export type Outline =
  | 'ovate' // egg-shaped, widest below the middle
  | 'lance' // long, pointed at both ends
  | 'oblong' // nearly parallel sides
  | 'spoon' // widest near the tip
  | 'heart' // lobes behind the stalk
  | 'kidney' // round with a notch
  | 'needle' // a tuft of fine lines

export interface LeafSpec {
  outline: Outline
  /** Size of one card in metres. */
  length: number
  width: number
  /** Teeth along each edge. */
  teeth?: number
  /** Leaflets: `three` from one point, `feather` in pairs, or `twice` for feathers made of feathers. */
  compound?: { kind: 'three' | 'feather' | 'twice'; pairs?: number; curve?: number }
  /** Several leaves on one card, for trees: fanned from the base, or set along a twig. */
  spray?: { count: number; style: 'fan' | 'twig' }
  colors: { base: string; tip: string; vein: string }
  droop?: number
  /** Sunken veins, as on mint. */
  crinkle?: boolean
  /** Glossy leaves reflect the sky a little. */
  gloss?: boolean
}

/* ---------- Flowers and fruit ---------- */

type FlowerShape =
  | { kind: 'open'; petals: number; open: number; petalWidth: number; petal: string; throat: string; center: string }
  | { kind: 'hibiscus'; petal: string; throat: string; column: string; anthers: string }
  | { kind: 'daisy'; rays: number; ray: string; disc: string }
  | { kind: 'lipped'; petal: string; mark: string }
  | { kind: 'ball'; color: string }
  | { kind: 'pea'; petal: string; keel: string }
  | { kind: 'tube'; tube: string; petal: string; petals: number; flare: number }
  | { kind: 'bract'; color: string; accent: string }

type FruitShape =
  | { kind: 'lantern'; husk: string; berry: string }
  | { kind: 'ball'; color: string; ribs?: number; blush?: string }
  | { kind: 'crowned'; color: string; blush: string }
  | { kind: 'winged'; color: string; wings: number }
  | { kind: 'pod'; color: string; bend: number }
  | { kind: 'beads'; color: string; beads: number }

/** Where flowers or fruit sit, and how many. */
export interface Sites {
  size: number
  on: 'tips' | 'nodes'
  /** Share of those places that carry one, from 0 to 1. */
  share: number
  /** How many at each place, spreading outward. */
  perSite?: number
  spread?: number
  /** Arrange them along an upright spike of this length instead. */
  spike?: number
  stalk?: { length: number; color: string }
  hang?: boolean
}
export type FlowerSpec = FlowerShape & Sites
export type FruitSpec = FruitShape & Sites

/* ---------- Under the ground ---------- */

export type RootSpec =
  /** Swollen underground stems with short fingers. */
  | { kind: 'rhizome'; skin: string; flesh: string; length: number; thickness: number; knobbly: number }
  /** A bundle of spindle-shaped tubers. */
  | { kind: 'bundle'; skin: string; count: number; length: number; thickness: number }
  /** One main root, or a few, with fine side roots. */
  | { kind: 'taproot'; skin: string; count: number; length: number; thickness: number; wander: number; spread: number }

/* ---------- Growth forms ---------- */

export type Arrangement =
  | 'pairs' // each pair turned a quarter from the last
  | 'spiral' // one at a time, around the stem
  | 'whorls' // three or four together
  | 'two-rows' // left and right, all in one plane

/** Unbranched stems rising from the base. */
export interface HerbModel {
  form: 'herb'
  stems: { count: number; height: Range; lean: number; radius: number; color: string; joints: number; bare?: number; spacing?: number }
  arrangement: Arrangement
  leafAngle?: Range
}

/** Wood that splits into thinner limbs: shrubs and trees. */
export interface BranchingModel {
  form: 'shrub' | 'tree'
  trunks: { count: number; height: number; radius: number; lean: number }
  branching: { levels: number; children: number; spread: number; lift: number; crook: number }
  bark: { color: string; style: 'rough' | 'smooth' | 'flaky' | 'papery' }
  arrangement: Arrangement | 'scattered'
  leavesPerJoint?: number
  spines?: { color: string; length: number; paired: boolean }
  resin?: string
}

/** Stems that lie on the ground and leaf at each joint. */
export interface CreeperModel {
  form: 'creeper'
  runners: { count: number; length: number; joints: number; color: string; radius: number }
  leavesPerJoint: number
  /** Leaf stalk height; 0 lays the leaves flat. */
  rise: Range
}

/** Stems that wind up the pergola and run across its top. */
export interface ClimberModel {
  form: 'climber'
  side: 'left' | 'right'
  stem: { color: string; radius: number }
  vines: number
  leavesPerJoint: number
  aerialRoots?: { count: number; length: Range; color: string }
}

/** A dense clump of arching blades. */
export interface GrassModel {
  form: 'grass'
  blades: number
  length: Range
  width: number
  color: string
}

/** Broad pleated leaves rising from the ground around a flower cone. */
export interface ClumpModel {
  form: 'clump'
  /** Each shoot, relative to the plant. */
  shoots: readonly Spot[]
  leaf: { perShoot: number; length: number; width: number; droop: number; color: string }
  flower: { bracts: number; lower: string; middle: string; upper: string }
}

/** Thick leaves in a ground-level rosette. */
export interface RosetteModel {
  form: 'rosette'
  rosettes: readonly { offset: Spot; scale: number }[]
  leaf: { perRosette: number; color: string; toothColor: string }
}

/** Floating leaves and flowers on the pond. */
export interface AquaticModel {
  form: 'aquatic'
  pads: { count: number; distance: Range; size: Range; color: string }
  petal: { outer: string; middle: string; inner: string }
  /** Seed pods standing above the water, relative to the plant. */
  pods: readonly Spot[]
}

/** Forms drawn from painted leaves share these parts. */
interface Leafy {
  leaf: LeafSpec
  flower?: FlowerSpec
  fruit?: FruitSpec
}

export type LeafyModel = (HerbModel | BranchingModel | CreeperModel | ClimberModel) & Leafy
export type PlantModel = (LeafyModel | GrassModel | ClumpModel | RosetteModel | AquaticModel) & { seed: number; root?: RootSpec }
export type Form = PlantModel['form']

/** Where the camera stands when a visitor flies to the plant. Angles are in radians, `lift` in metres above the base. */
export interface CameraView {
  lift: number
  yaw: number
  pitch: number
  distance: number
}

export interface Plant {
  id: string
  name: string
  botanicalName: string
  /** Names with authors, from Kew's World Checklist of Vascular Plants. */
  nameCheck: { acceptedName: string; author: string; powoId: string; checkedOn: string }
  /** Older names, or a newer accepted one, that a visitor or a source may use. */
  synonyms: readonly string[]
  /** How to recognise the plant. Statements about medicinal use need a cited source, so they do not go here. */
  description: string
  area: Area
  at: Spot
  /** Height of the base when it is not simply the ground, as on the altar or the pond. */
  base?: number
  /** Radius kept free of tall grass. */
  footprint: number
  view: CameraView
  model: PlantModel
}
