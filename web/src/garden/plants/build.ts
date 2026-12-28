import { buildAquatic } from './aquatic'
import { buildClump } from './clump'
import { buildGrassClump } from './grass'
import { buildLeafy } from './leafy'
import type { Plot } from './plot'
import { buildRosette } from './rosette'

/** Grows one plant from its data. TypeScript reports an error here if a new form has no generator. */
export function buildPlant(plot: Plot) {
  const { model } = plot.plant
  switch (model.form) {
    case 'herb':
    case 'shrub':
    case 'tree':
    case 'creeper':
    case 'climber': return buildLeafy(plot, model)
    case 'grass': return buildGrassClump(plot, model)
    case 'clump': return buildClump(plot, model)
    case 'rosette': return buildRosette(plot, model)
    case 'aquatic': return buildAquatic(plot, model)
    default: return model satisfies never
  }
}
