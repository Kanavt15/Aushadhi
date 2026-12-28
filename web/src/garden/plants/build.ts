import type { PlantModel } from '../../plants/schema'
import type { Rng } from '../core/rng'
import type { Stage } from '../core/stage'
import { buildAquatic } from './aquatic'
import { buildClump } from './clump'
import { buildHerb } from './herb'
import { buildRosette } from './rosette'
import { buildTree } from './tree'

/** Grows one plant from its data. TypeScript reports an error here if a new form has no generator. */
export function buildPlant(stage: Stage, model: PlantModel, shared: Rng) {
  switch (model.form) {
    case 'herb': return buildHerb(stage, model)
    case 'tree': return buildTree(stage, model, shared)
    case 'clump': return buildClump(stage, model)
    case 'rosette': return buildRosette(stage, model)
    case 'aquatic': return buildAquatic(stage, model)
    default: return model satisfies never
  }
}
