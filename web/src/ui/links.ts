import type { PlantId } from '../plants'

/** Addresses inside the site, which GitHub Pages serves from a folder. */
const at = (path: string) => import.meta.env.BASE_URL + path
export const links = {
  garden: at(''),
  plants: at('plants/'),
  results: at('evals/'),
  plant: (id: PlantId) => at(`plants/${id}/`),
  inGarden: (id: PlantId, ask = false) => at(`?plant=${id}${ask ? '&ask=1' : ''}`),
  photo: (id: PlantId, kind: '' | '-root' | '-small' = '') => at(`photos/${id}${kind}.webp`),
}
