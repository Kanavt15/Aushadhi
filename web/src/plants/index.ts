import { aloeVera } from './aloe-vera'
import { lotus } from './lotus'
import { neem } from './neem'
import type { Plant } from './schema'
import { tulsi } from './tulsi'
import { turmeric } from './turmeric'

/** Every plant in the garden, in the order the plant bar shows them. */
export const PLANTS = [tulsi, lotus, turmeric, aloeVera, neem] as const satisfies readonly Plant[]

export type PlantId = (typeof PLANTS)[number]['id']

export const plantById = (id: PlantId): Plant => PLANTS.find(p => p.id === id)!
/** Checks an id that came from outside, such as a link or, later, an answer from the API. */
export const isPlantId = (id: unknown): id is PlantId => PLANTS.some(p => p.id === id)
