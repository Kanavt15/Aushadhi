import { neem } from '../../plants/neem'
import type { Spot } from '../../plants/schema'
import { buildPlant } from '../plants/build'
import { Plot } from '../plants/plot'
import type { Stage } from '../core/stage'

/** Neem trees in the distance that frame the garden. */
export const TREES: readonly { at: Spot; seed: number; scale: number }[] = [
  { at: [-20, -15], seed: 35, scale: 1.15 },
  { at: [22, -18], seed: 24, scale: 1.2 },
  { at: [-25, 1], seed: 24, scale: 1.1 },
  { at: [26, 1], seed: 35, scale: 1.1 },
  { at: [-1, -31], seed: 35, scale: 1.1 },
  { at: [-20, 16], seed: 35, scale: 0.95 },
  { at: [21, 19], seed: 24, scale: 1 },
  { at: [34, -26], seed: 24, scale: 1.4 },
  { at: [-34, -22], seed: 11, scale: 1.4 },
]

export const forest = (stage: Stage) => TREES.map(({ at, seed, scale }) => {
  const { model } = neem, { trunks } = model
  const plot = new Plot(stage, { ...neem, at, model: { ...model, seed, trunks: { ...trunks, height: trunks.height * scale, radius: trunks.radius * scale } } })
  return { plot, build: () => buildPlant(plot) }
})
