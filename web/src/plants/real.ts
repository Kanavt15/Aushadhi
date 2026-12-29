import real from './real.json'
import type { PlantId } from '.'

export const SHOWS = {
  whole: 'The plant', leaf: 'Leaves', flower: 'Flowers', bud: 'Flower buds', fruit: 'Fruit', pod: 'Seed pods', bark: 'Trunk', root: 'Rhizomes',
} as const

/** A photograph of the living plant from iNaturalist. leaf/pictures.py makes the files, real/<plant>-<number>.webp. */
export interface RealPhoto {
  shows: keyof typeof SHOWS
  /** Empty when someone who gave up all rights is not named. */
  by: string
  licence: 'CC BY' | 'CC0'
  link: string
}
export const realPhotos = (id: PlantId): RealPhoto[] => (real as Record<PlantId, RealPhoto[]>)[id]
